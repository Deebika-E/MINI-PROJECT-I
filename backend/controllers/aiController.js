const path = require("path");
const { body } = require("express-validator");
const MedicalReport = require("../models/MedicalReport");
const PatientProfile = require("../models/PatientProfile");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const { generateAiSummary, rebuildKnowledgeIndex } = require("../services/aiService");
const { extractTextFromFile } = require("../utils/fileExtraction");
const { isDbConnected } = require("../config/dbState");
const localStore = require("../services/localStore");

const analyzeValidators = [
  body("text").optional().isString(),
  body("ocrText").optional().isString(),
  body("reportId").optional().isMongoId(),
  body("patientId").optional().isMongoId(),
  body("applyAutoFill")
    .optional()
    .custom((value) => [true, false, "true", "false", "1", "0"].includes(value))
];

const trainValidators = [
  body("datasetPath").optional().isString().isLength({ max: 240 }),
  body("indexPath").optional().isString().isLength({ max: 240 })
];

const toBoolean = (value) => [true, "true", "1"].includes(value);

const mergeTextParts = (...parts) => {
  return parts
    .flat()
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .join("\n\n");
};

const resolveReportFile = async (report) => {
  if (!report?.fileUrl) {
    return null;
  }
  const relative = String(report.fileUrl).replace(/^\/+/, "");
  if (!relative) {
    return null;
  }
  return {
    path: path.join(process.cwd(), relative),
    originalname: report.fileName || relative,
    mimetype: report.fileName?.toLowerCase().endsWith(".pdf") ? "application/pdf" : ""
  };
};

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

const resolveTargetPatientId = (req, report) => {
  if (report?.patient) {
    if (typeof report.patient === "string") {
      return report.patient;
    }
    if (report.patient._id) {
      return String(report.patient._id);
    }
    return String(report.patient);
  }
  if (req.user.role === "patient") {
    return req.user.sub;
  }
  if (["doctor", "admin"].includes(req.user.role) && req.body.patientId) {
    return req.body.patientId;
  }
  return null;
};

const analyzeMedicalText = asyncHandler(async (req, res) => {
  const { text = "", ocrText = "", reportId, applyAutoFill = "true" } = req.body;
  const shouldAutoFill = toBoolean(applyAutoFill);
  const extractionMeta = [];

  let report = null;
  if (reportId) {
    report = isDbConnected() ? await MedicalReport.findById(reportId) : localStore.findReportById(reportId);
  }

  let uploadedText = "";
  if (req.file) {
    const extracted = await extractTextFromFile(req.file);
    uploadedText = extracted.text;
    extractionMeta.push({ source: "request-file", method: extracted.extractionMethod });
  }

  let reportFileText = "";
  if (!uploadedText && report) {
    const reportFile = await resolveReportFile(report);
    if (reportFile) {
      const extracted = await extractTextFromFile(reportFile);
      reportFileText = extracted.text;
      extractionMeta.push({ source: "report-file", method: extracted.extractionMethod });
    }
  }

  const reportFieldsText = report
    ? mergeTextParts(report.diagnosis, report.treatmentNotes, report.prescription, report.reportType)
    : "";

  const sourceText = mergeTextParts(text, ocrText, reportFieldsText, uploadedText, reportFileText);
  const summary = await generateAiSummary(sourceText || "No medical text provided");

  const autofillState = {
    report_updated: false,
    patient_profile_updated: false
  };

  if (shouldAutoFill && report) {
    const fields = summary.extracted_report_fields || {};
    if (!report.diagnosis) {
      report.diagnosis = fields.diagnosis || summary.clinical_summary || "AI summary generated. Clinical diagnosis pending physician confirmation.";
    }
    if (!report.treatmentNotes) {
      report.treatmentNotes = fields.treatment_notes || summary.recommended_followup || "AI-generated follow-up recommendations available.";
    }
    if (!report.prescription) {
      report.prescription = fields.prescription || "No explicit prescription detected in uploaded report.";
    }
    if ((!report.reportType || report.reportType === "General") && fields.report_type) {
      report.reportType = fields.report_type;
    }
    report.aiSummary = summary;
    if (isDbConnected()) {
      await report.save();
    } else {
      report = localStore.updateReportById(report._id, report) || report;
    }
    autofillState.report_updated = true;
  }

  const targetPatientId = resolveTargetPatientId(req, report);
  if (shouldAutoFill && targetPatientId) {
    const demographics = normalizeDemographics(summary.patient_details);

    if (Object.keys(demographics).length > 0) {
      if (isDbConnected()) {
        const existingProfile = await PatientProfile.findOne({ user: targetPatientId });
        const mergedDemographics = {
          ...(existingProfile?.demographics?.toObject ? existingProfile.demographics.toObject() : existingProfile?.demographics || {}),
          ...demographics
        };
        await PatientProfile.findOneAndUpdate(
          { user: targetPatientId },
          { $set: { demographics: mergedDemographics } },
          { new: true, upsert: true }
        );
      } else {
        const existingProfile = localStore.findPatientProfileByUser(targetPatientId);
        const mergedDemographics = {
          ...(existingProfile?.demographics || {}),
          ...demographics
        };
        localStore.upsertPatientProfile(targetPatientId, { demographics: mergedDemographics });
      }
      autofillState.patient_profile_updated = true;
    }

    if (summary.patient_details?.name) {
      if (isDbConnected()) {
        await User.findByIdAndUpdate(targetPatientId, { $set: { name: summary.patient_details.name } });
      } else {
        localStore.updateUserById(targetPatientId, { name: summary.patient_details.name });
      }
    }
  }

  return res.json({
    success: true,
    data: {
      ...summary,
      extracted_text_preview: sourceText.slice(0, 2500),
      extraction_meta: extractionMeta,
      auto_fill: autofillState
    }
  });
});

const trainLocalAssistant = asyncHandler(async (req, res) => {
  const { datasetPath, indexPath } = req.body;
  const result = rebuildKnowledgeIndex({ datasetPath, indexPath });

  return res.json({
    success: true,
    message: "Local AI assistant re-trained successfully",
    data: result
  });
});

module.exports = {
  analyzeValidators,
  trainValidators,
  analyzeMedicalText,
  trainLocalAssistant
};
