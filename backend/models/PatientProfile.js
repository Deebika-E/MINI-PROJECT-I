const mongoose = require("mongoose");

const patientProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    demographics: {
      age: Number,
      gender: String,
      bloodType: String,
      phone: String,
      address: String
    },
    history: {
      allergies: [String],
      chronicConditions: [String],
      surgeries: [String],
      medications: [String],
      notes: String
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("PatientProfile", patientProfileSchema);
