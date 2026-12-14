// Central error handler. Express 5 sends every error thrown inside an async controller here,
// so controllers don't need try/catch blocks.

// 404 handler for routes that don't exist
const notFound = (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // Invalid JSON in the request body (thrown by express.json())
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Request body is not valid JSON." });
  }

  // Mongoose schema validation failed
  if (err.name === "ValidationError") {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ success: false, message: "Validation failed.", errors });
  }

  // A value could not be converted to the right type (e.g. bad ObjectId or date)
  if (err.name === "CastError") {
    return res.status(400).json({ success: false, message: `Invalid value for ${err.path}.` });
  }

  // Unique index violated (duplicate email or duplicate application)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {}).join(", ");
    const message =
      field.includes("job") || field.includes("applicant")
        ? "You have already applied for this job."
        : "An account with this email already exists.";
    return res.status(409).json({ success: false, message });
  }

  // Anything else: log it on the server, but never send internal details to the client
  console.error("Unexpected error:", err);
  res.status(err.statusCode || 500).json({ success: false, message: "Something went wrong on the server." });
};

module.exports = { notFound, errorHandler };
