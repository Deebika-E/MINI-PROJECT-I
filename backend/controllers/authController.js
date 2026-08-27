const { body } = require("express-validator");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const PatientProfile = require("../models/PatientProfile");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { isDbConnected } = require("../config/dbState");
const localStore = require("../services/localStore");
const {
  generateAccessToken,
  generateRefreshToken,
  persistRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  validateStoredRefreshToken
} = require("../services/tokenService");
const refreshSecret = process.env.JWT_REFRESH_SECRET || "dev-refresh-secret-change-in-prod";

const signupValidators = [
  body("name").trim().notEmpty().withMessage("Name is required"),
  body("email").isEmail().withMessage("Valid email is required"),
  body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
  body("role").optional().isIn(["patient", "doctor", "admin"])
];

const loginValidators = [
  body("email").isEmail(),
  body("password").notEmpty()
];

const toAuthUser = (user) => ({
  id: user._id?.toString ? user._id.toString() : String(user._id),
  name: user.name,
  email: user.email,
  role: user.role
});

const signup = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const nextRole = role || "patient";

  const existingUser = isDbConnected()
    ? await User.findOne({ email: normalizedEmail })
    : localStore.findUserByEmail(normalizedEmail);
  if (existingUser) {
    throw new ApiError(409, "Email already in use");
  }

  let user;
  if (isDbConnected()) {
    user = await User.create({ name, email: normalizedEmail, password, role: nextRole });
  } else {
    const passwordHash = await bcrypt.hash(password, 10);
    user = localStore.createUser({
      name,
      email: normalizedEmail,
      passwordHash,
      role: nextRole
    });
  }

  if (nextRole === "patient") {
    if (isDbConnected()) {
      await PatientProfile.create({ user: user._id, demographics: {}, history: {} });
    } else {
      localStore.upsertPatientProfile(user._id, { demographics: {}, history: {} });
    }
  }

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  await persistRefreshToken(user._id, refreshToken);

  return res.status(201).json({
    success: true,
    data: {
      user: toAuthUser(user),
      accessToken,
      refreshToken
    }
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const user = isDbConnected()
    ? await User.findOne({ email: normalizedEmail })
    : localStore.findUserByEmail(normalizedEmail);
  const passwordValid = user
    ? (isDbConnected() ? await user.comparePassword(password) : await bcrypt.compare(password, user.passwordHash))
    : false;

  if (!user || !passwordValid) {
    throw new ApiError(401, "Invalid credentials");
  }

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  await persistRefreshToken(user._id, refreshToken);

  return res.json({
    success: true,
    data: {
      user: toAuthUser(user),
      accessToken,
      refreshToken
    }
  });
});

const refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    throw new ApiError(400, "Refresh token is required");
  }

  let payload;
  try {
    payload = jwt.verify(refreshToken, refreshSecret);
  } catch (_error) {
    throw new ApiError(401, "Invalid refresh token");
  }

  const tokenRecord = await validateStoredRefreshToken(refreshToken);
  if (!tokenRecord) {
    throw new ApiError(401, "Refresh token revoked or expired");
  }

  const user = isDbConnected() ? await User.findById(payload.sub) : localStore.findUserById(payload.sub);
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const tokens = await rotateRefreshToken(refreshToken, user);

  return res.json({
    success: true,
    data: tokens
  });
});

const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    await revokeRefreshToken(refreshToken);
  }

  return res.json({ success: true, message: "Logged out" });
});

const me = asyncHandler(async (req, res) => {
  const user = isDbConnected()
    ? await User.findById(req.user.sub).select("name email role")
    : localStore.findUserById(req.user.sub);
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  if (isDbConnected()) {
    return res.json({ success: true, data: user });
  }

  return res.json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
});

module.exports = {
  signupValidators,
  loginValidators,
  signup,
  login,
  refresh,
  logout,
  me
};
