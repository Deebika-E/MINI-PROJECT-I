const mongoose = require("mongoose");
const { setDbConnected } = require("./dbState");

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    setDbConnected(false);
    // eslint-disable-next-line no-console
    console.warn("MongoDB URI missing. Starting in local fallback data mode.");
    return false;
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 7000 });
    setDbConnected(true);
    return true;
  } catch (error) {
    setDbConnected(false);
    // eslint-disable-next-line no-console
    console.error("MongoDB unavailable. Starting in local fallback data mode.", error.message);
    return false;
  }
};

module.exports = connectDB;
