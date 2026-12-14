// Application model: a job seeker applying to a job
const mongoose = require("mongoose");

const APPLICATION_STATUSES = ["applied", "reviewed", "shortlisted", "rejected", "hired"];

// Embedded history entry: lets the job seeker track every status change
const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: APPLICATION_STATUSES, required: true },
    changedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: "Job", required: true },
    applicant: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    coverLetter: { type: String, trim: true, maxlength: 2000, default: "" },
    resumeLink: { type: String, trim: true, maxlength: 500, default: "" },
    status: { type: String, enum: APPLICATION_STATUSES, default: "applied" },
    statusHistory: { type: [statusHistorySchema], default: () => [{ status: "applied" }] }
  },
  { timestamps: true }
);

// Duplicate prevention at database level: one application per (job, applicant) pair
applicationSchema.index({ job: 1, applicant: 1 }, { unique: true });

module.exports = mongoose.model("Application", applicationSchema);
module.exports.APPLICATION_STATUSES = APPLICATION_STATUSES;
