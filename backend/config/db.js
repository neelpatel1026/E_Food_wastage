import mongoose from "mongoose";

const connectDb = async () => {
  try {
    mongoose.connection.on("disconnected", () => {
      console.warn("MongoDB disconnected");
    });
    mongoose.connection.on("error", (err) => {
      console.error("MongoDB runtime error:", err.message || err);
    });

    await mongoose.connect(process.env.MONGODB_URL, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log("db connected");

    process.once("SIGINT", async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  } catch (error) {
    console.error("db connection error:", error.message || error);
    process.exit(1);
  }
};

export default connectDb;