import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  farmerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  farmerName: { type: String, required: true, trim: true },
  farmLocation: { type: String, trim: true, default: "" },
  cropName: { type: String, required: true, trim: true, maxlength: 120 },
  category: { type: String, trim: true, default: "Other" },
  availableQty: { type: Number, required: true, min: 0 },
  initialQty: { type: Number, min: 0 },
  unit: { type: String, trim: true, default: "kg" },
  minOrderQty: { type: Number, default: 1, min: 0.001 },
  pricePerUnit: { type: Number, required: true, min: 0 },
  marketRefPrice: { type: Number, min: 0, default: 0 },
  bulkDiscountStart: { type: Number, min: 0, default: 0 },
  bulkDiscountPercent: { type: Number, min: 0, max: 100, default: 0 },
  harvestDate: { type: Date },
  imageUrl: { type: String, default: "" },
  isSoldOut: { type: Boolean, default: false },
}, { timestamps: true, versionKey: false });

productSchema.index({ cropName: "text", farmLocation: "text", farmerName: "text", category: "text" });
productSchema.index({ isSoldOut: 1, createdAt: -1 });
export default mongoose.models.Product || mongoose.model("Product", productSchema);
