// Application controller: job seeker's view of their own applications
const Application = require("../models/Application");

// GET /api/applications/my  (jobseeker)
const getMyApplications = async (req, res) => {
  const applications = await Application.find({ applicant: req.user._id })
    .populate("job", "title companyName location employmentType status applicationDeadline")
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, message: `${applications.length} application(s) found.`, count: applications.length, data: applications });
};

// GET /api/applications/:id  (the applicant, the job's employer, or an admin)
const getApplicationById = async (req, res) => {
  const application = await Application.findById(req.params.id)
    .populate("job", "title companyName location employer")
    .populate("applicant", "name email phone skills education experience");

  if (!application) {
    return res.status(404).json({ success: false, message: "Application not found." });
  }

  const userId = req.user._id;
  const isApplicant = application.applicant && application.applicant._id.equals(userId);
  const isJobOwner = application.job && application.job.employer.equals(userId);
  const isAdmin = req.user.role === "admin";

  if (!isApplicant && !isJobOwner && !isAdmin) {
    return res.status(403).json({ success: false, message: "You are not allowed to view this application." });
  }

  res.status(200).json({ success: true, message: "Application fetched.", data: application });
};

// DELETE /api/applications/:id  (jobseeker withdraws their own application)
const withdrawApplication = async (req, res) => {
  const application = await Application.findById(req.params.id);

  if (!application) {
    return res.status(404).json({ success: false, message: "Application not found." });
  }
  if (!application.applicant.equals(req.user._id)) {
    return res.status(403).json({ success: false, message: "You can only withdraw your own applications." });
  }
  if (application.status !== "applied") {
    return res.status(400).json({
      success: false,
      message: `Cannot withdraw: the employer has already marked this application as '${application.status}'.`
    });
  }

  await application.deleteOne();
  res.status(200).json({ success: true, message: "Application withdrawn." });
};

module.exports = { getMyApplications, getApplicationById, withdrawApplication };
