import "express-async-errors";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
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
app.get("/api/public-config", (_req, res) => res.json({
  email: process.env.SUPPORT_EMAIL || "",
  phone: process.env.SUPPORT_PHONE || "",
}));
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

export default app;
