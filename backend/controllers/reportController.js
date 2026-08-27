const { body, param } = require("express-validator");
const MedicalReport = require("../models/MedicalReport");
const PatientProfile = require("../models/PatientProfile");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const { isDbConnected } = require("../config/dbState");
const localStore = require("../services/localStore");
const { extractTextFromFile } = require("../utils/fileExtraction");
const { generateAiSummary } = require("../services/aiService");

const createReportValidators = [
  body("patientId").isMongoId(),
  body("diagnosis").optional().isString(),
  body("treatmentNotes").optional().isString(),
  body("prescription").optional().isString()
];

const getReportValidators = [
  param("reportId").isMongoId()
];

const normalizeDemographics = (patientDetails = {}) => {
  const age = Number(patientDetails.age);
  return {
    ...(Number.isFinite(age) && age > 0 ? { age } : {}),
    ...(patientDetails.gender ? { gender: patientDetails.gender } : {}),
    ...(patientDetails.blood_type ? { bloodType: patientDetails.blood_type } : {}),
    ...(patientDetails.phone ? { phone: patientDetails.phone } : {}),
    ...(patientDetails.address ? { address: patientDetails.address } : {})
  };
};

const persistReport = async (report) => {
  if (isDbConnected()) {
    await report.save();
    return report;
  }
  return localStore.updateReportById(report._id, report);
};

const populateUsers = (report) => {
  const patient = report.patient ? localStore.findUserById(report.patient) : null;
  const doctor = report.doctor ? localStore.findUserById(report.doctor) : null;
  return {
    ...report,
    patient: patient ? { _id: patient._id, name: patient.name, email: patient.email } : null,
    doctor: doctor ? { _id: doctor._id, name: doctor.name, email: doctor.email } : null
  };
};

const enrichReportFromAi = async ({ report, patientId, file }) => {
  if (!file) {
    return null;
  }

  const extracted = await extractTextFromFile(file);
  const sourceText = [
    report.diagnosis,
    report.treatmentNotes,
    report.prescription,
    extracted.text
  ]
    .filter(Boolean)
    .join("\n\n");

  const summary = await generateAiSummary(sourceText || "No medical text provided");
  const fields = summary.extracted_report_fields || {};

  if (!report.diagnosis) {
    report.diagnosis = fields.diagnosis || summary.clinical_summary || "AI summary generated. Clinical diagnosis pending physician confirmation.";
  }
  if (!report.treatmentNotes || report.treatmentNotes === "Patient uploaded record") {
    report.treatmentNotes = fields.treatment_notes || summary.recommended_followup || report.treatmentNotes;
  }
  if (!report.prescription) {
    report.prescription = fields.prescription || "No explicit prescription detected in uploaded report.";
  }
  if ((!report.reportType || report.reportType === "General" || report.reportType === "Patient Upload") && fields.report_type) {
    report.reportType = fields.report_type;
  }

  report.aiSummary = summary;
  await persistReport(report);

  const demographics = normalizeDemographics(summary.patient_details);
  if (Object.keys(demographics).length > 0) {
    if (isDbConnected()) {
      const existingProfile = await PatientProfile.findOne({ user: patientId });
      const mergedDemographics = {
        ...(existingProfile?.demographics?.toObject ? existingProfile.demographics.toObject() : existingProfile?.demographics || {}),
        ...demographics
      };
      await PatientProfile.findOneAndUpdate(
        { user: patientId },
        { $set: { demographics: mergedDemographics } },
        { new: true, upsert: true }
      );
    } else {
      const existingProfile = localStore.findPatientProfileByUser(patientId);
      const mergedDemographics = {
        ...(existingProfile?.demographics || {}),
        ...demographics
      };
      localStore.upsertPatientProfile(patientId, { demographics: mergedDemographics });
    }
  }

  const detectedName = summary.patient_details?.name;
  if (detectedName && detectedName.length > 2 && !detectedName.includes("@")) {
    if (isDbConnected()) {
      await User.findByIdAndUpdate(patientId, { $set: { name: detectedName } });
    } else {
      localStore.updateUserById(patientId, { name: detectedName });
    }
  }

  return {
    summary,
    extractionMethod: extracted.extractionMethod
  };
};

const createReportByDoctor = asyncHandler(async (req, res) => {
  const { patientId, diagnosis = "", treatmentNotes = "", prescription = "", reportType = "General" } = req.body;
  const patient = isDbConnected()
    ? await User.findOne({ _id: patientId, role: "patient" })
    : (() => {
      const user = localStore.findUserById(patientId);
      return user && user.role === "patient" ? user : null;
    })();

  if (!patient) {
    throw new ApiError(404, "Patient not found");
  }

  const report = isDbConnected()
    ? await MedicalReport.create({
      patient: patientId,
      doctor: req.user.sub,
      diagnosis,
      treatmentNotes,
      prescription,
      reportType,
      fileUrl: req.file ? `/uploads/${req.file.filename}` : "",
      fileName: req.file ? req.file.originalname : "",
      createdByPatient: false
    })
    : localStore.createReport({
      patient: patientId,
      doctor: req.user.sub,
      diagnosis,
      treatmentNotes,
      prescription,
      reportType,
      fileUrl: req.file ? `/uploads/${req.file.filename}` : "",
      fileName: req.file ? req.file.originalname : "",
      createdByPatient: false
    });

  const ai = await enrichReportFromAi({ report, patientId, file: req.file });
  return res.status(201).json({ success: true, data: report, ai });
});

const createReportByPatient = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, "File is required");
  }

  const report = isDbConnected()
    ? await MedicalReport.create({
      patient: req.user.sub,
      doctor: null,
      diagnosis: "",
      treatmentNotes: req.body.treatmentNotes || "Patient uploaded record",
      prescription: "",
      reportType: req.body.reportType || "Patient Upload",
      fileUrl: `/uploads/${req.file.filename}`,
      fileName: req.file.originalname,
      createdByPatient: true
    })
    : localStore.createReport({
      patient: req.user.sub,
      doctor: null,
      diagnosis: "",
      treatmentNotes: req.body.treatmentNotes || "Patient uploaded record",
      prescription: "",
      reportType: req.body.reportType || "Patient Upload",
      fileUrl: `/uploads/${req.file.filename}`,
      fileName: req.file.originalname,
      createdByPatient: true
    });

  const ai = await enrichReportFromAi({ report, patientId: req.user.sub, file: req.file });
  return res.status(201).json({ success: true, data: report, ai });
});

const listReports = asyncHandler(async (req, res) => {
  let reports;
  if (isDbConnected()) {
    const query = req.user.role === "patient" ? { patient: req.user.sub } : {};
    reports = await MedicalReport.find(query)
      .populate("patient", "name email")
      .populate("doctor", "name email")
      .sort({ createdAt: -1 });
  } else {
    reports = localStore
      .listReports(req.user.role === "patient" ? { patient: req.user.sub } : {})
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(populateUsers);
  }

  return res.json({ success: true, data: reports });
});

const getReportById = asyncHandler(async (req, res) => {
  const report = isDbConnected()
    ? await MedicalReport.findById(req.params.reportId)
      .populate("patient", "name email")
      .populate("doctor", "name email")
    : (() => {
      const local = localStore.findReportById(req.params.reportId);
      return local ? populateUsers(local) : null;
    })();

  if (!report) {
    throw new ApiError(404, "Report not found");
  }

  const patientId = isDbConnected()
    ? report.patient?._id?.toString()
    : report.patient?._id || report.patient;

  if (req.user.role === "patient" && patientId !== req.user.sub) {
    throw new ApiError(403, "Forbidden");
  }

  return res.json({ success: true, data: report });
});

module.exports = {
  createReportValidators,
  getReportValidators,
  createReportByDoctor,
  createReportByPatient,
  listReports,
  getReportById
};
