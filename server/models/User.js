import mongoose from "mongoose";

const locationSchema = new mongoose.Schema({
  address: { type: String, trim: true, default: "" },
  district: { type: String, trim: true, default: "" },
  state: { type: String, trim: true, default: "" },
  lat: { type: Number, min: -90, max: 90 },
  lng: { type: Number, min: -180, max: 180 },
}, { _id: false });

const paymentDetailsSchema = new mongoose.Schema({
  accountHolder: { type: String, trim: true, default: "" },
  bankAccount: { type: String, trim: true, default: "" },
  ifscCode: { type: String, trim: true, uppercase: true, default: "" },
  upiId: { type: String, trim: true, lowercase: true, default: "" },
  qrCodeBase64: { type: String, default: "" },
  enabledMethods: { type: [String], enum: ["upi", "cash_on_delivery"], default: [] },
}, { _id: false });

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  email: {
    type: String, required: true, trim: true, lowercase: true, unique: true,
    match: /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/,
  },
  phone: { type: String, required: true, trim: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  passwordResetTokenHash: { type: String, select: false, index: true },
  passwordResetExpires: { type: Date, select: false },
  passwordResetRequestedAt: { type: Date, select: false },
  tokenVersion: { type: Number, default: 0, min: 0 },
  age: { type: Number, min: 18, max: 120 },
  role: { type: String, required: true, enum: ["farmer", "customer"] },
  isEmailVerified: { type: Boolean, default: false },
  isPhoneVerified: { type: Boolean, default: false },
  location: { type: locationSchema, default: () => ({}) },
  farmName: { type: String, trim: true },
  farmSizeAcres: { type: Number, min: 0 },
  primaryCrops: { type: [String], default: undefined },
  paymentDetails: { type: paymentDetailsSchema, default: () => ({}) },
  rating: { type: Number, min: 0, max: 5, default: 4 },
  reviewCount: { type: Number, min: 0, default: 0 },
  deliveryAddress: { type: String, trim: true },
  pincode: { type: String, trim: true, match: /^[0-9]{6}$/ },
  preferredCategories: { type: [String], default: undefined },
}, { timestamps: true, versionKey: false });

userSchema.index({ role: 1 });
export default mongoose.models.User || mongoose.model("User", userSchema);
