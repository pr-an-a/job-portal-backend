// Job model: a job posting created by an employer
const mongoose = require("mongoose");

const EMPLOYMENT_TYPES = ["full-time", "part-time", "contract", "internship"];
const JOB_STATUSES = ["open", "closed"];

// Embedded salary range (min, max, currency)
const salaryRangeSchema = new mongoose.Schema(
  {
    min: { type: Number, required: true, min: 0 },
    max: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "INR", uppercase: true, trim: true }
  },
  { _id: false }
);

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, "Job title is required"], trim: true, minlength: 3, maxlength: 100 },
    companyName: { type: String, required: [true, "Company name is required"], trim: true, maxlength: 150 },
    description: { type: String, required: [true, "Description is required"], trim: true, minlength: 20, maxlength: 5000 },
    location: { type: String, required: [true, "Location is required"], trim: true, maxlength: 100 },
    employmentType: { type: String, enum: EMPLOYMENT_TYPES, required: [true, "Employment type is required"] },
    salaryRange: { type: salaryRangeSchema, required: [true, "Salary range is required"] },
    requiredSkills: { type: [String], default: [] },
    experienceRequired: { type: String, trim: true, default: "Fresher", maxlength: 50 }, // e.g. "0-2 years"
    applicationDeadline: { type: Date, required: [true, "Application deadline is required"] },
    status: { type: String, enum: JOB_STATUSES, default: "open" },

    // Reference: which employer (User) posted this job
    employer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
  },
  // createdAt works as the "posted date"
  { timestamps: true }
);

// Extra rule that one field alone cannot check: max salary must be >= min salary
jobSchema.pre("validate", function () {
  if (this.salaryRange && this.salaryRange.max < this.salaryRange.min) {
    this.invalidate("salaryRange.max", "Maximum salary must be greater than or equal to minimum salary");
  }
});

module.exports = mongoose.model("Job", jobSchema);
module.exports.EMPLOYMENT_TYPES = EMPLOYMENT_TYPES;
module.exports.JOB_STATUSES = JOB_STATUSES;
