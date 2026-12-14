// Simple hand-written input validation.
// Each validate function returns an array of error messages. An empty array means the input is valid.
// Mongoose schema rules are a second layer of protection behind these checks.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_REGEX = /^https?:\/\/\S+$/i;
const PUBLIC_ROLES = ["jobseeker", "employer"]; // "admin" can never be chosen at registration
const EMPLOYMENT_TYPES = ["full-time", "part-time", "contract", "internship"];
const JOB_STATUSES = ["open", "closed"];

// ---------- small helpers ----------
const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;
const isStringArray = (value) => Array.isArray(value) && value.every((item) => isNonEmptyString(item));
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const isValidDate = (value) => value !== undefined && value !== null && !Number.isNaN(new Date(value).getTime());

// Returns a copy of `body` containing only the allowed keys.
// This stops users from sending fields like "role" or "employer" that they must not change.
const pickFields = (body, allowedFields) => {
  const result = {};
  for (const field of allowedFields) {
    if (body[field] !== undefined) result[field] = body[field];
  }
  return result;
};

// ---------- auth ----------
const validateRegister = (body) => {
  const errors = [];
  const { name, email, password, role } = body;

  if (!isNonEmptyString(name) || name.trim().length < 2 || name.trim().length > 50) {
    errors.push("Name is required and must be 2-50 characters.");
  }
  if (!isNonEmptyString(email) || !EMAIL_REGEX.test(email.trim())) {
    errors.push("A valid email is required.");
  }
  if (typeof password !== "string" || password.length < 8) {
    errors.push("Password is required and must be at least 8 characters.");
  }
  if (role !== undefined && !PUBLIC_ROLES.includes(role)) {
    errors.push("Role must be either 'jobseeker' or 'employer'.");
  }
  return errors;
};

const validateLogin = (body) => {
  const errors = [];
  if (!isNonEmptyString(body.email)) errors.push("Email is required.");
  if (!isNonEmptyString(body.password)) errors.push("Password is required.");
  return errors;
};

const validateProfileUpdate = (body) => {
  const errors = [];
  const { name, phone, skills, education, experience, companyName } = body;

  if (name !== undefined && (!isNonEmptyString(name) || name.trim().length < 2 || name.trim().length > 50)) {
    errors.push("Name must be 2-50 characters.");
  }
  if (phone !== undefined && (typeof phone !== "string" || !/^[0-9+\-\s]{7,15}$/.test(phone))) {
    errors.push("Phone must be 7-15 digits (may include +, - or spaces).");
  }
  if (skills !== undefined && !isStringArray(skills)) {
    errors.push("Skills must be an array of text values.");
  }
  if (education !== undefined) {
    const ok = Array.isArray(education) && education.every((e) => e && isNonEmptyString(e.institution) && isNonEmptyString(e.degree));
    if (!ok) errors.push("Education must be an array of { institution, degree, year }.");
  }
  if (experience !== undefined) {
    const ok = Array.isArray(experience) && experience.every((e) => e && isNonEmptyString(e.company) && isNonEmptyString(e.position));
    if (!ok) errors.push("Experience must be an array of { company, position, years }.");
  }
  if (companyName !== undefined && !isNonEmptyString(companyName)) {
    errors.push("Company name cannot be empty.");
  }
  return errors;
};

const validatePasswordChange = (body) => {
  const errors = [];
  if (!isNonEmptyString(body.currentPassword)) errors.push("Current password is required.");
  if (typeof body.newPassword !== "string" || body.newPassword.length < 8) {
    errors.push("New password must be at least 8 characters.");
  }
  if (body.currentPassword && body.currentPassword === body.newPassword) {
    errors.push("New password must be different from the current password.");
  }
  return errors;
};

// ---------- jobs ----------
// isUpdate = true -> fields are optional, but any field that IS sent must be valid
const validateJob = (body, isUpdate = false) => {
  const errors = [];
  const has = (field) => body[field] !== undefined;
  const required = (field) => !isUpdate || has(field);

  if (required("title") && (!isNonEmptyString(body.title) || body.title.trim().length < 3 || body.title.trim().length > 100)) {
    errors.push("Title is required and must be 3-100 characters.");
  }
  if (required("companyName") && !isNonEmptyString(body.companyName)) {
    errors.push("Company name is required.");
  }
  if (required("description") && (!isNonEmptyString(body.description) || body.description.trim().length < 20)) {
    errors.push("Description is required and must be at least 20 characters.");
  }
  if (required("location") && !isNonEmptyString(body.location)) {
    errors.push("Location is required.");
  }
  if (required("employmentType") && !EMPLOYMENT_TYPES.includes(body.employmentType)) {
    errors.push(`Employment type must be one of: ${EMPLOYMENT_TYPES.join(", ")}.`);
  }
  if (required("salaryRange")) {
    const s = body.salaryRange;
    if (!s || !isNumber(s.min) || !isNumber(s.max) || s.min < 0 || s.max < 0) {
      errors.push("Salary range must be { min, max } with non-negative numbers.");
    } else if (s.max < s.min) {
      errors.push("Maximum salary must be greater than or equal to minimum salary.");
    }
  }
  if (has("requiredSkills") && !isStringArray(body.requiredSkills)) {
    errors.push("Required skills must be an array of text values.");
  }
  if (has("experienceRequired") && !isNonEmptyString(body.experienceRequired)) {
    errors.push("Experience required must be text, e.g. '0-2 years'.");
  }
  if (required("applicationDeadline")) {
    if (!isValidDate(body.applicationDeadline)) {
      errors.push("Application deadline must be a valid date (e.g. 2027-03-31).");
    } else if (new Date(body.applicationDeadline) <= new Date()) {
      errors.push("Application deadline must be in the future.");
    }
  }
  if (has("status") && !JOB_STATUSES.includes(body.status)) {
    errors.push("Status must be 'open' or 'closed'.");
  }
  return errors;
};

// ---------- applications ----------
const validateApplication = (body) => {
  const errors = [];
  if (body.coverLetter !== undefined && (typeof body.coverLetter !== "string" || body.coverLetter.length > 2000)) {
    errors.push("Cover letter must be text of at most 2000 characters.");
  }
  if (body.resumeLink !== undefined && body.resumeLink !== "" && !(typeof body.resumeLink === "string" && URL_REGEX.test(body.resumeLink))) {
    errors.push("Resume link must be a valid http(s) URL.");
  }
  return errors;
};

module.exports = {
  pickFields,
  validateRegister,
  validateLogin,
  validateProfileUpdate,
  validatePasswordChange,
  validateJob,
  validateApplication
};
