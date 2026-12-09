import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import User from "../models/User.js";
import OtpChallenge from "../models/OtpChallenge.js";
import Product from "../models/Product.js";
import ProductReview from "../models/ProductReview.js";
import Message from "../models/Message.js";
import AdvanceBooking from "../models/AdvanceBooking.js";
import Notification from "../models/Notification.js";
import { authenticate, publicUser } from "../middleware/auth.js";
import { emailHasValidDomain, isValidEmailSyntax, normalizeIndianPhone } from "../utils/validation.js";
import { getSmtpConfigError, sendEmailOtp, sendPasswordResetEmail } from "../utils/email.js";
import { getSmsConfigError, sendOtpSms } from "../utils/sms.js";
import { recipientRestrictionError } from "../utils/recipients.js";
import {
  normalizeSignupName,
  validateSignupName,
  validateSignupPassword,
} from "../../shared/signupValidation.js";

const router = Router();
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const PASSWORD_RESET_COOLDOWN_MS = 60 * 1000;

function createToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, tokenVersion: user.tokenVersion ?? 0 }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function hashResetToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function passwordResetUrl(token) {
  const origin = process.env.CLIENT_ORIGIN?.split(",")[0].trim() || "http://localhost:5173";
  const url = new URL("/", origin);
  url.searchParams.set("resetToken", token);
  return url.toString();
}

function genericResetMessage(res) {
  return res.json({ message: "If an account exists for that email, a password reset link will be sent." });
}

function otpChallengeId(channel, recipient, purpose) {
  return `${channel}:${recipient}:${purpose}`;
}

function hashOtp(channel, recipient, purpose, otp) {
  return createHmac("sha256", process.env.JWT_SECRET)
    .update(`${channel}:${recipient}:${purpose}:${otp}`)
    .digest("hex");
}

function hashesMatch(expected, actual) {
  const expectedBuffer = Buffer.from(expected, "hex");
  const actualBuffer = Buffer.from(actual, "hex");
  return expectedBuffer.length === actualBuffer.length && timingSafeEqual(expectedBuffer, actualBuffer);
}

async function checkOtp(channel, recipient, purpose, otp) {
  const id = otpChallengeId(channel, recipient, purpose);
  const saved = await OtpChallenge.findById(id).select("+codeHash");
  if (!saved || saved.expiresAt <= new Date() || saved.attempts >= MAX_OTP_ATTEMPTS) return null;

  if (!hashesMatch(saved.codeHash, hashOtp(channel, recipient, purpose, String(otp || "")))) {
    await OtpChallenge.updateOne(
      { _id: id, codeHash: saved.codeHash, attempts: { $lt: MAX_OTP_ATTEMPTS } },
      { $inc: { attempts: 1 } },
    );
    return null;
  }
  return saved;
}

async function consumeOtp(channel, recipient, purpose, otp) {
  const saved = await checkOtp(channel, recipient, purpose, otp);
  if (!saved) return false;
  const result = await OtpChallenge.deleteOne({
    _id: saved._id,
    codeHash: saved.codeHash,
    attempts: { $lt: MAX_OTP_ATTEMPTS },
    expiresAt: { $gt: new Date() },
  });
  return result.deletedCount === 1;
}

async function sendOtpChallenge({ channel, recipient, purpose, deliver, res }) {
  const code = String(randomInt(100000, 1000000));
  const now = new Date();
  const challengeId = otpChallengeId(channel, recipient, purpose);
  const codeHash = hashOtp(channel, recipient, purpose, code);
  try {
    await OtpChallenge.findOneAndUpdate({
      _id: challengeId,
      $or: [
        { sentAt: { $lte: new Date(now.getTime() - OTP_COOLDOWN_MS) } },
        { sentAt: { $exists: false } },
      ],
    }, {
      $set: {
        channel,
        recipient,
        purpose,
        codeHash,
        attempts: 0,
        sentAt: now,
        expiresAt: new Date(now.getTime() + OTP_TTL_MS),
      },
    }, { new: true, upsert: true, setDefaultsOnInsert: true });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(429).json({ message: "Wait one minute before requesting another verification code." });
    }
    throw error;
  }

  try {
    await deliver(code);
  } catch (error) {
    await OtpChallenge.deleteOne({ _id: challengeId, codeHash });
    console.error(`[KisanDirect ${channel} OTP delivery failed]`, error.message);
    return res.status(502).json({
      code: channel === "email" ? "SMTP_DELIVERY_FAILED" : "SMS_DELIVERY_FAILED",
      message: channel === "email"
        ? "We could not send the verification email. Check SMTP credentials, sender settings, and provider availability."
        : "We could not send the verification code. Check SMS provider credentials and delivery settings.",
    });
  }
  return res.json({ message: "Verification code sent.", expiresInSeconds: OTP_TTL_MS / 1000 });
}

router.post("/verify-otp", async (req, res) => {
  const phone = normalizeIndianPhone(req.body.phone);
  const purpose = String(req.body.purpose || "signup");
  if (!phone) return res.status(400).json({ message: "Enter a valid Indian mobile number." });
  if (!["signup", "login"].includes(purpose)) return res.status(400).json({ message: "Invalid verification purpose." });
  if (!(await checkOtp("phone", phone.e164, purpose, req.body.otp))) {
    return res.status(400).json({ message: "The verification code is invalid or expired." });
  }
  return res.json({ verified: true, message: "Phone number verified." });
});

router.post("/send-email-otp", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const purpose = String(req.body.purpose || "signup");
  if (!isValidEmailSyntax(email)) return res.status(400).json({ message: "Enter a valid email address." });
  if (!["signup", "login"].includes(purpose)) return res.status(400).json({ message: "Invalid verification purpose." });
  if (purpose === "signup" && !(await emailHasValidDomain(email))) {
    return res.status(400).json({ message: "Enter a valid email address with a real, reachable domain." });
  }

  const restrictionError = recipientRestrictionError("email", email);
  if (restrictionError) return res.status(restrictionError.status).json({ message: restrictionError.message });
  const smtpError = getSmtpConfigError();
  if (smtpError) {
    return res.status(503).json({
      code: "SMTP_NOT_CONFIGURED",
      message: `Email verification is unavailable. ${smtpError}`,
    });
  }
  if (purpose === "login" && !(await User.exists({ email }))) {
    return res.json({ message: "Verification code sent.", expiresInSeconds: OTP_TTL_MS / 1000 });
  }

  return sendOtpChallenge({
    channel: "email",
    recipient: email,
    purpose,
    deliver: (code) => sendEmailOtp({ email, code }),
    res,
  });
});

router.post("/verify-email-otp", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const purpose = String(req.body.purpose || "signup");
  if (!isValidEmailSyntax(email)) return res.status(400).json({ message: "Enter a valid email address." });
  if (!["signup", "login"].includes(purpose)) return res.status(400).json({ message: "Invalid verification purpose." });
  if (!(await checkOtp("email", email, purpose, req.body.otp))) {
    return res.status(400).json({ message: "The verification code is invalid or expired." });
  }
  return res.json({ verified: true, message: "Email address verified." });
});

router.get("/me", authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

router.post("/forgot-password", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  if (!isValidEmailSyntax(email)) {
    return res.status(400).json({ message: "Enter the email address you used to create your account." });
  }
  const restrictionError = recipientRestrictionError("email", email);
  if (restrictionError) return res.status(restrictionError.status).json({ message: restrictionError.message });
  const smtpError = getSmtpConfigError();
  if (smtpError) {
    return res.status(503).json({
      code: "SMTP_NOT_CONFIGURED",
      message: `Password reset email is unavailable. ${smtpError}`,
    });
  }

  const now = new Date();
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashResetToken(token);
  const user = await User.findOneAndUpdate({
    email,
    $or: [
      { passwordResetRequestedAt: { $exists: false } },
      { passwordResetRequestedAt: { $lte: new Date(now.getTime() - PASSWORD_RESET_COOLDOWN_MS) } },
    ],
  }, {
    $set: {
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: new Date(now.getTime() + PASSWORD_RESET_TTL_MS),
      passwordResetRequestedAt: now,
    },
  }, { new: true }).select("+passwordResetTokenHash +passwordResetExpires");
  if (!user) return genericResetMessage(res);

  try {
    await sendPasswordResetEmail({
      email: user.email,
      fullName: user.fullName,
      resetUrl: passwordResetUrl(token),
    });
  } catch (error) {
    await User.updateOne({ _id: user._id, passwordResetTokenHash: tokenHash }, {
      $unset: { passwordResetTokenHash: 1, passwordResetExpires: 1, passwordResetRequestedAt: 1 },
    });
    console.error("[KisanDirect password reset email failed]", error.message);
    return res.status(502).json({
      code: "SMTP_DELIVERY_FAILED",
      message: "We could not send the password reset email. Check SMTP credentials, sender settings, and provider availability.",
    });
  }
  return genericResetMessage(res);
});

router.post("/reset-password", async (req, res) => {
  const token = String(req.body.token || "").trim();
  const password = String(req.body.password || "");
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return res.status(400).json({ message: "This password reset link is invalid or expired. Request a new one." });
  }
  if (password.length < 8) {
    return res.status(400).json({ message: "Password must contain at least 8 characters." });
  }

  const user = await User.findOne({
    passwordResetTokenHash: hashResetToken(token),
    passwordResetExpires: { $gt: new Date() },
  }).select("+passwordResetTokenHash +passwordResetExpires");
  if (!user) {
    return res.status(400).json({ message: "This password reset link is invalid or expired. Request a new one." });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const update = await User.updateOne({
    _id: user._id,
    passwordResetTokenHash: hashResetToken(token),
    passwordResetExpires: { $gt: new Date() },
  }, {
    $set: { passwordHash },
    $unset: { passwordResetTokenHash: 1, passwordResetExpires: 1, passwordResetRequestedAt: 1 },
    $inc: { tokenVersion: 1 },
  });
  if (!update.modifiedCount) {
    return res.status(400).json({ message: "This password reset link is invalid or expired. Request a new one." });
  }
  return res.json({ message: "Password updated. You can now sign in with your new password." });
});

router.post("/send-otp", async (req, res) => {
  const phone = normalizeIndianPhone(req.body.phone);
  const purpose = String(req.body.purpose || "signup");
  if (!phone) {
    return res.status(400).json({ message: "Enter a valid Indian mobile number." });
  }
  if (!["signup", "login"].includes(purpose)) return res.status(400).json({ message: "Invalid verification purpose." });
  const restrictionError = recipientRestrictionError("phone", phone.e164);
  if (restrictionError) return res.status(restrictionError.status).json({ message: restrictionError.message });
  const smsError = getSmsConfigError();
  if (smsError) {
    return res.status(503).json({
      code: "SMS_NOT_CONFIGURED",
      message: `Phone verification is unavailable. ${smsError}`,
    });
  }
  return sendOtpChallenge({
    channel: "phone",
    recipient: phone.e164,
    purpose,
    deliver: (code) => sendOtpSms({ phoneE164: phone.e164, code }),
    res,
  });
});

router.post("/register", async (req, res) => {
  const {
    fullName, email, phone, password, age, role, emailOtp, location,
    farmName, farmSizeAcres, primaryCrops, deliveryAddress, pincode, preferredCategories,
  } = req.body;
  const phoneDetails = normalizeIndianPhone(phone);
  const normalizedPhone = phoneDetails?.nationalNumber;
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedFullName = normalizeSignupName(fullName);
  const normalizedDeliveryAddress = String(deliveryAddress || "").trim();
  const normalizedPincode = String(pincode || "").trim();
  const nameError = validateSignupName(normalizedFullName);
  if (nameError) return res.status(400).json({ message: nameError });
  if (!["farmer", "customer"].includes(role)) {
    return res.status(400).json({ message: "Choose a valid account type." });
  }
  if (!isValidEmailSyntax(normalizedEmail)) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  if (typeof password !== "string") {
    return res.status(400).json({ message: "Enter a valid password." });
  }
  const passwordError = validateSignupPassword(password, normalizedFullName, normalizedEmail);
  if (passwordError) return res.status(400).json({ message: passwordError });
  if (!phoneDetails) {
    return res.status(400).json({ message: "Enter a valid 10-digit Indian mobile number beginning with 6–9." });
  }
  if (!(await emailHasValidDomain(normalizedEmail))) {
    return res.status(400).json({ message: "Enter a valid email address with a real, reachable domain." });
  }
  if (!Number.isInteger(Number(age)) || Number(age) < 18) {
    return res.status(400).json({ message: "You must be at least 18 years old to register." });
  }
  if (role === "farmer" && !farmName?.trim()) {
    return res.status(400).json({ message: "Farm name is required for farmer accounts." });
  }
  if (role === "customer" && (!normalizedDeliveryAddress || normalizedDeliveryAddress.length > 300)) {
    return res.status(400).json({ message: "Enter a delivery address of 1 to 300 characters." });
  }
  if (role === "customer" && !/^[0-9]{6}$/.test(normalizedPincode)) {
    return res.status(400).json({ message: "Enter a valid 6-digit delivery pincode." });
  }
  if (!(await consumeOtp("email", normalizedEmail, "signup", emailOtp))) {
    return res.status(400).json({ message: "The email verification code is invalid or expired." });
  }
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      fullName: normalizedFullName, email: normalizedEmail, phone: normalizedPhone, passwordHash, age, role,
      isEmailVerified: true, isPhoneVerified: false, location,
      ...(role === "farmer" ? { farmName, farmSizeAcres, primaryCrops } : {
        deliveryAddress: normalizedDeliveryAddress,
        pincode: normalizedPincode,
        preferredCategories,
      }),
    });
    return res.status(201).json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "An account with that email or phone number already exists." });
    throw error;
  }
});

router.post("/login", async (req, res) => {
  const { email, phone, password, otp, role } = req.body;
  if ((!email && !phone) || (email && phone)) return res.status(400).json({ message: "Enter either your email or phone number." });
  if (email && password) return res.status(400).json({ message: "Sign in with email verification code or phone and password." });
  if (phone && !password) return res.status(400).json({ message: "Enter your password to sign in with a phone number." });
  const phoneDetails = phone ? normalizeIndianPhone(phone) : null;
  if (phone && !phoneDetails) return res.status(400).json({ message: "Enter a valid Indian mobile number." });
  const normalizedEmail = email ? String(email).trim().toLowerCase() : "";
  if (email && !isValidEmailSyntax(normalizedEmail)) return res.status(400).json({ message: "Enter a valid email address." });
  const query = email ? { email: normalizedEmail } : { phone: phoneDetails.nationalNumber };
  if (role && !["farmer", "customer"].includes(role)) return res.status(400).json({ message: "Invalid account role." });
  if (role) query.role = role;
  const user = await User.findOne(query).select("+passwordHash");
  if (!user) return res.status(401).json({ message: "The supplied sign-in details are incorrect." });
  if (email) {
    if (!(await consumeOtp("email", normalizedEmail, "login", otp))) {
      return res.status(401).json({ message: "The supplied sign-in details are incorrect." });
    }
    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      await user.save();
    }
  } else if (!(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: "The supplied sign-in details are incorrect." });
  }
  return res.json({ token: createToken(user), user: publicUser(user) });
});

router.delete("/account", authenticate, async (req, res) => {
  await Promise.all([
    Product.deleteMany({ farmerId: req.user._id }),
    Message.deleteMany({ $or: [{ senderId: req.user._id }, { receiverId: req.user._id }] }),
    AdvanceBooking.deleteMany({ $or: [{ customerId: req.user._id }, { farmerId: req.user._id }] }),
    ProductReview.deleteMany({ customerId: req.user._id }),
    Notification.deleteMany({ userId: req.user._id }),
    User.deleteOne({ _id: req.user._id }),
  ]);
  return res.json({ message: "Account and active listings deleted." });
});

export default router;
