const errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const safeMessage = statusCode >= 500 ? "Internal server error" : err.message;

  return res.status(statusCode).json({
    success: false,
    message: safeMessage
  });
};

module.exports = errorHandler;
