// Builds the Express app (middleware + routes). It does NOT connect to the DB or start listening,
// which lets the automated tests reuse the same app with a test database.
const express = require("express");
const cookieParser = require("cookie-parser");

const authRoutes = require("./routes/authRoutes");
const jobRoutes = require("./routes/jobRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const employerRoutes = require("./routes/employerRoutes");
const adminRoutes = require("./routes/adminRoutes");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

// Built-in middleware
app.use(express.json({ limit: "100kb" })); // parse JSON bodies (with a size limit)
app.use(cookieParser()); // read cookies into req.cookies

// Health check
app.get("/", (req, res) => {
  res.status(200).json({ success: true, message: "Job Portal API is running." });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/employer", employerRoutes);
app.use("/api/admin", adminRoutes);

// Unknown routes, then the central error handler (must be last)
app.use(notFound);
app.use(errorHandler);

module.exports = app;
