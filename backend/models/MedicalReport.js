const mongoose = require("mongoose");

const medicalReportSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    fileUrl: { type: String },
    fileName: { type: String },
    diagnosis: { type: String, default: "" },
    treatmentNotes: { type: String, default: "" },
    prescription: { type: String, default: "" },
    reportType: { type: String, default: "General" },
    aiSummary: {
      clinical_summary: String,
      patient_friendly_summary: String,
      risk_flags: [String],
      recommended_followup: String,
      extracted_report_fields: {
        diagnosis: String,
        treatment_notes: String,
        prescription: String,
        report_type: String,
        key_findings: [String]
      },
      patient_details: {
        name: String,
        age: Number,
        date_of_birth: String,
        gender: String,
        blood_type: String,
        phone: String,
        address: String,
        identification_number: String
      },
      gp_template: mongoose.Schema.Types.Mixed,
      gp_note_text: String
    },
    createdByPatient: { type: Boolean, default: false }
  },
  { timestamps: true }
);

module.exports = mongoose.model("MedicalReport", medicalReportSchema);
