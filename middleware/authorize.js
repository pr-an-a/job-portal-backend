// authorize: allows the request only if the logged-in user has one of the given roles.
// Usage: router.post("/", protect, authorize("employer"), createJob)
// Must always run AFTER protect (protect sets req.user).
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. This action is only for: ${allowedRoles.join(", ")}.`
      });
    }
    next();
  };
};

module.exports = authorize;
