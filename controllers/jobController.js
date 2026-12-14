// Job controller: public job listing + employer job CRUD + applying for a job
const Job = require("../models/Job");
const Application = require("../models/Application");
const { pickFields, validateJob, validateApplication } = require("../utils/validators");

const JOB_FIELDS = [
  "title",
  "companyName",
  "description",
  "location",
  "employmentType",
  "salaryRange",
  "requiredSkills",
  "experienceRequired",
  "applicationDeadline",
  "status"
];

// Escape special regex characters so user search text is treated as plain text
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/jobs  (public) - only open jobs whose deadline has not passed
// Optional filters: ?keyword=node&location=hyderabad&type=full-time
const getJobs = async (req, res) => {
  const filter = { status: "open", applicationDeadline: { $gt: new Date() } };
  const { keyword, location, type } = req.query;

  if (keyword) {
    const regex = new RegExp(escapeRegex(String(keyword)), "i");
    filter.$or = [{ title: regex }, { description: regex }, { requiredSkills: regex }];
  }
  if (location) filter.location = new RegExp(escapeRegex(String(location)), "i");
  if (type) filter.employmentType = String(type);

  const jobs = await Job.find(filter).populate("employer", "name companyName").sort({ createdAt: -1 });

  res.status(200).json({ success: true, message: `${jobs.length} job(s) found.`, count: jobs.length, data: jobs });
};

// GET /api/jobs/:id  (public)
const getJobById = async (req, res) => {
  const job = await Job.findById(req.params.id).populate("employer", "name companyName");
  if (!job) {
    return res.status(404).json({ success: false, message: "Job not found." });
  }
  res.status(200).json({ success: true, message: "Job fetched.", data: job });
};

// POST /api/jobs  (employer)
const createJob = async (req, res) => {
  const errors = validateJob(req.body);
  if (errors.length) {
    return res.status(400).json({ success: false, message: "Invalid input.", errors });
  }

  const job = await Job.create({
    ...pickFields(req.body, JOB_FIELDS),
    employer: req.user._id // the owner is always the logged-in employer, never taken from the body
  });

  res.status(201).json({ success: true, message: "Job created.", data: job });
};

// Helper: find a job and make sure the logged-in employer owns it.
// Sends the error response itself and returns null if not allowed.
const findOwnJob = async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) {
    res.status(404).json({ success: false, message: "Job not found." });
    return null;
  }
  if (!job.employer.equals(req.user._id)) {
    res.status(403).json({ success: false, message: "You can only manage your own jobs." });
    return null;
  }
  return job;
};

// PUT /api/jobs/:id  (employer, owner only)
const updateJob = async (req, res) => {
  const errors = validateJob(req.body, true);
  if (errors.length) {
    return res.status(400).json({ success: false, message: "Invalid input.", errors });
  }

  const updates = pickFields(req.body, JOB_FIELDS);
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ success: false, message: "Nothing to update." });
  }

  const job = await findOwnJob(req, res);
  if (!job) return;

  Object.assign(job, updates);
  await job.save();

  res.status(200).json({ success: true, message: "Job updated.", data: job });
};

// DELETE /api/jobs/:id  (employer, owner only) - also removes the job's applications
const deleteJob = async (req, res) => {
  const job = await findOwnJob(req, res);
  if (!job) return;

  await Application.deleteMany({ job: job._id });
  await job.deleteOne();

  res.status(200).json({ success: true, message: "Job and its applications deleted." });
};

// POST /api/jobs/:id/apply  (jobseeker)
const applyToJob = async (req, res) => {
  const errors = validateApplication(req.body);
  if (errors.length) {
    return res.status(400).json({ success: false, message: "Invalid input.", errors });
  }

  const job = await Job.findById(req.params.id);
  if (!job) {
    return res.status(404).json({ success: false, message: "Job not found." });
  }
  if (job.status !== "open" || job.applicationDeadline <= new Date()) {
    return res.status(400).json({ success: false, message: "This job is closed or its application deadline has passed." });
  }

  // Duplicate check in code (the unique index in the model is a second safety net)
  const alreadyApplied = await Application.exists({ job: job._id, applicant: req.user._id });
  if (alreadyApplied) {
    return res.status(409).json({ success: false, message: "You have already applied for this job." });
  }

  const application = await Application.create({
    job: job._id,
    applicant: req.user._id,
    coverLetter: req.body.coverLetter,
    resumeLink: req.body.resumeLink
  });

  res.status(201).json({ success: true, message: "Application submitted.", data: application });
};

module.exports = { getJobs, getJobById, createJob, updateJob, deleteJob, applyToJob };
