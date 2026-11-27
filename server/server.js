import "express-async-errors";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import User from "./models/User.js";
import Product from "./models/Product.js";
import authRoutes from "./routes/auth.js";
import productRoutes from "./routes/products.js";
import commerceRoutes from "./routes/commerce.js";
import messageRoutes from "./routes/messages.js";
import supportRoutes from "./routes/support.js";
import aiRoutes from "./routes/ai.js";

const serverDirectory = dirname(fileURLToPath(import.meta.url));
const rootEnvPath = join(serverDirectory, "..", ".env");
dotenv.config({ path: process.env.ENV_FILE || (existsSync(join(serverDirectory, ".env")) ? join(serverDirectory, ".env") : rootEnvPath) });

const app = express();
app.disable("x-powered-by");
app.use(cors({
  origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(",").map((origin) => origin.trim()) : true,
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api", commerceRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/ai", aiRoutes);

app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` }));
app.use((error, _req, res, _next) => {
  if (error.name === "MulterError") {
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "Image uploads must be no larger than 5 MB."
      : error.message;
    return res.status(400).json({ message });
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ message: error.message });
  }
  if (error.status) return res.status(error.status).json({ message: error.message });
  console.error("[KisanDirect API error]", error);
  return res.status(500).json({ message: "An unexpected server error occurred." });
});

async function seedInitialProducts() {
  if (await Product.exists({})) return;
  if (process.env.NODE_ENV === "production" && process.env.SEED_DEMO_DATA !== "true") {
    console.info("Skipping demo account and product seeding in production.");
    return;
  }
  const demoFarmers = [
    { email: "dev.farmer@kisandirect.demo", phone: "9000000001", fullName: "Dev Hilltop Organics", farmName: "Dev Hilltop Organics", district: "Bengaluru Rural", state: "Karnataka", lat: 13.2257, lng: 77.575 },
    { email: "aarav.farmer@kisandirect.demo", phone: "9000000002", fullName: "Aarav Greenfields", farmName: "Aarav Greenfields", district: "Bengaluru", state: "Karnataka", lat: 12.9716, lng: 77.5946 },
    { email: "rohan.farmer@kisandirect.demo", phone: "9000000003", fullName: "Rohan Riverbend Farm", farmName: "Rohan Riverbend Farm", district: "Mysuru", state: "Karnataka", lat: 12.2958, lng: 76.6394 },
    { email: "meera.farmer@kisandirect.demo", phone: "9000000004", fullName: "Meera Harvest Farm", farmName: "Meera Harvest Farm", district: "Hassan", state: "Karnataka", lat: 13.0033, lng: 76.1004 },
    { email: "shimla.farmer@kisandirect.demo", phone: "9000000005", fullName: "Himalayan Orchard", farmName: "Himalayan Orchard", district: "Shimla", state: "Himachal Pradesh", lat: 31.1048, lng: 77.1734 },
  ];
  const passwordHash = await bcrypt.hash("Demo123!", 12);
  const farmers = await Promise.all(demoFarmers.map((farmer) => User.findOneAndUpdate(
    { email: farmer.email },
    {
      $setOnInsert: {
        fullName: farmer.fullName, email: farmer.email, phone: farmer.phone, passwordHash,
        age: 35, role: "farmer", isPhoneVerified: true, farmName: farmer.farmName,
        location: { district: farmer.district, state: farmer.state, lat: farmer.lat, lng: farmer.lng },
      },
    },
    { new: true, upsert: true, runValidators: true },
  )));
  const customerHash = await bcrypt.hash("Demo123!", 12);
  await User.findOneAndUpdate(
    { email: "arjun.customer@kisandirect.demo" },
    { $setOnInsert: {
      fullName: "Arjun Singh", email: "arjun.customer@kisandirect.demo", phone: "9000000010",
      passwordHash: customerHash, age: 28, role: "customer", isPhoneVerified: true,
      deliveryAddress: "Bengaluru, Karnataka", pincode: "560001",
    } },
    { upsert: true, new: true, runValidators: true },
  );
  const [dev, aarav, rohan, meera, himalayan] = farmers;
  const seeded = [
    [dev, "Fresh spinach", "Bengaluru Rural, Karnataka", 64, 18, 22, 0, 0, "Vegetables"],
    [aarav, "Spring onions", "Bengaluru, Karnataka", 120, 80, 86, 20, 5, "Vegetables"],
    [rohan, "Coconut", "Mysuru, Karnataka", 85, 30, 34, 0, 0, "Fruits"],
    [meera, "Organic tomatoes", "Hassan, Karnataka", 0, 28, 32, 20, 5, "Vegetables"],
    [meera, "Red onions", "Pune, Maharashtra", 120, 32, 36, 20, 5, "Vegetables"],
    [rohan, "Sweet grapes", "Nashik, Maharashtra", 45, 75, 82, 0, 0, "Fruits"],
    [himalayan, "Apples", "Shimla, Himachal Pradesh", 140, 95, 109.25, 20, 5, "Fruits"],
    [aarav, "Green peas", "Bengaluru, Karnataka", 70, 52, 58, 0, 0, "Vegetables"],
    [meera, "Wheat", "Indore, Madhya Pradesh", 200, 32, 34, 0, 0, "Grains"],
  ].map(([farmer, cropName, farmLocation, availableQty, pricePerUnit, marketRefPrice, bulkDiscountStart, bulkDiscountPercent, category]) => ({
    farmerId: farmer._id, farmerName: farmer.farmName, farmLocation, cropName, availableQty, unit: "kg",
    minOrderQty: cropName === "Apples" ? 5 : 1, pricePerUnit, marketRefPrice, bulkDiscountStart,
    bulkDiscountPercent, category, isSoldOut: availableQty === 0,
  }));
  await Product.insertMany(seeded);
  console.info("Seeded demo accounts and initial KisanDirect produce listings.");
}

async function startServer() {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required. Configure it in server/.env or the root .env file.");
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
    throw new Error("JWT_SECRET must be configured with at least 24 characters.");
  }
  if (process.env.NODE_ENV === "production" && !process.env.CLIENT_ORIGIN) {
    throw new Error("CLIENT_ORIGIN must be explicitly configured in production.");
  }
  await mongoose.connect(process.env.MONGO_URI);
  await seedInitialProducts();
  const port = Number(process.env.PORT || 5000);
  app.listen(port, () => console.info(`KisanDirect API listening on http://localhost:${port}`));
}

startServer().catch((error) => {
  console.error("[KisanDirect startup failed]", error.message);
  process.exitCode = 1;
});
