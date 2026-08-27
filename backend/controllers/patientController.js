const { body, param } = require("express-validator");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const PatientProfile = require("../models/PatientProfile");
const MedicalReport = require("../models/MedicalReport");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { isDbConnected } = require("../config/dbState");
const localStore = require("../services/localStore");

const createPatientValidators = [
  body("name").trim().notEmpty(),
  body("email").isEmail(),
  body("password").isLength({ min: 8 })
];

const updatePatientValidators = [
  param("patientId").isMongoId()
];

const deletePatientValidators = [
  param("patientId").isMongoId()
];

const toPublicUser = (user) => ({
  _id: user._id?.toString ? user._id.toString() : String(user._id),
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt
});

const populateDoctorForLocalReports = (reports) => {
  return reports.map((report) => {
    const doctor = report.doctor ? localStore.findUserById(report.doctor) : null;
    return {
      ...report,
      doctor: doctor ? { _id: doctor._id, name: doctor.name, email: doctor.email } : null
    };
  });
};

const createPatient = asyncHandler(async (req, res) => {
  const { name, email, password, demographics = {}, history = {} } = req.body;
  const normalizedEmail = String(email || "").trim().toLowerCase();

  const existing = isDbConnected()
    ? await User.findOne({ email: normalizedEmail })
    : localStore.findUserByEmail(normalizedEmail);
  if (existing) {
    throw new ApiError(409, "Patient email already exists");
  }

  if (isDbConnected()) {
    const user = await User.create({ name, email: normalizedEmail, password, role: "patient" });
    const profile = await PatientProfile.create({ user: user._id, demographics, history });

    return res.status(201).json({
      success: true,
      data: { user, profile }
    });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = localStore.createUser({ name, email: normalizedEmail, passwordHash, role: "patient" });
  const profile = localStore.upsertPatientProfile(user._id, { demographics, history });

  return res.status(201).json({
    success: true,
    data: { user: toPublicUser(user), profile }
  });
});

const listPatients = asyncHandler(async (_req, res) => {
  if (isDbConnected()) {
    const patients = await User.find({ role: "patient" }).select("name email createdAt");
    return res.json({ success: true, data: patients });
  }

  const patients = localStore.listUsersByRole("patient").map((patient) => ({
    _id: patient._id,
    name: patient.name,
    email: patient.email,
    createdAt: patient.createdAt
  }));
  return res.json({ success: true, data: patients });
});

const getPatient = asyncHandler(async (req, res) => {
  const { patientId } = req.params;

  let user;
  let profile;
  let reports;

  if (isDbConnected()) {
    user = await User.findOne({ _id: patientId, role: "patient" }).select("name email role");
    if (!user) {
      throw new ApiError(404, "Patient not found");
    }

    profile = await PatientProfile.findOne({ user: patientId });
    reports = await MedicalReport.find({ patient: patientId })
      .populate("doctor", "name email")
      .sort({ createdAt: -1 });
  } else {
    const localUser = localStore.findUserById(patientId);
    if (!localUser || localUser.role !== "patient") {
      throw new ApiError(404, "Patient not found");
    }
    user = { _id: localUser._id, name: localUser.name, email: localUser.email, role: localUser.role };
    profile = localStore.findPatientProfileByUser(patientId);
    reports = populateDoctorForLocalReports(
      localStore
        .listReports({ patient: patientId })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    );
  }

  return res.json({ success: true, data: { user, profile, reports } });
});

const updatePatient = asyncHandler(async (req, res) => {
  const { patientId } = req.params;
  const { name, demographics, history } = req.body;

  let user;
  let profile;

  if (isDbConnected()) {
    user = await User.findOne({ _id: patientId, role: "patient" });
    if (!user) {
      throw new ApiError(404, "Patient not found");
    }

    if (name) {
      user.name = name;
      await user.save();
    }

    profile = await PatientProfile.findOneAndUpdate(
      { user: patientId },
      {
        ...(demographics && { demographics }),
        ...(history && { history })
      },
      { new: true }
    );
  } else {
    const localUser = localStore.findUserById(patientId);
    if (!localUser || localUser.role !== "patient") {
      throw new ApiError(404, "Patient not found");
    }

    user = name ? localStore.updateUserById(patientId, { name }) : localUser;
    profile = localStore.upsertPatientProfile(patientId, {
      ...(demographics !== undefined ? { demographics } : {}),
      ...(history !== undefined ? { history } : {})
    });
  }

  return res.json({ success: true, data: { user, profile } });
});

const getMyProfile = asyncHandler(async (req, res) => {
  const userId = req.user.sub;

  if (isDbConnected()) {
    const user = await User.findById(userId).select("name email role");
    const profile = await PatientProfile.findOne({ user: userId });
    const reports = await MedicalReport.find({ patient: userId }).populate("doctor", "name email").sort({ createdAt: -1 });
    return res.json({ success: true, data: { user, profile, reports } });
  }

  const localUser = localStore.findUserById(userId);
  if (!localUser) {
    throw new ApiError(404, "User not found");
  }
  const user = { _id: localUser._id, name: localUser.name, email: localUser.email, role: localUser.role };
  const profile = localStore.findPatientProfileByUser(userId);
  const reports = populateDoctorForLocalReports(
    localStore
      .listReports({ patient: userId })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  );

  return res.json({ success: true, data: { user, profile, reports } });
});

const deletePatient = asyncHandler(async (req, res) => {
  const { patientId } = req.params;

  if (isDbConnected()) {
    const user = await User.findOne({ _id: patientId, role: "patient" });
    if (!user) {
      throw new ApiError(404, "Patient not found");
    }

    await MedicalReport.deleteMany({ patient: patientId });
    await PatientProfile.findOneAndDelete({ user: patientId });
    await User.findByIdAndDelete(patientId);
  } else {
    const user = localStore.findUserById(patientId);
    if (!user || user.role !== "patient") {
      throw new ApiError(404, "Patient not found");
    }

    localStore.deleteReportsByPatient(patientId);
    localStore.deletePatientProfileByUser(patientId);
    localStore.deleteUserById(patientId);
  }

  return res.json({ success: true, message: "Patient and related records deleted" });
});

module.exports = {
  createPatientValidators,
  updatePatientValidators,
  deletePatientValidators,
  createPatient,
  listPatients,
  getPatient,
  updatePatient,
  getMyProfile,
  deletePatient
};
