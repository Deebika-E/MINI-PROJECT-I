const { body, param } = require("express-validator");
const User = require("../models/User");
const MedicalReport = require("../models/MedicalReport");
const Prescription = require("../models/Prescription");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { isDbConnected } = require("../config/dbState");
const localStore = require("../services/localStore");
const { parsePrescriptionText } = require("../services/prescriptionParser");

const voicePrescriptionValidators = [
  body("transcript").optional().isString(),
  body("text").optional().isString(),
  body("patientId").optional().isMongoId(),
  body("parsed").optional().isObject()
];

const getPatientPrescriptionValidators = [
  param("patientId").isMongoId()
];

const normalizeString = (value) => String(value || "").trim();

const normalizeMedicines = (value) => {
  if (Array.isArray(value)) {
    return [...new Set(value.map((item) => normalizeString(item)).filter(Boolean))];
  }
  if (!value) {
    return [];
  }
  return [...new Set(String(value).split(/\s*(?:,| and )\s*/i).map((item) => normalizeString(item)).filter(Boolean))];
};

const pickFirstNonEmpty = (...values) => {
  for (const value of values) {
    const normalized = normalizeString(value);
    if (normalized) {
      return normalized;
    }
  }
  return "";
};

const escapeRegex = (value) => String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const resolvePatientById = async (patientId) => {
  if (!patientId) {
    return null;
  }

  if (isDbConnected()) {
    return User.findOne({ _id: patientId, role: "patient" });
  }

  const localUser = localStore.findUserById(patientId);
  return localUser && localUser.role === "patient" ? localUser : null;
};

const resolvePatientByName = async (patientName) => {
  const normalized = normalizeString(patientName);
  if (!normalized) {
    return null;
  }

  if (isDbConnected()) {
    const patients = await User.find({
      role: "patient",
      name: { $regex: `^${escapeRegex(normalized)}$`, $options: "i" }
    })
      .sort({ createdAt: 1 })
      .limit(2);

    if (patients.length > 1) {
      throw new ApiError(409, "Multiple patients found with the same name. Use patientId.");
    }
    return patients[0] || null;
  }

  const matches = localStore
    .listUsersByRole("patient")
    .filter((user) => normalizeString(user.name).toLowerCase() === normalized.toLowerCase());
  if (matches.length > 1) {
    throw new ApiError(409, "Multiple patients found with the same name. Use patientId.");
  }
  return matches[0] || null;
};

const buildParsedPayload = ({ bodyPayload, parsedFromText }) => {
  const parsed = bodyPayload?.parsed || {};
  const merged = {
    patientName: pickFirstNonEmpty(parsed.patientName, bodyPayload.patientName, parsedFromText.patientName),
    problem: pickFirstNonEmpty(parsed.problem, parsed.symptoms, bodyPayload.problem, parsedFromText.problem),
    diagnosis: pickFirstNonEmpty(parsed.diagnosis, bodyPayload.diagnosis, parsedFromText.diagnosis),
    prescription: pickFirstNonEmpty(parsed.prescription, bodyPayload.prescription, parsedFromText.prescription),
    duration: pickFirstNonEmpty(parsed.duration, bodyPayload.duration, parsedFromText.duration),
    medicines: normalizeMedicines(parsed.medicines?.length ? parsed.medicines : parsedFromText.medicines),
    sourceText: pickFirstNonEmpty(bodyPayload.transcript, bodyPayload.text, parsedFromText.sourceText)
  };

  if (!merged.problem && merged.diagnosis) {
    merged.problem = merged.diagnosis;
  }
  if (!merged.diagnosis && merged.problem) {
    merged.diagnosis = merged.problem;
  }
  if (!merged.prescription && merged.medicines.length) {
    merged.prescription = merged.medicines.join(", ");
  }
  if (!merged.medicines.length && merged.prescription) {
    merged.medicines = normalizeMedicines(merged.prescription);
  }

  return merged;
};

const createVoicePrescription = asyncHandler(async (req, res) => {
  const transcript = pickFirstNonEmpty(req.body.transcript, req.body.text);
  const parsedFromText = transcript ? parsePrescriptionText(transcript) : {};
  const parsed = buildParsedPayload({ bodyPayload: req.body, parsedFromText });

  if (!parsed.patientName) {
    throw new ApiError(400, "Patient name could not be detected. Please include a patient name in speech.");
  }

  if (!parsed.problem && !parsed.prescription) {
    throw new ApiError(400, "Problem or prescription details are required.");
  }

  const patient = (await resolvePatientById(req.body.patientId)) || (await resolvePatientByName(parsed.patientName));
  if (!patient) {
    throw new ApiError(404, `Patient "${parsed.patientName}" not found`);
  }

  const patientId = patient._id?.toString ? patient._id.toString() : String(patient._id);
  const doctorId = req.user.sub;
  const payload = {
    patient: patientId,
    patientName: patient.name || parsed.patientName,
    problem: parsed.problem,
    diagnosis: parsed.diagnosis,
    prescription: parsed.prescription,
    medicines: parsed.medicines,
    duration: parsed.duration,
    doctorId,
    sourceText: parsed.sourceText
  };

  const prescriptionRecord = isDbConnected()
    ? await Prescription.create(payload)
    : localStore.createPrescription(payload);

  const reportPayload = {
    patient: patientId,
    doctor: doctorId,
    diagnosis: parsed.diagnosis || parsed.problem || "Voice prescription captured",
    treatmentNotes: parsed.problem
      ? `Voice note captured. Symptoms: ${parsed.problem}${parsed.duration ? ` | Duration: ${parsed.duration}` : ""}`
      : "Voice note captured from doctor dictation.",
    prescription: parsed.prescription,
    reportType: "Voice Prescription",
    createdByPatient: false
  };

  const medicalRecord = isDbConnected()
    ? await MedicalReport.create(reportPayload)
    : localStore.createReport(reportPayload);

  return res.status(201).json({
    success: true,
    data: {
      parsed: {
        patientName: payload.patientName,
        problem: payload.problem,
        diagnosis: payload.diagnosis,
        prescription: payload.prescription,
        medicines: payload.medicines,
        duration: payload.duration
      },
      prescription: prescriptionRecord,
      medicalRecord
    }
  });
});

const mapLocalUsersForPrescriptions = (records) =>
  records.map((record) => {
    const doctor = record.doctorId ? localStore.findUserById(record.doctorId) : null;
    return {
      ...record,
      doctorId: doctor ? { _id: doctor._id, name: doctor.name, email: doctor.email } : null
    };
  });

const listMyPrescriptions = asyncHandler(async (req, res) => {
  if (req.user.role !== "patient") {
    throw new ApiError(403, "Forbidden");
  }

  const data = isDbConnected()
    ? await Prescription.find({ patient: req.user.sub })
      .populate("doctorId", "name email")
      .sort({ createdAt: -1 })
    : mapLocalUsersForPrescriptions(
      localStore
        .listPrescriptions({ patient: req.user.sub })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    );

  return res.json({ success: true, data });
});

const listPrescriptionsByPatient = asyncHandler(async (req, res) => {
  const { patientId } = req.params;
  const patient = await resolvePatientById(patientId);
  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }

  const data = isDbConnected()
    ? await Prescription.find({ patient: patientId })
      .populate("doctorId", "name email")
      .sort({ createdAt: -1 })
    : mapLocalUsersForPrescriptions(
      localStore
        .listPrescriptions({ patient: patientId })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    );

  return res.json({ success: true, data });
});

module.exports = {
  voicePrescriptionValidators,
  getPatientPrescriptionValidators,
  createVoicePrescription,
  listMyPrescriptions,
  listPrescriptionsByPatient
};
