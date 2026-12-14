// Admin routes -> /api/admin
const express = require("express");
const protect = require("../middleware/protect");
const authorize = require("../middleware/authorize");
const validateObjectId = require("../middleware/validateObjectId");
const {
  getUsers,
  getUserById,
  updateUserStatus,
  deleteUser,
  getAllJobs,
  deleteJob,
  getAllApplications,
  getStats
} = require("../controllers/adminController");

const router = express.Router();

router.use(protect, authorize("admin")); // every route below is admin-only

router.get("/stats", getStats);

router.get("/users", getUsers);
router.get("/users/:id", validateObjectId, getUserById);
router.patch("/users/:id/status", validateObjectId, updateUserStatus);
router.delete("/users/:id", validateObjectId, deleteUser);

router.get("/jobs", getAllJobs);
router.delete("/jobs/:id", validateObjectId, deleteJob);

router.get("/applications", getAllApplications);

module.exports = router;
