import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  cropName: { type: String, required: true },
  quantity: { type: Number, required: true, min: 0.001 },
  unit: { type: String, required: true },
  pricePerUnit: { type: Number, required: true, min: 0 },
  discountApplied: { type: Number, default: 0, min: 0 },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  customerName: { type: String, required: true },
  farmerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  items: { type: [orderItemSchema], required: true, validate: (items) => items.length > 0 },
  subtotal: { type: Number, required: true, min: 0 },
  discountTotal: { type: Number, default: 0, min: 0 },
  grandTotal: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, enum: ["upi", "cash_on_delivery"], required: true },
  status: { type: String, enum: ["Pending", "Confirmed", "Packed", "Delivered"], default: "Pending" },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

export default mongoose.models.Order || mongoose.model("Order", orderSchema);
