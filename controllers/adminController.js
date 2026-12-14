// Admin controller: manage users, jobs and view platform data
const User = require("../models/User");
const Job = require("../models/Job");
const Application = require("../models/Application");
const { ROLES } = require("../models/User");

// GET /api/admin/users  (?role=jobseeker|employer|admin)
const getUsers = async (req, res) => {
  const filter = {};
  if (req.query.role) {
    if (!ROLES.includes(req.query.role)) {
      return res.status(400).json({ success: false, message: `Role filter must be one of: ${ROLES.join(", ")}.` });
    }
    filter.role = req.query.role;
  }

  const users = await User.find(filter).sort({ createdAt: -1 });
  res.status(200).json({ success: true, message: `${users.length} user(s) found.`, count: users.length, data: users });
};

// GET /api/admin/users/:id
const getUserById = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found." });
  }
  res.status(200).json({ success: true, message: "User fetched.", data: user });
};

// Helper: admins may not act on themselves or on other admins
const checkTargetUser = (req, res, user) => {
  if (user._id.equals(req.user._id)) {
    res.status(400).json({ success: false, message: "You cannot perform this action on your own account." });
    return false;
  }
  if (user.role === "admin") {
    res.status(403).json({ success: false, message: "Admin accounts cannot be blocked or deleted through the API." });
    return false;
  }
  return true;
};

// PATCH /api/admin/users/:id/status  body: { "status": "blocked" | "active" }
const updateUserStatus = async (req, res) => {
  const { status } = req.body;
  if (!["active", "blocked"].includes(status)) {
    return res.status(400).json({ success: false, message: "Status must be 'active' or 'blocked'." });
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found." });
  }
  if (!checkTargetUser(req, res, user)) return;

  user.status = status;
  await user.save();

  res.status(200).json({ success: true, message: `User is now ${status}.`, data: user });
};

// DELETE /api/admin/users/:id  - also removes the user's related data
const deleteUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found." });
  }
  if (!checkTargetUser(req, res, user)) return;

  if (user.role === "employer") {
    // Remove the employer's jobs and every application to those jobs
    const jobIds = await Job.find({ employer: user._id }).distinct("_id");
    await Application.deleteMany({ job: { $in: jobIds } });
    await Job.deleteMany({ employer: user._id });
  } else {
    // Job seeker: remove their applications
    await Application.deleteMany({ applicant: user._id });
  }

  await user.deleteOne();
  res.status(200).json({ success: true, message: "User and related data deleted." });
};

// GET /api/admin/jobs  - all jobs, including closed/expired ones
const getAllJobs = async (req, res) => {
  const jobs = await Job.find().populate("employer", "name email companyName").sort({ createdAt: -1 });
  res.status(200).json({ success: true, message: `${jobs.length} job(s) found.`, count: jobs.length, data: jobs });
};

// DELETE /api/admin/jobs/:id  - also removes its applications
const deleteJob = async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) {
    return res.status(404).json({ success: false, message: "Job not found." });
  }

  await Application.deleteMany({ job: job._id });
  await job.deleteOne();

  res.status(200).json({ success: true, message: "Job and its applications deleted." });
};

// GET /api/admin/applications
const getAllApplications = async (req, res) => {
  const applications = await Application.find()
    .populate("job", "title companyName")
    .populate("applicant", "name email")
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, message: `${applications.length} application(s) found.`, count: applications.length, data: applications });
};

// GET /api/admin/stats  - simple counts for a dashboard
const getStats = async (req, res) => {
  const [jobseekers, employers, admins, blockedUsers, totalJobs, openJobs, applicationsByStatus] = await Promise.all([
    User.countDocuments({ role: "jobseeker" }),
    User.countDocuments({ role: "employer" }),
    User.countDocuments({ role: "admin" }),
    User.countDocuments({ status: "blocked" }),
    Job.countDocuments(),
    Job.countDocuments({ status: "open", applicationDeadline: { $gt: new Date() } }),
    Application.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
  ]);

  // Turn [{ _id: "applied", count: 3 }] into { applied: 3 }
  const applications = { total: 0 };
  for (const item of applicationsByStatus) {
    applications[item._id] = item.count;
    applications.total += item.count;
  }

  res.status(200).json({
    success: true,
    message: "Platform statistics.",
    data: {
      users: { jobseekers, employers, admins, blocked: blockedUsers, total: jobseekers + employers + admins },
      jobs: { total: totalJobs, open: openJobs },
      applications
    }
  });
};

module.exports = { getUsers, getUserById, updateUserStatus, deleteUser, getAllJobs, deleteJob, getAllApplications, getStats };
