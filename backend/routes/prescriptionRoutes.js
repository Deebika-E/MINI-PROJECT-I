const express = require("express");
const {
  voicePrescriptionValidators,
  getPatientPrescriptionValidators,
  createVoicePrescription,
  listMyPrescriptions,
  listPrescriptionsByPatient
} = require("../controllers/prescriptionController");
const authMiddleware = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.use(authMiddleware);

router.post(
  "/voice",
  allowRoles("doctor", "admin"),
  voicePrescriptionValidators,
  validateRequest,
  createVoicePrescription
);

router.get("/me", allowRoles("patient"), listMyPrescriptions);
router.get(
  "/patient/:patientId",
  allowRoles("doctor", "admin"),
  getPatientPrescriptionValidators,
  validateRequest,
  listPrescriptionsByPatient
);

module.exports = router;
