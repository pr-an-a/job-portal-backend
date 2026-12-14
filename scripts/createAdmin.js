// Creates an admin account. This is the ONLY way to create an admin:
// public registration never allows role "admin".
//
// Usage (from the project folder):  npm run create-admin
// The script asks for name, email and password in the terminal, so the
// admin password is never written into any file.
require("dotenv").config({ quiet: true });

const readline = require("readline");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

// Ask a normal question
const ask = (question) => new Promise((resolve) => rl.question(question, (answer) => resolve(answer.trim())));

// Ask for a password without showing the typed characters on screen
const askHidden = (question) =>
  new Promise((resolve) => {
    const originalWrite = rl._writeToOutput;
    rl._writeToOutput = (text) => {
      // Show the question itself, hide everything typed after it
      if (text.includes(question)) originalWrite.call(rl, text);
    };
    rl.question(question, (answer) => {
      rl._writeToOutput = originalWrite;
      process.stdout.write("\n");
      resolve(answer);
    });
  });

const createAdmin = async () => {
  console.log("=== Create Admin Account ===");

  const name = await ask("Admin name: ");
  const email = (await ask("Admin email: ")).toLowerCase();
  const password = await askHidden("Admin password (min 8 characters, hidden): ");
  const confirm = await askHidden("Confirm password: ");

  // Basic validation
  if (name.length < 2) throw new Error("Name must be at least 2 characters.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please enter a valid email.");
  if (password.length < 8) throw new Error("Password must be at least 8 characters.");
  if (password !== confirm) throw new Error("Passwords do not match.");

  await connectDB();

  if (await User.exists({ email })) {
    throw new Error("A user with this email already exists. Use a different email.");
  }

  // The password is hashed by the pre-save hook in models/User.js
  await User.create({ name, email, password, role: "admin" });
  console.log(`Admin created successfully: ${email}`);
};

createAdmin()
  .catch((error) => {
    console.error(`Admin NOT created: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    rl.close();
    await mongoose.disconnect();
  });
