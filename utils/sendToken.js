// Creates a JWT for the user and stores it in an HTTP-only cookie.
// HTTP-only means browser JavaScript cannot read the cookie, which protects it from XSS attacks.
const jwt = require("jsonwebtoken");

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Shared cookie settings, used both when setting and when clearing the cookie
const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "strict", // cookie is not sent with requests from other websites (CSRF protection)
  secure: process.env.NODE_ENV === "production" // HTTPS-only in production
});

const sendToken = (res, user, statusCode, message) => {
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d"
  });

  res
    .status(statusCode)
    .cookie("token", token, { ...cookieOptions(), maxAge: ONE_DAY_MS })
    .json({ success: true, message, data: user }); // password is removed by the User toJSON transform
};

module.exports = { sendToken, cookieOptions };
