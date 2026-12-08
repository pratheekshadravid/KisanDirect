import mongoose from "mongoose";

const otpChallengeSchema = new mongoose.Schema({
  _id: { type: String },
  phone: { type: String, required: true },
  purpose: { type: String, required: true, enum: ["signup", "login"] },
  codeHash: { type: String, required: true, select: false },
  attempts: { type: Number, required: true, default: 0, min: 0, max: 5 },
  sentAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });

export default mongoose.models.OtpChallenge || mongoose.model("OtpChallenge", otpChallengeSchema);
