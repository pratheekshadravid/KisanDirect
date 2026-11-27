import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  receiverId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, index: true },
  farmName: { type: String, default: "" },
  customerName: { type: String, default: "" },
  text: { type: String, required: true, trim: true, maxlength: 4000 },
  proposedPrice: { type: Number, min: 0 },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

messageSchema.index({ senderId: 1, receiverId: 1, productId: 1, createdAt: 1 });
export default mongoose.models.Message || mongoose.model("Message", messageSchema);
