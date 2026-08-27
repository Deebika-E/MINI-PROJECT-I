const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const RefreshToken = require("../models/RefreshToken");
const { isDbConnected } = require("../config/dbState");
const localStore = require("./localStore");
const accessSecret = process.env.JWT_ACCESS_SECRET || "dev-access-secret-change-in-prod";
const refreshSecret = process.env.JWT_REFRESH_SECRET || "dev-refresh-secret-change-in-prod";

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const generateAccessToken = (user) => {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, name: user.name, email: user.email },
    accessSecret,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m" }
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, jti: crypto.randomUUID() },
    refreshSecret,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d" }
  );
};

const persistRefreshToken = async (userId, refreshToken) => {
  const payload = jwt.verify(refreshToken, refreshSecret);
  const expiresAt = new Date(payload.exp * 1000);

  const tokenHash = hashToken(refreshToken);
  if (isDbConnected()) {
    await RefreshToken.create({
      user: userId,
      tokenHash,
      expiresAt
    });
    return;
  }

  localStore.createRefreshToken({
    user: String(userId),
    tokenHash,
    expiresAt
  });
};

const rotateRefreshToken = async (oldRefreshToken, user) => {
  const oldHash = hashToken(oldRefreshToken);
  if (isDbConnected()) {
    await RefreshToken.findOneAndUpdate(
      { tokenHash: oldHash, revokedAt: null },
      { revokedAt: new Date() }
    );
  } else {
    localStore.revokeRefreshTokenByHash(oldHash, true);
  }

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  await persistRefreshToken(user._id, refreshToken);

  return { accessToken, refreshToken };
};

const revokeRefreshToken = async (refreshToken) => {
  const tokenHash = hashToken(refreshToken);
  if (isDbConnected()) {
    await RefreshToken.findOneAndUpdate({ tokenHash }, { revokedAt: new Date() });
    return;
  }
  localStore.revokeRefreshTokenByHash(tokenHash, false);
};

const validateStoredRefreshToken = async (refreshToken) => {
  const tokenHash = hashToken(refreshToken);
  const doc = isDbConnected()
    ? await RefreshToken.findOne({ tokenHash, revokedAt: null })
    : localStore.findActiveRefreshTokenByHash(tokenHash);
  if (!doc || new Date(doc.expiresAt) < new Date()) {
    return null;
  }
  return doc;
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  persistRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  validateStoredRefreshToken
};
