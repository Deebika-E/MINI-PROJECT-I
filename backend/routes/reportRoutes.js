const express = require("express");
const {
  createReportValidators,
  getReportValidators,
  createReportByDoctor,
  createReportByPatient,
  listReports,
  getReportById
} = require("../controllers/reportController");
const authMiddleware = require("../middleware/authMiddleware");
const allowRoles = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

router.use(authMiddleware);

router.post(
  "/doctor",
  allowRoles("doctor", "admin"),
  upload.single("file"),
  createReportValidators,
  validateRequest,
  createReportByDoctor
);

router.post(
  "/patient-upload",
  allowRoles("patient"),
  upload.single("file"),
  createReportByPatient
);

router.get("/", listReports);
router.get("/:reportId", getReportValidators, validateRequest, getReportById);

module.exports = router;
