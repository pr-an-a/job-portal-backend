// validateObjectId: rejects a malformed :id in the URL with 400 before it reaches the database.
// Example: GET /api/jobs/abc -> 400 "Invalid ID format"
const mongoose = require("mongoose");

const validateObjectId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid ID format." });
  }
  next();
};

module.exports = validateObjectId;
