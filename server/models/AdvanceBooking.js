import mongoose from "mongoose";

const advanceBookingSchema = new mongoose.Schema({
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  customerName: { type: String, required: true },
  farmerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  cropName: { type: String, required: true },
  requestedQty: { type: Number, required: true, min: 0.001 },
  unit: { type: String, required: true, default: "kg" },
  expectedHarvestDate: { type: Date, required: true },
  status: { type: String, enum: ["Pending", "Approved", "Declined"], default: "Pending" },
}, { timestamps: true, versionKey: false });

export default mongoose.models.AdvanceBooking || mongoose.model("AdvanceBooking", advanceBookingSchema);
