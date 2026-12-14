// Employer controller: employer's own jobs, applicants for a job, and updating application status
const Job = require("../models/Job");
const Application = require("../models/Application");
const { APPLICATION_STATUSES } = require("../models/Application");

// GET /api/employer/jobs  (employer) - own jobs with number of applicants
const getMyJobs = async (req, res) => {
  const jobs = await Job.find({ employer: req.user._id }).sort({ createdAt: -1 }).lean();

  // Count applications for each job
  for (const job of jobs) {
    job.applicantCount = await Application.countDocuments({ job: job._id });
  }

  res.status(200).json({ success: true, message: `${jobs.length} job(s) found.`, count: jobs.length, data: jobs });
};

// GET /api/employer/jobs/:id/applications  (employer, owner only)
const getJobApplicants = async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) {
    return res.status(404).json({ success: false, message: "Job not found." });
  }
  if (!job.employer.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: "You can only view applicants for your own jobs." });
  }

  const applications = await Application.find({ job: job._id })
    .populate("applicant", "name email phone skills education experience")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    message: `${applications.length} applicant(s) for "${job.title}".`,
    count: applications.length,
    data: applications
  });
};

// PATCH /api/employer/applications/:id/status  (employer, owner of the related job only)
const updateApplicationStatus = async (req, res) => {
  const { status } = req.body;
  const allowed = APPLICATION_STATUSES.filter((s) => s !== "applied"); // employers move it forward

  if (!allowed.includes(status)) {
    return res.status(400).json({ success: false, message: `Status must be one of: ${allowed.join(", ")}.` });
  }

  const application = await Application.findById(req.params.id).populate("job", "employer title");
  if (!application) {
    return res.status(404).json({ success: false, message: "Application not found." });
  }
  if (!application.job || !application.job.employer.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: "You can only update applications for your own jobs." });
  }
  if (application.status === status) {
    return res.status(400).json({ success: false, message: `Application is already '${status}'.` });
  }

  application.status = status;
  application.statusHistory.push({ status }); // keeps a timeline the job seeker can track
  await application.save();

  res.status(200).json({ success: true, message: `Application status updated to '${status}'.`, data: application });
};

module.exports = { getMyJobs, getJobApplicants, updateApplicationStatus };
