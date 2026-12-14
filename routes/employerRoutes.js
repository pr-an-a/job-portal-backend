// Employer routes -> /api/employer
const express = require("express");
const protect = require("../middleware/protect");
const authorize = require("../middleware/authorize");
const validateObjectId = require("../middleware/validateObjectId");
const { getMyJobs, getJobApplicants, updateApplicationStatus } = require("../controllers/employerController");

const router = express.Router();

router.use(protect, authorize("employer")); // every route below is employer-only

router.get("/jobs", getMyJobs);
router.get("/jobs/:id/applications", validateObjectId, getJobApplicants);
router.patch("/applications/:id/status", validateObjectId, updateApplicationStatus);

module.exports = router;
