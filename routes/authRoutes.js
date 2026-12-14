// Auth routes -> /api/auth
const express = require("express");
const protect = require("../middleware/protect");
const { register, login, logout, getMe, updateProfile, changePassword } = require("../controllers/authController");

const router = express.Router();

router.post("/register", register); // public
router.post("/login", login); // public
router.post("/logout", logout); // public (just clears the cookie)

router.get("/me", protect, getMe); // any logged-in user
router.put("/profile", protect, updateProfile);
router.put("/password", protect, changePassword);

module.exports = router;
