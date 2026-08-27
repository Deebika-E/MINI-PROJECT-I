const mongoose = require("mongoose");

const prescriptionSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    patientName: { type: String, required: true, trim: true },
    problem: { type: String, default: "", trim: true },
    diagnosis: { type: String, default: "", trim: true },
    prescription: { type: String, default: "", trim: true },
    medicines: [{ type: String, trim: true }],
    duration: { type: String, default: "", trim: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    sourceText: { type: String, default: "" }
  },
  { timestamps: true }
);

prescriptionSchema.index({ patient: 1, createdAt: -1 });
prescriptionSchema.index({ doctorId: 1, createdAt: -1 });

module.exports = mongoose.model("Prescription", prescriptionSchema);
