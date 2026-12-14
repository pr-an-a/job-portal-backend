// Application routes -> /api/applications
const express = require("express");
const protect = require("../middleware/protect");
const authorize = require("../middleware/authorize");
const validateObjectId = require("../middleware/validateObjectId");
const { getMyApplications, getApplicationById, withdrawApplication } = require("../controllers/applicationController");

const router = express.Router();

router.use(protect); // every route below needs a logged-in user

router.get("/my", authorize("jobseeker"), getMyApplications);
router.get("/:id", validateObjectId, getApplicationById); // access checked in the controller
router.delete("/:id", authorize("jobseeker"), validateObjectId, withdrawApplication);

module.exports = router;
