// protect: allows the request only if the user is logged in.
// Reads the JWT from the HTTP-only cookie, verifies it, and loads the user from the database.
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
  const token = req.cookies?.token;

  if (!token) {
    return res.status(401).json({ success: false, message: "Not logged in. Please log in first." });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    const message =
      error.name === "TokenExpiredError" ? "Session expired. Please log in again." : "Invalid token. Please log in again.";
    return res.status(401).json({ success: false, message });
  }

  // Load the user fresh from the DB so deleted or blocked users lose access immediately
  const user = await User.findById(decoded.id);

  if (!user) {
    return res.status(401).json({ success: false, message: "User no longer exists. Please log in again." });
  }

  if (user.status === "blocked") {
    return res.status(403).json({ success: false, message: "Your account has been blocked by the admin." });
  }

  req.user = user; // available to every later middleware and controller
  next();
};

module.exports = protect;
