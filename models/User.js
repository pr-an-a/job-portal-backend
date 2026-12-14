// User model: one collection for all three roles (jobseeker, employer, admin)
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const ROLES = ["jobseeker", "employer", "admin"];
const SALT_ROUNDS = 10;

// Embedded sub-documents (stored inside the user document, no separate collection)
const educationSchema = new mongoose.Schema(
  {
    institution: { type: String, required: true, trim: true, maxlength: 150 },
    degree: { type: String, required: true, trim: true, maxlength: 100 },
    year: { type: Number, min: 1950, max: 2100 }
  },
  { _id: false }
);

const experienceSchema = new mongoose.Schema(
  {
    company: { type: String, required: true, trim: true, maxlength: 150 },
    position: { type: String, required: true, trim: true, maxlength: 100 },
    years: { type: Number, min: 0, max: 60, default: 0 }
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Name is required"], trim: true, minlength: 2, maxlength: 50 },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please provide a valid email"]
    },
    // select: false -> the password hash is never returned by normal queries
    password: { type: String, required: [true, "Password is required"], minlength: 8, select: false },
    role: { type: String, enum: ROLES, default: "jobseeker" },
    status: { type: String, enum: ["active", "blocked"], default: "active" },

    // Profile fields
    phone: { type: String, trim: true, maxlength: 15 },
    skills: { type: [String], default: [] },
    education: { type: [educationSchema], default: [] },
    experience: { type: [experienceSchema], default: [] },
    companyName: { type: String, trim: true, maxlength: 150 } // used by employers
  },
  { timestamps: true }
);

// Hash the password automatically whenever it is created or changed
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

// Compare a plain password with the stored hash (used at login)
userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

// Remove sensitive/internal fields whenever a user is converted to JSON
userSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model("User", userSchema);
module.exports.ROLES = ROLES;
