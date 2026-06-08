import mongoose from "mongoose";

const connectDatabase = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.warn("MONGODB_URI is not set. Running without MongoDB; filesystem storage will be used where supported.");
    return;
  }

  try {
    await mongoose.connect(mongoUri);
    console.log("MongoDB connected successfully");
  } catch (error) {
    console.warn(`MongoDB connection unavailable (${error.message}). Running without MongoDB; filesystem storage will be used where supported.`);
  }
};

export default connectDatabase;
