const express = require("express");
const {
  signupValidators,
  loginValidators,
  signup,
  login,
  refresh,
  logout,
  me
} = require("../controllers/authController");
const validateRequest = require("../middleware/validateRequest");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/signup", signupValidators, validateRequest, signup);
router.post("/register", signupValidators, validateRequest, signup);
router.post("/login", loginValidators, validateRequest, login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/me", authMiddleware, me);

module.exports = router;
