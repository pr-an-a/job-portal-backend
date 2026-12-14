// Automated end-to-end API tests.
// Usage: npm run test:api
//
// The tests use a temporary in-memory MongoDB (mongodb-memory-server), so they NEVER touch
// your Atlas data. The first run downloads a MongoDB binary (~100 MB) once.
// Optional: set TEST_MONGO_URI to use a separate, empty test database instead.
process.env.JWT_SECRET = process.env.JWT_SECRET || "test_secret_for_automated_tests_only";
process.env.NODE_ENV = "test";

const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const app = require("../app");
const User = require("../models/User");
const Job = require("../models/Job");
const Application = require("../models/Application");

let baseUrl;
let passed = 0;
let failed = 0;
const failures = [];

// ---------- tiny test helpers ----------

// A "session" remembers the auth cookie between requests, like Postman or a browser does
const newSession = () => ({ cookie: "" });

const request = async (method, path, { session, body, rawBody, headers = {} } = {}) => {
  const opts = { method, headers: { ...headers } };
  if (session && session.cookie) opts.headers.Cookie = session.cookie;
  if (rawBody !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = rawBody;
  } else if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }

  const res = await fetch(baseUrl + path, opts);
  const setCookie = res.headers.get("set-cookie") || "";

  // Save or clear the token cookie in the session
  if (session && setCookie.startsWith("token=")) {
    const value = setCookie.split(";")[0];
    session.cookie = value === "token=" ? "" : value;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data, setCookie };
};

const check = (name, condition, details = "") => {
  if (condition) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    failures.push(name);
    console.log(`  FAIL  ${name} ${details}`);
  }
};

const expectStatus = (name, res, expected) => {
  check(`${name} -> ${expected}`, res.status === expected, `(got ${res.status}: ${JSON.stringify(res.data)})`);
  return res;
};

// Recursively look for a "password" key anywhere in a response
const containsPassword = (value) => {
  if (Array.isArray(value)) return value.some(containsPassword);
  if (value && typeof value === "object") {
    return Object.keys(value).some((k) => k === "password" || containsPassword(value[k]));
  }
  return false;
};

const section = (title) => console.log(`\n--- ${title} ---`);

// ---------- test data ----------
const PASSWORD = "Password@123";
const futureDate = (days = 30) => new Date(Date.now() + days * 86400000).toISOString();
const validJob = () => ({
  title: "Backend Developer",
  companyName: "Test Corp",
  description: "Build REST APIs with Node.js, Express and MongoDB.",
  location: "Hyderabad",
  employmentType: "full-time",
  salaryRange: { min: 300000, max: 600000 },
  requiredSkills: ["Node.js", "MongoDB"],
  experienceRequired: "0-2 years",
  applicationDeadline: futureDate()
});

// ---------- the tests ----------
const runTests = async () => {
  const seeker = newSession();
  const seeker2 = newSession();
  const employer = newSession();
  const employer2 = newSession();
  const admin = newSession();
  const anonymous = newSession();
  let res;

  section("Health and unknown routes");
  expectStatus("GET / health check", await request("GET", "/"), 200);
  expectStatus("Unknown route", await request("GET", "/api/does-not-exist"), 404);

  section("Registration");
  res = expectStatus("Register job seeker", await request("POST", "/api/auth/register", { session: seeker, body: { name: "Seeker One", email: "seeker1@test.com", password: PASSWORD } }), 201);
  check("Default role is jobseeker", res.data?.data?.role === "jobseeker");
  check("Register response has no password", !containsPassword(res.data));
  check("Auth cookie is HttpOnly", /HttpOnly/i.test(res.setCookie));
  check("Auth cookie is SameSite=Strict", /SameSite=Strict/i.test(res.setCookie));
  const seekerId = res.data?.data?._id;

  expectStatus("Register second job seeker", await request("POST", "/api/auth/register", { session: seeker2, body: { name: "Seeker Two", email: "seeker2@test.com", password: PASSWORD, role: "jobseeker" } }), 201);
  res = expectStatus("Register employer", await request("POST", "/api/auth/register", { session: employer, body: { name: "Employer One", email: "employer1@test.com", password: PASSWORD, role: "employer", companyName: "Test Corp" } }), 201);
  const employerId = res.data?.data?._id;
  res = expectStatus("Register second employer", await request("POST", "/api/auth/register", { session: employer2, body: { name: "Employer Two", email: "employer2@test.com", password: PASSWORD, role: "employer" } }), 201);
  const employer2Id = res.data?.data?._id;

  expectStatus("Register as admin is rejected", await request("POST", "/api/auth/register", { body: { name: "Hacker", email: "hacker@test.com", password: PASSWORD, role: "admin" } }), 400);
  check("No admin was created by register", !(await User.exists({ email: "hacker@test.com" })));
  expectStatus("Duplicate email", await request("POST", "/api/auth/register", { body: { name: "Copy", email: "SEEKER1@test.com", password: PASSWORD } }), 409);
  expectStatus("Missing fields", await request("POST", "/api/auth/register", { body: { email: "x@test.com" } }), 400);
  expectStatus("Invalid email", await request("POST", "/api/auth/register", { body: { name: "Bad", email: "not-an-email", password: PASSWORD } }), 400);
  expectStatus("Short password", await request("POST", "/api/auth/register", { body: { name: "Bad", email: "short@test.com", password: "123" } }), 400);
  expectStatus("Malformed JSON body", await request("POST", "/api/auth/register", { rawBody: "{ bad json" }), 400);

  const stored = await User.findOne({ email: "seeker1@test.com" }).select("+password");
  check("Password stored as bcrypt hash", stored && stored.password.startsWith("$2") && stored.password !== PASSWORD);

  // Admin can only be created directly in the database (same as scripts/createAdmin.js)
  await User.create({ name: "Admin", email: "admin@test.com", password: PASSWORD, role: "admin" });
  const otherAdmin = await User.create({ name: "Admin Two", email: "admin2@test.com", password: PASSWORD, role: "admin" });

  section("Login, profile and logout");
  expectStatus("Login wrong password", await request("POST", "/api/auth/login", { body: { email: "seeker1@test.com", password: "WrongPass123" } }), 401);
  expectStatus("Login unknown email", await request("POST", "/api/auth/login", { body: { email: "nobody@test.com", password: PASSWORD } }), 401);
  expectStatus("Login missing fields", await request("POST", "/api/auth/login", { body: {} }), 400);
  res = expectStatus("Login admin", await request("POST", "/api/auth/login", { session: admin, body: { email: "admin@test.com", password: PASSWORD } }), 200);
  const adminId = res.data?.data?._id;

  expectStatus("GET /me without cookie", await request("GET", "/api/auth/me", { session: anonymous }), 401);
  expectStatus("GET /me with invalid token", await request("GET", "/api/auth/me", { headers: { Cookie: "token=not.a.real.token" } }), 401);
  const expired = jwt.sign({ id: seekerId }, process.env.JWT_SECRET, { expiresIn: -10 });
  expectStatus("GET /me with expired token", await request("GET", "/api/auth/me", { headers: { Cookie: `token=${expired}` } }), 401);
  const forged = jwt.sign({ id: seekerId }, "some-other-secret");
  expectStatus("GET /me with token signed by wrong secret", await request("GET", "/api/auth/me", { headers: { Cookie: `token=${forged}` } }), 401);
  res = expectStatus("GET /me logged in", await request("GET", "/api/auth/me", { session: seeker }), 200);
  check("GET /me has no password", !containsPassword(res.data));

  res = expectStatus("Update profile", await request("PUT", "/api/auth/profile", {
    session: seeker,
    body: {
      phone: "9876543210",
      skills: ["Node.js", "MongoDB"],
      education: [{ institution: "JNTU", degree: "B.Tech CSE", year: 2026 }],
      experience: [{ company: "WebWorks", position: "Intern", years: 1 }],
      role: "admin",
      status: "active"
    }
  }), 200);
  check("Profile update cannot change role", res.data?.data?.role === "jobseeker");
  check("Embedded education saved", res.data?.data?.education?.[0]?.degree === "B.Tech CSE");
  expectStatus("Update profile with invalid skills", await request("PUT", "/api/auth/profile", { session: seeker, body: { skills: "not-an-array" } }), 400);
  expectStatus("Update profile with only forbidden fields", await request("PUT", "/api/auth/profile", { session: seeker, body: { role: "admin" } }), 400);

  expectStatus("Change password wrong current", await request("PUT", "/api/auth/password", { session: seeker, body: { currentPassword: "WrongPass123", newPassword: "NewPassword@1" } }), 401);
  expectStatus("Change password too short", await request("PUT", "/api/auth/password", { session: seeker, body: { currentPassword: PASSWORD, newPassword: "short" } }), 400);
  expectStatus("Change password", await request("PUT", "/api/auth/password", { session: seeker, body: { currentPassword: PASSWORD, newPassword: "NewPassword@1" } }), 200);
  expectStatus("Login with old password fails", await request("POST", "/api/auth/login", { body: { email: "seeker1@test.com", password: PASSWORD } }), 401);

  res = expectStatus("Logout", await request("POST", "/api/auth/logout", { session: seeker }), 200);
  check("Logout clears the cookie", seeker.cookie === "" && /token=;/.test(res.setCookie));
  expectStatus("GET /me after logout", await request("GET", "/api/auth/me", { session: seeker }), 401);
  expectStatus("Login with new password", await request("POST", "/api/auth/login", { session: seeker, body: { email: "seeker1@test.com", password: "NewPassword@1" } }), 200);

  section("Jobs");
  expectStatus("Job seeker cannot create job", await request("POST", "/api/jobs", { session: seeker, body: validJob() }), 403);
  expectStatus("Anonymous cannot create job", await request("POST", "/api/jobs", { session: anonymous, body: validJob() }), 401);
  expectStatus("Create job with missing fields", await request("POST", "/api/jobs", { session: employer, body: { title: "X" } }), 400);
  expectStatus("Create job with past deadline", await request("POST", "/api/jobs", { session: employer, body: { ...validJob(), applicationDeadline: "2020-01-01" } }), 400);
  expectStatus("Create job with max < min salary", await request("POST", "/api/jobs", { session: employer, body: { ...validJob(), salaryRange: { min: 500, max: 100 } } }), 400);
  expectStatus("Create job with bad employment type", await request("POST", "/api/jobs", { session: employer, body: { ...validJob(), employmentType: "freelance" } }), 400);

  res = expectStatus("Employer creates job", await request("POST", "/api/jobs", { session: employer, body: { ...validJob(), employer: employer2Id } }), 201);
  const jobId = res.data?.data?._id;
  check("Job owner comes from login, not request body", res.data?.data?.employer === employerId);

  res = expectStatus("Employer creates second job", await request("POST", "/api/jobs", { session: employer, body: { ...validJob(), title: "Frontend Developer", requiredSkills: ["React"], location: "Pune", employmentType: "internship" } }), 201);
  const job2Id = res.data?.data?._id;
  res = expectStatus("Second employer creates job", await request("POST", "/api/jobs", { session: employer2, body: { ...validJob(), title: "Java Developer" } }), 201);
  const otherEmployerJobId = res.data?.data?._id;

  // A closed job and an expired job created directly in the DB
  const closedJob = await Job.create({ ...validJob(), title: "Closed Job", status: "closed", employer: employerId });
  const expiredJob = await Job.create({ ...validJob(), title: "Expired Job", applicationDeadline: new Date(Date.now() - 86400000), employer: employerId });

  res = expectStatus("Public list of jobs", await request("GET", "/api/jobs"), 200);
  const titles = (res.data?.data || []).map((j) => j.title);
  check("List hides closed and expired jobs", !titles.includes("Closed Job") && !titles.includes("Expired Job") && titles.length === 3);
  res = await request("GET", "/api/jobs?keyword=react");
  check("Keyword filter works", res.status === 200 && res.data?.count === 1 && res.data.data[0].title === "Frontend Developer");
  res = await request("GET", "/api/jobs?location=pune&type=internship");
  check("Location + type filter works", res.status === 200 && res.data?.count === 1);
  res = await request("GET", "/api/jobs?keyword=" + encodeURIComponent(".*("));
  check("Special characters in keyword don't crash", res.status === 200);

  expectStatus("Get job by id", await request("GET", `/api/jobs/${jobId}`), 200);
  expectStatus("Get job with invalid id", await request("GET", "/api/jobs/12345"), 400);
  expectStatus("Get job that doesn't exist", await request("GET", `/api/jobs/${new mongoose.Types.ObjectId()}`), 404);

  res = expectStatus("Owner updates job", await request("PUT", `/api/jobs/${jobId}`, { session: employer, body: { title: "Senior Backend Developer" } }), 200);
  check("Job title updated", res.data?.data?.title === "Senior Backend Developer");
  expectStatus("Other employer cannot update job", await request("PUT", `/api/jobs/${jobId}`, { session: employer2, body: { title: "Hacked" } }), 403);
  expectStatus("Job seeker cannot update job", await request("PUT", `/api/jobs/${jobId}`, { session: seeker, body: { title: "Hacked" } }), 403);
  expectStatus("Update job with invalid data", await request("PUT", `/api/jobs/${jobId}`, { session: employer, body: { title: "X" } }), 400);
  expectStatus("Update job with nothing to change", await request("PUT", `/api/jobs/${jobId}`, { session: employer, body: { employer: employer2Id } }), 400);
  expectStatus("Other employer cannot delete job", await request("DELETE", `/api/jobs/${jobId}`, { session: employer2 }), 403);

  section("Applications");
  expectStatus("Employer cannot apply", await request("POST", `/api/jobs/${jobId}/apply`, { session: employer, body: {} }), 403);
  expectStatus("Apply with invalid resume link", await request("POST", `/api/jobs/${jobId}/apply`, { session: seeker, body: { resumeLink: "not a url" } }), 400);
  res = expectStatus("Job seeker applies", await request("POST", `/api/jobs/${jobId}/apply`, { session: seeker, body: { coverLetter: "I am a good fit.", resumeLink: "https://example.com/cv.pdf" } }), 201);
  const applicationId = res.data?.data?._id;
  check("New application status is 'applied'", res.data?.data?.status === "applied");
  expectStatus("Duplicate application", await request("POST", `/api/jobs/${jobId}/apply`, { session: seeker, body: {} }), 409);
  expectStatus("Apply to closed job", await request("POST", `/api/jobs/${closedJob._id}/apply`, { session: seeker, body: {} }), 400);
  expectStatus("Apply to expired job", await request("POST", `/api/jobs/${expiredJob._id}/apply`, { session: seeker, body: {} }), 400);
  expectStatus("Apply to missing job", await request("POST", `/api/jobs/${new mongoose.Types.ObjectId()}/apply`, { session: seeker, body: {} }), 404);
  expectStatus("Apply with invalid job id", await request("POST", "/api/jobs/abc/apply", { session: seeker, body: {} }), 400);

  res = expectStatus("Second seeker applies", await request("POST", `/api/jobs/${jobId}/apply`, { session: seeker2, body: {} }), 201);
  const application2Id = res.data?.data?._id;
  res = expectStatus("Seeker applies to second job", await request("POST", `/api/jobs/${job2Id}/apply`, { session: seeker, body: {} }), 201);
  const withdrawId = res.data?.data?._id;

  res = expectStatus("My applications", await request("GET", "/api/applications/my", { session: seeker }), 200);
  check("My applications shows only mine (2)", res.data?.count === 2);
  check("My applications includes job details", typeof res.data?.data?.[0]?.job?.title === "string");
  expectStatus("Employer cannot use /applications/my", await request("GET", "/api/applications/my", { session: employer }), 403);

  expectStatus("Applicant views own application", await request("GET", `/api/applications/${applicationId}`, { session: seeker }), 200);
  expectStatus("Job owner views application", await request("GET", `/api/applications/${applicationId}`, { session: employer }), 200);
  expectStatus("Admin views application", await request("GET", `/api/applications/${applicationId}`, { session: admin }), 200);
  expectStatus("Other seeker cannot view application", await request("GET", `/api/applications/${applicationId}`, { session: seeker2 }), 403);
  expectStatus("Other employer cannot view application", await request("GET", `/api/applications/${applicationId}`, { session: employer2 }), 403);

  section("Employer features");
  res = expectStatus("Employer's own jobs", await request("GET", "/api/employer/jobs", { session: employer }), 200);
  const ownJob = (res.data?.data || []).find((j) => j._id === jobId);
  check("Own jobs include applicant count", ownJob && ownJob.applicantCount === 2);
  check("Own jobs list only this employer's jobs", (res.data?.data || []).every((j) => j.employer === employerId));
  expectStatus("Job seeker cannot use employer routes", await request("GET", "/api/employer/jobs", { session: seeker }), 403);

  res = expectStatus("Employer views applicants", await request("GET", `/api/employer/jobs/${jobId}/applications`, { session: employer }), 200);
  check("Applicants are populated without passwords", res.data?.data?.[0]?.applicant?.email && !containsPassword(res.data));
  expectStatus("Other employer cannot view applicants", await request("GET", `/api/employer/jobs/${jobId}/applications`, { session: employer2 }), 403);

  res = expectStatus("Employer shortlists application", await request("PATCH", `/api/employer/applications/${applicationId}/status`, { session: employer, body: { status: "shortlisted" } }), 200);
  check("Status history is tracked", res.data?.data?.statusHistory?.length === 2 && res.data.data.statusHistory[1].status === "shortlisted");
  expectStatus("Invalid status value", await request("PATCH", `/api/employer/applications/${applicationId}/status`, { session: employer, body: { status: "maybe" } }), 400);
  expectStatus("Same status again", await request("PATCH", `/api/employer/applications/${applicationId}/status`, { session: employer, body: { status: "shortlisted" } }), 400);
  expectStatus("Other employer cannot change status", await request("PATCH", `/api/employer/applications/${applicationId}/status`, { session: employer2, body: { status: "hired" } }), 403);
  expectStatus("Job seeker cannot change status", await request("PATCH", `/api/employer/applications/${applicationId}/status`, { session: seeker, body: { status: "hired" } }), 403);

  expectStatus("Cannot withdraw shortlisted application", await request("DELETE", `/api/applications/${applicationId}`, { session: seeker }), 400);
  expectStatus("Other seeker cannot withdraw", await request("DELETE", `/api/applications/${withdrawId}`, { session: seeker2 }), 403);
  expectStatus("Seeker withdraws application", await request("DELETE", `/api/applications/${withdrawId}`, { session: seeker }), 200);
  expectStatus("Withdrawn application is gone", await request("GET", `/api/applications/${withdrawId}`, { session: seeker }), 404);

  section("Admin");
  expectStatus("Employer cannot access admin", await request("GET", "/api/admin/users", { session: employer }), 403);
  expectStatus("Anonymous cannot access admin", await request("GET", "/api/admin/users", { session: anonymous }), 401);
  res = expectStatus("Admin lists users", await request("GET", "/api/admin/users", { session: admin }), 200);
  check("User list has no passwords", !containsPassword(res.data));
  res = expectStatus("Admin filters users by role", await request("GET", "/api/admin/users?role=employer", { session: admin }), 200);
  check("Role filter returns only employers", res.data?.count === 2 && res.data.data.every((u) => u.role === "employer"));
  expectStatus("Admin invalid role filter", await request("GET", "/api/admin/users?role=superuser", { session: admin }), 400);
  expectStatus("Admin gets user by id", await request("GET", `/api/admin/users/${seekerId}`, { session: admin }), 200);
  expectStatus("Admin gets missing user", await request("GET", `/api/admin/users/${new mongoose.Types.ObjectId()}`, { session: admin }), 404);

  expectStatus("Admin cannot block self", await request("PATCH", `/api/admin/users/${adminId}/status`, { session: admin, body: { status: "blocked" } }), 400);
  expectStatus("Admin cannot block another admin", await request("PATCH", `/api/admin/users/${otherAdmin._id}/status`, { session: admin, body: { status: "blocked" } }), 403);
  expectStatus("Admin invalid user status", await request("PATCH", `/api/admin/users/${seekerId}/status`, { session: admin, body: { status: "frozen" } }), 400);
  expectStatus("Admin blocks seeker 2", await request("PATCH", `/api/admin/users/${(await User.findOne({ email: "seeker2@test.com" }))._id}/status`, { session: admin, body: { status: "blocked" } }), 200);
  expectStatus("Blocked user's existing session is rejected", await request("GET", "/api/auth/me", { session: seeker2 }), 403);
  expectStatus("Blocked user cannot log in", await request("POST", "/api/auth/login", { body: { email: "seeker2@test.com", password: PASSWORD } }), 403);

  res = expectStatus("Admin lists all jobs", await request("GET", "/api/admin/jobs", { session: admin }), 200);
  check("Admin sees closed and expired jobs too", res.data?.count === 5);
  expectStatus("Admin lists applications", await request("GET", "/api/admin/applications", { session: admin }), 200);
  res = expectStatus("Admin stats", await request("GET", "/api/admin/stats", { session: admin }), 200);
  check("Stats count users correctly", res.data?.data?.users?.employers === 2 && res.data.data.users.admins === 2);

  expectStatus("Admin deletes job", await request("DELETE", `/api/admin/jobs/${otherEmployerJobId}`, { session: admin }), 200);
  expectStatus("Admin deletes missing job", await request("DELETE", `/api/admin/jobs/${otherEmployerJobId}`, { session: admin }), 404);

  expectStatus("Admin cannot delete self", await request("DELETE", `/api/admin/users/${adminId}`, { session: admin }), 400);
  expectStatus("Admin cannot delete another admin", await request("DELETE", `/api/admin/users/${otherAdmin._id}`, { session: admin }), 403);
  expectStatus("Admin deletes employer", await request("DELETE", `/api/admin/users/${employerId}`, { session: admin }), 200);
  check("Employer's jobs were deleted", (await Job.countDocuments({ employer: employerId })) === 0);
  check("Applications to those jobs were deleted", (await Application.countDocuments({ _id: { $in: [applicationId, application2Id] } })) === 0);
  expectStatus("Deleted employer's session is rejected", await request("GET", "/api/auth/me", { session: employer }), 401);

  section("Employer deletes own job");
  res = expectStatus("Employer 2 creates job", await request("POST", "/api/jobs", { session: employer2, body: validJob() }), 201);
  const tempJobId = res.data?.data?._id;
  await request("POST", `/api/jobs/${tempJobId}/apply`, { session: seeker, body: {} });
  expectStatus("Owner deletes own job", await request("DELETE", `/api/jobs/${tempJobId}`, { session: employer2 }), 200);
  check("Its applications were deleted", (await Application.countDocuments({ job: tempJobId })) === 0);
  expectStatus("Deleted job is gone", await request("GET", `/api/jobs/${tempJobId}`), 404);
};

// ---------- setup / teardown ----------
const main = async () => {
  let memoryServer = null;
  let server = null;
  let uri = process.env.TEST_MONGO_URI;

  try {
    if (!uri) {
      const { MongoMemoryServer } = require("mongodb-memory-server");
      console.log("Starting in-memory MongoDB (the first run downloads it, please wait)...");
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri("job_portal_test");
    }

    await mongoose.connect(uri);
    await mongoose.connection.db.dropDatabase(); // start from an empty test database
    await Application.syncIndexes(); // make sure the unique index exists before testing

    server = app.listen(0); // port 0 = any free port
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://localhost:${server.address().port}`;
    console.log(`Test server on ${baseUrl}`);

    await runTests();
  } catch (error) {
    failed++;
    failures.push(`Test run crashed: ${error.message}`);
    console.error(error);
  } finally {
    if (server) server.close();
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db.dropDatabase();
      await mongoose.disconnect();
    }
    if (memoryServer) await memoryServer.stop();
  }

  console.log("\n==============================");
  console.log(`Total: ${passed + failed}   Passed: ${passed}   Failed: ${failed}`);
  if (failures.length) console.log("Failed checks:\n - " + failures.join("\n - "));
  console.log("==============================");
  process.exitCode = failed ? 1 : 0;
};

main();
