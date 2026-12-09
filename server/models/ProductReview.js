import mongoose from "mongoose";

const productReviewSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, index: true },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  comment: { type: String, trim: true, maxlength: 500, default: "" },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

productReviewSchema.index({ productId: 1, orderId: 1, customerId: 1 }, { unique: true });

export default mongoose.models.ProductReview || mongoose.model("ProductReview", productReviewSchema);
