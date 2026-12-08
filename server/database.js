import mongoose from "mongoose";

let connectionPromise;

export async function connectToDatabase() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required.");
  if (mongoose.connection.readyState === 1) return mongoose;
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGO_URI).catch((error) => {
      connectionPromise = undefined;
      throw error;
    });
  }
  return connectionPromise;
}
