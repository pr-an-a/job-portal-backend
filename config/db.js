// Connects to MongoDB (Atlas or local) using the MONGO_URI from .env
const mongoose = require("mongoose");

const connectDB = async (uri = process.env.MONGO_URI) => {
  if (!uri) {
    throw new Error("MONGO_URI is missing. Copy .env.example to .env and fill it in.");
  }

  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
};

module.exports = connectDB;
