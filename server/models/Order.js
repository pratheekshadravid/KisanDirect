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
  customerPhone: { type: String, default: "" },
  customerVillage: { type: String, default: "" },
  customerAddress: { type: String, default: "" },
  customerPincode: { type: String, default: "" },
  farmerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  items: { type: [orderItemSchema], required: true, validate: (items) => items.length > 0 },
  subtotal: { type: Number, required: true, min: 0 },
  discountTotal: { type: Number, default: 0, min: 0 },
  grandTotal: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, enum: ["upi", "cash_on_delivery"], required: true },
  status: { type: String, enum: ["Pending", "Confirmed", "Packed", "On the way", "Delivered", "Cancelled", "Rejected"], default: "Pending" },
  statusHistory: [{
    status: { type: String, enum: ["Pending", "Confirmed", "Packed", "On the way", "Delivered", "Cancelled", "Rejected"], required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    changedAt: { type: Date, required: true, default: Date.now },
  }],
  bulkOrder: { type: Boolean, default: false },
  rejectionReason: { type: String, trim: true, maxlength: 500, default: "" },
  expectedDeliveryDate: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
  policyAcceptedAt: { type: Date },
  cancelledAt: { type: Date },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

export default mongoose.models.Order || mongoose.model("Order", orderSchema);
