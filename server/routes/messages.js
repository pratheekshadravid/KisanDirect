import { Router } from "express";
import mongoose from "mongoose";
import Message from "../models/Message.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.get("/", authenticate, async (req, res) => {
  const messages = await Message.find({ $or: [{ senderId: req.user._id }, { receiverId: req.user._id }] })
    .sort({ createdAt: -1 })
    .populate("senderId", "fullName farmName")
    .populate("receiverId", "fullName farmName")
    .populate("productId", "cropName")
    .limit(300)
    .lean();
  const conversations = new Map();
  for (const message of messages) {
    const partner = String(message.senderId._id) === String(req.user._id) ? message.receiverId : message.senderId;
    const key = `${partner._id}:${message.productId?._id}`;
    if (!conversations.has(key)) {
      conversations.set(key, {
        partnerId: partner._id, partnerName: partner.farmName || partner.fullName,
        productId: message.productId?._id, cropName: message.productId?.cropName,
        latestMessage: message.text, createdAt: message.createdAt,
      });
    }
  }
  return res.json([...conversations.values()]);
});

router.get("/:partnerId", authenticate, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.partnerId)) return res.status(400).json({ message: "Invalid conversation id." });
  const productId = req.query.productId;
  const filter = {
    $or: [
      { senderId: req.user._id, receiverId: req.params.partnerId },
      { senderId: req.params.partnerId, receiverId: req.user._id },
    ],
  };
  if (productId) {
    if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ message: "Invalid product id." });
    filter.productId = productId;
  }
  return res.json(await Message.find(filter).sort({ createdAt: 1 }).lean());
});

router.post("/", authenticate, async (req, res) => {
  const { productId, receiverId, text, proposedPrice } = req.body;
  if (!mongoose.isValidObjectId(productId) || !mongoose.isValidObjectId(receiverId) || !String(text || "").trim()) {
    return res.status(400).json({ message: "A listing, recipient, and message are required." });
  }
  if (String(receiverId) === String(req.user._id)) return res.status(400).json({ message: "You cannot message yourself." });
  const product = await Product.findById(productId);
  const recipient = await User.findById(receiverId).select("role fullName farmName");
  if (!product || !recipient) return res.status(404).json({ message: "Listing or recipient not found." });
  const partiesMatch = req.user.role === "farmer"
    ? String(product.farmerId) === String(req.user._id) && recipient.role === "customer"
    : String(product.farmerId) === String(recipient._id) && recipient.role === "farmer";
  if (!partiesMatch) return res.status(403).json({ message: "This conversation is not associated with that listing." });
  const message = await Message.create({
    senderId: req.user._id, receiverId, productId, text: String(text).trim(),
    farmName: product.farmerName, customerName: req.user.role === "customer" ? req.user.fullName : recipient.fullName,
    ...(Number.isFinite(Number(proposedPrice)) && Number(proposedPrice) >= 0 ? { proposedPrice: Number(proposedPrice) } : {}),
  });
  return res.status(201).json(message);
});

export default router;
