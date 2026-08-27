#!/usr/bin/env node
require("dotenv").config();

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const MedicalReport = require("../models/MedicalReport");
const localStore = require("../services/localStore");
const {
  DEFAULT_DATASET_PATH,
  resolveTrainingPath
} = require("../services/localAiKnowledge");

const DATA_DIR = path.join(__dirname, "..", "data");
const SEED_DATASET_PATH = path.join(DATA_DIR, "medical_seed_dataset.jsonl");

const parseArgs = (argv) => {
  const options = {
    output: DEFAULT_DATASET_PATH,
    realOnly: false,
    maxReports: 5000
  };

  for (const arg of argv) {
    if (arg === "--real-only") {
      options.realOnly = true;
      continue;
    }
    if (arg.startsWith("--output=")) {
      options.output = arg.slice("--output=".length).trim();
      continue;
    }
    if (arg.startsWith("--max-reports=")) {
      const parsed = Number(arg.slice("--max-reports=".length).trim());
      if (Number.isInteger(parsed) && parsed > 0) {
        options.maxReports = parsed;
      }
    }
  }
  return options;
};

const toSafeString = (value) => String(value || "").trim();

const toSafeArray = (value) => {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => toSafeString(item))
    .filter(Boolean);
};

const redactSensitiveText = (input) => {
  return toSafeString(input)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]")
    .replace(/\b(?:\+?\d[\d\s-]{8,}\d)\b/g, "[REDACTED_PHONE]")
    .replace(/\b\d{10,}\b/g, "[REDACTED_ID]")
    .replace(/\b(\d{1,4}\s+)?[A-Za-z0-9.\s]+\b(street|st|road|rd|avenue|ave|lane|ln|drive|dr)\b/gi, "[REDACTED_ADDRESS]");
};

const normalizeAge = (value) => {
  const age = Number(value);
  return Number.isFinite(age) && age > 0 && age < 120 ? age : null;
};

const safeRiskFlags = (aiSummary) => {
  return toSafeArray(aiSummary?.risk_flags).slice(0, 12);
};

const buildTextBlock = (report, aiSummary) => {
  const extracted = aiSummary?.extracted_report_fields || {};
  const parts = [
    report.reportType ? `Report Type: ${report.reportType}` : "",
    report.diagnosis ? `Diagnosis: ${report.diagnosis}` : "",
    report.treatmentNotes ? `Treatment Notes: ${report.treatmentNotes}` : "",
    report.prescription ? `Prescription: ${report.prescription}` : "",
    toSafeString(aiSummary?.clinical_summary) ? `AI Clinical Summary: ${aiSummary.clinical_summary}` : "",
    toSafeString(aiSummary?.gp_note_text) ? `GP Note: ${aiSummary.gp_note_text}` : "",
    Array.isArray(extracted.key_findings) && extracted.key_findings.length
      ? `Key Findings: ${extracted.key_findings.map((item) => toSafeString(item)).filter(Boolean).join("; ")}`
      : ""
  ];

  return redactSensitiveText(parts.filter(Boolean).join("\n")).slice(0, 24000);
};

const buildDatasetRecord = (report, sourceTag) => {
  const aiSummary = report.aiSummary || {};
  const extracted = aiSummary.extracted_report_fields || {};
  const patientDetails = aiSummary.patient_details || {};

  const text = buildTextBlock(report, aiSummary);
  if (!text) {
    return null;
  }

  return {
    id: `real-${toSafeString(report._id) || Math.random().toString(36).slice(2)}`,
    source: sourceTag,
    title: `${toSafeString(report.reportType) || "General"} case`,
    text,
    clinical_summary: redactSensitiveText(toSafeString(aiSummary.clinical_summary || report.diagnosis)).slice(0, 1200),
    patient_friendly_summary: redactSensitiveText(toSafeString(aiSummary.patient_friendly_summary)).slice(0, 1200),
    diagnosis: redactSensitiveText(toSafeString(extracted.diagnosis || report.diagnosis)).slice(0, 600),
    treatment_notes: redactSensitiveText(toSafeString(extracted.treatment_notes || report.treatmentNotes)).slice(0, 700),
    prescription: redactSensitiveText(toSafeString(extracted.prescription || report.prescription)).slice(0, 500),
    report_type: toSafeString(report.reportType || extracted.report_type) || "General",
    risk_flags: safeRiskFlags(aiSummary),
    recommended_followup: redactSensitiveText(toSafeString(aiSummary.recommended_followup)).slice(0, 700),
    patient_details: {
      age: normalizeAge(patientDetails.age),
      gender: toSafeString(patientDetails.gender),
      blood_type: toSafeString(patientDetails.blood_type)
    }
  };
};

const readJsonlRecords = (filePath) => {
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw
    .split(/\r?\n/g)
    .map((line) => line.trim())
    .filter(Boolean);

  const records = [];
  for (const line of lines) {
    try {
      records.push(JSON.parse(line));
    } catch (_error) {
      // Ignore malformed row.
    }
  }
  return records;
};

const dedupeRecords = (records) => {
  const seen = new Set();
  const deduped = [];
  for (const record of records) {
    const signature = [
      toSafeString(record.diagnosis).toLowerCase(),
      toSafeString(record.treatment_notes).toLowerCase(),
      toSafeString(record.prescription).toLowerCase(),
      toSafeString(record.clinical_summary).toLowerCase()
    ]
      .join("|")
      .slice(0, 1600);

    if (!signature || seen.has(signature)) {
      continue;
    }
    seen.add(signature);
    deduped.push(record);
  }
  return deduped;
};

const fetchReports = async (maxReports) => {
  const connected = await connectDB();
  if (connected && isDbConnected()) {
    const docs = await MedicalReport.find({})
      .sort({ createdAt: -1 })
      .limit(maxReports)
      .lean();

    return {
      source: "hospital-report-mongodb",
      reports: docs
    };
  }

  const docs = localStore
    .listReports()
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, maxReports);

  return {
    source: "hospital-report-local",
    reports: docs
  };
};

const writeJsonl = (filePath, records) => {
  const lines = records.map((record) => JSON.stringify(record));
  fs.writeFileSync(filePath, `${lines.join("\n")}\n`, "utf8");
};

const main = async () => {
  const options = parseArgs(process.argv.slice(2));
  const outputPath = resolveTrainingPath(options.output, DEFAULT_DATASET_PATH);

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  const fetched = await fetchReports(options.maxReports);
  const realRecords = fetched.reports
    .map((report) => buildDatasetRecord(report, fetched.source))
    .filter(Boolean);

  const seedRecords = options.realOnly ? [] : readJsonlRecords(SEED_DATASET_PATH);
  const merged = dedupeRecords([...seedRecords, ...realRecords]);

  if (!merged.length) {
    throw new Error("No training records available. Add reports first or remove --real-only.");
  }

  writeJsonl(outputPath, merged);

  // eslint-disable-next-line no-console
  console.log(`Dataset exported: ${outputPath}`);
  // eslint-disable-next-line no-console
  console.log(`Total records: ${merged.length} (real: ${realRecords.length}, seed: ${seedRecords.length})`);
};

main()
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error("Dataset export failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await mongoose.disconnect();
    } catch (_error) {
      // Ignore disconnect failures.
    }
  });
