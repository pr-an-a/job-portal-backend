// Auth controller: register, login, logout, view/update profile, change password
const User = require("../models/User");
const { sendToken, cookieOptions } = require("../utils/sendToken");
const {
  pickFields,
  validateRegister,
  validateLogin,
  validateProfileUpdate,
  validatePasswordChange
} = require("../utils/validators");

// POST /api/auth/register  (public)
const register = async (req, res) => {
  const errors = validateRegister(req.body);
  if (errors.length) {
    return res.status(400).json({ success: false, message: "Invalid input.", errors });
  }

  const { name, email, password, role, companyName } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    return res.status(409).json({ success: false, message: "An account with this email already exists." });
  }

  // role can only be jobseeker or employer here (validated above). Admins come from scripts/createAdmin.js
  const user = await User.create({
    name,
    email,
    password, // hashed automatically by the pre-save hook in models/User.js
    role: role || "jobseeker",
    companyName: role === "employer" ? companyName : undefined
  });

  sendToken(res, user, 201, "Registration successful.");
};

// POST /api/auth/login  (public)
const login = async (req, res) => {
  const errors = validateLogin(req.body);
  if (errors.length) {
    return res.status(400).json({ success: false, message: "Invalid input.", errors });
  }

  const { email, password } = req.body;

  // password has select:false, so we must ask for it explicitly here
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+password");

  // Same message for "no such email" and "wrong password" so attackers can't guess which emails exist
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ success: false, message: "Invalid email or password." });
  }

  if (user.status === "blocked") {
    return res.status(403).json({ success: false, message: "Your account has been blocked by the admin." });
  }

  sendToken(res, user, 200, "Login successful.");
};

// POST /api/auth/logout  (public; simply clears the cookie)
const logout = (req, res) => {
  res.clearCookie("token", cookieOptions());
  res.status(200).json({ success: true, message: "Logged out successfully." });
};

// GET /api/auth/me  (logged in)
const getMe = (req, res) => {
  res.status(200).json({ success: true, message: "Profile fetched.", data: req.user });
};

// PUT /api/auth/profile  (logged in)
const updateProfile = async (req, res) => {
  const errors = validateProfileUpdate(req.body);
  if (errors.length) {
    return res.status(400).json({ success: false, message: "Invalid input.", errors });
  }

  // Only these fields may be changed. role, status, email and password are ignored on purpose.
  const allowed = ["name", "phone", "skills", "education", "experience"];
  if (req.user.role === "employer") allowed.push("companyName");
  const updates = pickFields(req.body, allowed);

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ success: false, message: `Nothing to update. Allowed fields: ${allowed.join(", ")}.` });
  }

  Object.assign(req.user, updates);
  await req.user.save(); // runs schema validation

  res.status(200).json({ success: true, message: "Profile updated.", data: req.user });
};

// PUT /api/auth/password  (logged in)
const changePassword = async (req, res) => {
  const errors = validatePasswordChange(req.body);
  if (errors.length) {
    return res.status(400).json({ success: false, message: "Invalid input.", errors });
  }

  const user = await User.findById(req.user._id).select("+password");
  if (!(await user.comparePassword(req.body.currentPassword))) {
    return res.status(401).json({ success: false, message: "Current password is incorrect." });
  }

  user.password = req.body.newPassword; // re-hashed by the pre-save hook
  await user.save();

  res.status(200).json({ success: true, message: "Password changed successfully." });
};

module.exports = { register, login, logout, getMe, updateProfile, changePassword };
