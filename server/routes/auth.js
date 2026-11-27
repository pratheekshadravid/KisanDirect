import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomInt } from "node:crypto";
import User from "../models/User.js";
import Product from "../models/Product.js";
import Message from "../models/Message.js";
import AdvanceBooking from "../models/AdvanceBooking.js";
import Notification from "../models/Notification.js";
import { authenticate, publicUser } from "../middleware/auth.js";

const router = Router();
const otpStore = new Map();
const OTP_TTL_MS = 5 * 60 * 1000;

function createToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function consumeOtp(phone, otp) {
  const saved = otpStore.get(phone);
  if (!saved || saved.expiresAt < Date.now() || saved.attempts >= 5) return false;
  if (saved.code !== String(otp)) {
    saved.attempts += 1;
    return false;
  }
  otpStore.delete(phone);
  return true;
}

router.post("/verify-otp", (req, res) => {
  const phone = String(req.body.phone || "").trim();
  const saved = otpStore.get(phone);
  if (!saved || saved.expiresAt < Date.now() || saved.attempts >= 5) {
    return res.status(400).json({ message: "The verification code is invalid or expired." });
  }
  if (saved.code !== String(req.body.otp || "")) {
    saved.attempts += 1;
    return res.status(400).json({ message: "The verification code is invalid or expired." });
  }
  return res.json({ verified: true, message: "Phone number verified." });
});

router.get("/me", authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

router.post("/send-otp", async (req, res) => {
  const phone = String(req.body.phone || "").trim();
  if (!/^\+?[0-9]{10,15}$/.test(phone)) {
    return res.status(400).json({ message: "Enter a valid phone number." });
  }
  const previous = otpStore.get(phone);
  if (previous?.sentAt && Date.now() - previous.sentAt < 60_000) {
    return res.status(429).json({ message: "Wait one minute before requesting another verification code." });
  }
  if (process.env.NODE_ENV === "production" && !process.env.SMS_GATEWAY_URL) {
    return res.status(503).json({ message: "Phone verification is unavailable until an SMS gateway is configured." });
  }
  const code = String(randomInt(100000, 1000000));
  if (process.env.SMS_GATEWAY_URL) {
    const response = await fetch(process.env.SMS_GATEWAY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.SMS_GATEWAY_TOKEN ? { Authorization: "Bearer " + process.env.SMS_GATEWAY_TOKEN } : {}),
      },
      body: JSON.stringify({ phone, message: `Your KisanDirect verification code is ${code}. It expires in 5 minutes.` }),
    });
    if (!response.ok) return res.status(502).json({ message: "The SMS gateway could not deliver your verification code." });
  } else {
    console.info(`[KisanDirect demo OTP] ${phone}: ${code} (expires in 5 minutes)`);
  }
  otpStore.set(phone, { code, sentAt: Date.now(), attempts: 0, expiresAt: Date.now() + OTP_TTL_MS });
  return res.json({
    message: process.env.SMS_GATEWAY_URL
      ? "Verification code sent."
      : "Verification code sent. For this local demo, check the server console.",
    expiresInSeconds: 300,
  });
});

router.post("/register", async (req, res) => {
  const {
    fullName, email, phone, password, age, role, otp, location,
    farmName, farmSizeAcres, primaryCrops, deliveryAddress, pincode, preferredCategories,
  } = req.body;
  if (!fullName?.trim() || !phone || !password || !["farmer", "customer"].includes(role)) {
    return res.status(400).json({ message: "Name, phone, password, and a valid role are required." });
  }
  if (!Number.isInteger(Number(age)) || Number(age) < 18) {
    return res.status(400).json({ message: "You must be at least 18 years old to register." });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ message: "Password must contain at least 8 characters." });
  }
  if (!consumeOtp(String(phone).trim(), otp)) {
    return res.status(400).json({ message: "The verification code is invalid or expired." });
  }
  if (role === "farmer" && !farmName?.trim()) {
    return res.status(400).json({ message: "Farm name is required for farmer accounts." });
  }
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      fullName, email, phone, passwordHash, age, role, isPhoneVerified: true, location,
      ...(role === "farmer" ? { farmName, farmSizeAcres, primaryCrops } : { deliveryAddress, pincode, preferredCategories }),
    });
    return res.status(201).json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "An account with that email or phone number already exists." });
    throw error;
  }
});

router.post("/login", async (req, res) => {
  const { email, phone, password, otp, role } = req.body;
  if (!email && !phone) return res.status(400).json({ message: "Enter your email or phone number." });
  const query = email ? { email: String(email).toLowerCase().trim() } : { phone: String(phone).trim() };
  if (role && !["farmer", "customer"].includes(role)) return res.status(400).json({ message: "Invalid account role." });
  if (role) query.role = role;
  const user = await User.findOne(query).select("+passwordHash");
  if (!user) return res.status(401).json({ message: "The supplied sign-in details are incorrect." });
  if (password) {
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "The supplied sign-in details are incorrect." });
    }
  } else if (phone && otp && consumeOtp(String(phone).trim(), otp)) {
    user.isPhoneVerified = true;
    await user.save();
  } else {
    return res.status(400).json({ message: "Provide a password or a valid phone verification code." });
  }
  return res.json({ token: createToken(user), user: publicUser(user) });
});

router.delete("/account", authenticate, async (req, res) => {
  await Promise.all([
    Product.deleteMany({ farmerId: req.user._id }),
    Message.deleteMany({ $or: [{ senderId: req.user._id }, { receiverId: req.user._id }] }),
    AdvanceBooking.deleteMany({ $or: [{ customerId: req.user._id }, { farmerId: req.user._id }] }),
    Notification.deleteMany({ userId: req.user._id }),
    User.deleteOne({ _id: req.user._id }),
  ]);
  return res.json({ message: "Account and active listings deleted." });
});

export default router;
