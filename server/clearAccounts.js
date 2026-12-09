import dotenv from "dotenv";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import AdvanceBooking from "./models/AdvanceBooking.js";
import Message from "./models/Message.js";
import Notification from "./models/Notification.js";
import Order from "./models/Order.js";
import Product from "./models/Product.js";
import ProductReview from "./models/ProductReview.js";
import User from "./models/User.js";

const serverDirectory = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: process.env.ENV_FILE || (existsSync(join(serverDirectory, ".env")) ? join(serverDirectory, ".env") : join(serverDirectory, "..", ".env")) });

async function clearAccounts() {
  if (!process.argv.includes("--confirm-reset")) {
    throw new Error("This deletes all customer/farmer accounts and related data. Re-run with --confirm-reset to proceed.");
  }
  if (process.env.NODE_ENV === "production" && !process.argv.includes("--confirm-production-reset")) {
    throw new Error("Production reset requires the additional --confirm-production-reset flag.");
  }
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required.");

  await mongoose.connect(process.env.MONGO_URI);
  console.warn("Deleting customer/farmer accounts, listings, orders, reviews, messages, bookings, and notifications.");
  await Promise.all([
    AdvanceBooking.deleteMany({}),
    Message.deleteMany({}),
    Notification.deleteMany({}),
    Order.deleteMany({}),
    ProductReview.deleteMany({}),
    Product.deleteMany({}),
    User.deleteMany({ role: { $in: ["customer", "farmer"] } }),
  ]);
  console.info("Database cleared. No demo accounts or listings were created.");
}

clearAccounts()
  .catch((error) => {
    console.error("[KisanDirect account reset failed]", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });
