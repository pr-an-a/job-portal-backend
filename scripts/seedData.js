// Inserts sample data for testing in Postman.
// Usage: npm run seed
//
// Safety rules:
// - refuses to run when NODE_ENV=production
// - only deletes its OWN sample data (users with emails ending in @example.com,
//   plus their jobs and applications); your other data is never touched
require("dotenv").config({ quiet: true });

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Job = require("../models/Job");
const Application = require("../models/Application");

// Every sample account uses this password (test data only!)
const SAMPLE_PASSWORD = "Password@123";

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const seed = async () => {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Seeding is disabled when NODE_ENV=production.");
  }

  await connectDB();

  // 1. Remove old sample data
  const oldUsers = await User.find({ email: /@example\.com$/ }).distinct("_id");
  const oldJobs = await Job.find({ employer: { $in: oldUsers } }).distinct("_id");
  await Application.deleteMany({ $or: [{ applicant: { $in: oldUsers } }, { job: { $in: oldJobs } }] });
  await Job.deleteMany({ _id: { $in: oldJobs } });
  await User.deleteMany({ _id: { $in: oldUsers } });

  // 2. Users (User.create runs the pre-save hook, so passwords get hashed)
  const [techCorp, buildIt] = await User.create([
    { name: "Ravi Kumar", email: "ravi.employer@example.com", password: SAMPLE_PASSWORD, role: "employer", companyName: "TechCorp Solutions" },
    { name: "Priya Sharma", email: "priya.employer@example.com", password: SAMPLE_PASSWORD, role: "employer", companyName: "BuildIt Labs" }
  ]);

  const [anil, sneha, kiran] = await User.create([
    {
      name: "Anil Reddy",
      email: "anil.seeker@example.com",
      password: SAMPLE_PASSWORD,
      role: "jobseeker",
      phone: "9876543210",
      skills: ["Node.js", "Express", "MongoDB"],
      education: [{ institution: "JNTU Hyderabad", degree: "B.Tech CSE", year: 2025 }],
      experience: [{ company: "WebWorks", position: "Intern", years: 1 }]
    },
    {
      name: "Sneha Patel",
      email: "sneha.seeker@example.com",
      password: SAMPLE_PASSWORD,
      role: "jobseeker",
      skills: ["React", "JavaScript", "CSS"],
      education: [{ institution: "Osmania University", degree: "B.Sc Computers", year: 2024 }]
    },
    {
      name: "Kiran Rao",
      email: "kiran.seeker@example.com",
      password: SAMPLE_PASSWORD,
      role: "jobseeker",
      skills: ["Java", "Spring Boot", "SQL"]
    }
  ]);

  // 3. Jobs (one closed, one with a past deadline, to test filtering).
  // insertMany is used so the past-deadline job can be stored (the API itself only accepts future deadlines).
  const [backendJob, frontendJob, internJob] = await Job.insertMany([
    {
      title: "Backend Developer (Node.js)",
      companyName: "TechCorp Solutions",
      description: "Build and maintain REST APIs using Node.js, Express and MongoDB for our hiring platform.",
      location: "Hyderabad",
      employmentType: "full-time",
      salaryRange: { min: 400000, max: 700000 },
      requiredSkills: ["Node.js", "Express", "MongoDB"],
      experienceRequired: "0-2 years",
      applicationDeadline: daysFromNow(30),
      employer: techCorp._id
    },
    {
      title: "Frontend Developer (React)",
      companyName: "TechCorp Solutions",
      description: "Create responsive user interfaces with React and work closely with the backend team.",
      location: "Bengaluru",
      employmentType: "full-time",
      salaryRange: { min: 350000, max: 600000 },
      requiredSkills: ["React", "JavaScript", "CSS"],
      experienceRequired: "1-3 years",
      applicationDeadline: daysFromNow(20),
      employer: techCorp._id
    },
    {
      title: "Software Engineering Intern",
      companyName: "BuildIt Labs",
      description: "Six-month internship working on Java microservices, testing and documentation.",
      location: "Remote",
      employmentType: "internship",
      salaryRange: { min: 15000, max: 25000 },
      requiredSkills: ["Java", "Git"],
      experienceRequired: "Fresher",
      applicationDeadline: daysFromNow(15),
      employer: buildIt._id
    },
    {
      title: "QA Engineer (Closed)",
      companyName: "BuildIt Labs",
      description: "Manual and automated testing of web applications. This position is no longer accepting applications.",
      location: "Chennai",
      employmentType: "contract",
      salaryRange: { min: 300000, max: 450000 },
      requiredSkills: ["Selenium", "Testing"],
      experienceRequired: "1-2 years",
      applicationDeadline: daysFromNow(10),
      status: "closed",
      employer: buildIt._id
    },
    {
      title: "Data Analyst (Expired)",
      companyName: "BuildIt Labs",
      description: "Analyse business data using SQL and Excel. The application deadline for this role has passed.",
      location: "Pune",
      employmentType: "part-time",
      salaryRange: { min: 200000, max: 300000 },
      requiredSkills: ["SQL", "Excel"],
      experienceRequired: "0-1 years",
      applicationDeadline: daysFromNow(-5),
      employer: buildIt._id
    }
  ]);

  // 4. Applications with different statuses
  await Application.create([
    { job: backendJob._id, applicant: anil._id, coverLetter: "I have built REST APIs with Express during my internship." },
    {
      job: frontendJob._id,
      applicant: sneha._id,
      coverLetter: "React is my main skill.",
      status: "shortlisted",
      statusHistory: [{ status: "applied" }, { status: "reviewed" }, { status: "shortlisted" }]
    },
    {
      job: internJob._id,
      applicant: kiran._id,
      coverLetter: "Keen to learn microservices.",
      status: "rejected",
      statusHistory: [{ status: "applied" }, { status: "rejected" }]
    },
    { job: internJob._id, applicant: anil._id, coverLetter: "Interested in Java as well." }
  ]);

  console.log("Sample data inserted:");
  console.log("  Employers : ravi.employer@example.com, priya.employer@example.com");
  console.log("  Seekers   : anil.seeker@example.com, sneha.seeker@example.com, kiran.seeker@example.com");
  console.log(`  Password for all sample accounts: ${SAMPLE_PASSWORD}`);
  console.log("  Jobs: 5 (3 open, 1 closed, 1 expired)   Applications: 4");
  console.log("  Admin is NOT seeded - create one with: npm run create-admin");
};

seed()
  .catch((error) => {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
