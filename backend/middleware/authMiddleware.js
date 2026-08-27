const jwt = require("jsonwebtoken");
const accessSecret = process.env.JWT_ACCESS_SECRET || "dev-access-secret-change-in-prod";

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, accessSecret);
    req.user = decoded;
    return next();
  } catch (_error) {
    return res.status(401).json({ success: false, message: "Invalid or expired access token" });
  }
};

module.exports = authMiddleware;
