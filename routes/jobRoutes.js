// Job routes -> /api/jobs
const express = require("express");
const protect = require("../middleware/protect");
const authorize = require("../middleware/authorize");
const validateObjectId = require("../middleware/validateObjectId");
const { getJobs, getJobById, createJob, updateJob, deleteJob, applyToJob } = require("../controllers/jobController");

const router = express.Router();

// Public
router.get("/", getJobs);
router.get("/:id", validateObjectId, getJobById);

// Employer only (ownership is checked inside the controller)
router.post("/", protect, authorize("employer"), createJob);
router.put("/:id", protect, authorize("employer"), validateObjectId, updateJob);
router.delete("/:id", protect, authorize("employer"), validateObjectId, deleteJob);

// Job seeker only
router.post("/:id/apply", protect, authorize("jobseeker"), validateObjectId, applyToJob);

module.exports = router;
