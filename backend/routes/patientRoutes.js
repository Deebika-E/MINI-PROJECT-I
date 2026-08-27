const express = require("express");
const {
  createPatientValidators,
  updatePatientValidators,
  deletePatientValidators,
  createPatient,
  listPatients,
  getPatient,
  updatePatient,
  getMyProfile,
  deletePatient
} = require("../controllers/patientController");
const authMiddleware = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.use(authMiddleware);

router.get("/me", allowRoles("patient"), getMyProfile);
router.post("/", allowRoles("doctor", "admin"), createPatientValidators, validateRequest, createPatient);
router.get("/", allowRoles("doctor", "admin"), listPatients);
router.get("/:patientId", allowRoles("doctor", "admin"), getPatient);
router.patch("/:patientId", allowRoles("doctor", "admin"), updatePatientValidators, validateRequest, updatePatient);
router.delete("/:patientId", allowRoles("doctor", "admin"), deletePatientValidators, validateRequest, deletePatient);

module.exports = router;
