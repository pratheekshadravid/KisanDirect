import { Router } from "express";
import mongoose from "mongoose";
import Product from "../models/Product.js";
import Order from "../models/Order.js";
import AdvanceBooking from "../models/AdvanceBooking.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { imageDataUrl, imageUpload } from "../middleware/upload.js";

const router = Router();

router.post("/orders", authenticate, requireRole("customer"), async (req, res) => {
  const requested = Array.isArray(req.body.items) ? req.body.items : [];
  const paymentMethod = String(req.body.paymentMethod || "");
  if (!requested.length) return res.status(400).json({ message: "Add at least one product to your order." });
  if (!["upi", "cash_on_delivery"].includes(paymentMethod)) {
    return res.status(400).json({ message: "Choose a payment method enabled by the seller." });
  }
  const normalized = [];
  for (const item of requested) {
    if (!mongoose.isValidObjectId(item.productId) || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0) {
      return res.status(400).json({ message: "Each order item needs a valid product and positive quantity." });
    }
    normalized.push({ productId: item.productId, quantity: Number(item.quantity) });
  }

  const reserved = [];
  const createdOrderIds = [];
  const createdNotificationIds = [];
  try {
    for (const item of normalized) {
      const product = await Product.findOneAndUpdate(
        { _id: item.productId, isSoldOut: false, availableQty: { $gte: item.quantity } },
        { $inc: { availableQty: -item.quantity } },
        { new: true },
      );
      if (!product || item.quantity < product.minOrderQty) {
        if (product) await Product.updateOne({ _id: product._id }, { $inc: { availableQty: item.quantity } });
        throw Object.assign(new Error(`Stock or minimum-order requirement changed for ${product?.cropName || "a listing"}.`), { status: 409 });
      }
      reserved.push({ product, quantity: item.quantity });
    }

    const groups = new Map();
    for (const { product, quantity } of reserved) {
      const discountApplied = product.bulkDiscountStart > 0 && quantity >= product.bulkDiscountStart
        ? product.bulkDiscountPercent
        : 0;
      const subtotal = product.pricePerUnit * quantity;
      const discountTotal = subtotal * discountApplied / 100;
      const key = String(product.farmerId);
      if (!groups.has(key)) groups.set(key, { farmerId: product.farmerId, items: [], subtotal: 0, discountTotal: 0 });
      const group = groups.get(key);
      group.items.push({
        productId: product._id, cropName: product.cropName, quantity, unit: product.unit,
        pricePerUnit: product.pricePerUnit, discountApplied,
      });
      group.subtotal += subtotal;
      group.discountTotal += discountTotal;
      if (product.availableQty === 0) {
        await Product.updateOne({ _id: product._id }, { $set: { isSoldOut: true } });
      }
    }
    const sellers = await User.find({ _id: { $in: [...groups.values()].map((group) => group.farmerId) } })
      .select("paymentDetails.enabledMethods").lean();
    const sellerMethods = new Map(sellers.map((seller) => [String(seller._id), seller.paymentDetails?.enabledMethods || []]));
    if ([...groups.keys()].some((farmerId) => !sellerMethods.get(farmerId)?.includes(paymentMethod))) {
      throw Object.assign(new Error("The selected payment method is not enabled by every seller in this order."), { status: 400 });
    }
    const orders = [];
    for (const group of groups.values()) {
      const order = await Order.create({
        customerId: req.user._id, customerName: req.user.fullName, ...group,
        grandTotal: group.subtotal - group.discountTotal, paymentMethod,
      });
      orders.push(order);
      createdOrderIds.push(order._id);
      const notification = await Notification.create({
        userId: group.farmerId, type: "order",
        message: `New order from ${req.user.fullName}.`,
        relatedId: order._id,
      });
      createdNotificationIds.push(notification._id);
    }
    return res.status(201).json({ orders });
  } catch (error) {
    await Promise.all([
      Order.deleteMany({ _id: { $in: createdOrderIds } }),
      Notification.deleteMany({ _id: { $in: createdNotificationIds } }),
    ]);
    await Promise.all(reserved.map(({ product, quantity }) => Product.updateOne(
      { _id: product._id },
      { $inc: { availableQty: quantity }, $set: { isSoldOut: false } },
    )));
    throw error;
  }
});

router.get("/orders", authenticate, async (req, res) => {
  const filter = req.user.role === "farmer" ? { farmerId: req.user._id } : { customerId: req.user._id };
  const orders = await Order.find(filter).sort({ createdAt: -1 }).populate("farmerId", "farmName fullName").lean();
  return res.json(orders);
});

router.post("/bookings", authenticate, requireRole("customer"), async (req, res) => {
  const { productId, requestedQty, expectedHarvestDate } = req.body;
  if (!mongoose.isValidObjectId(productId) || !Number.isFinite(Number(requestedQty)) || Number(requestedQty) <= 0 || !expectedHarvestDate) {
    return res.status(400).json({ message: "Provide a product, positive quantity, and expected harvest date." });
  }
  const product = await Product.findById(productId);
  if (!product) return res.status(404).json({ message: "Listing not found." });
  const booking = await AdvanceBooking.create({
    customerId: req.user._id, customerName: req.user.fullName, farmerId: product.farmerId,
    productId: product._id, cropName: product.cropName, requestedQty, unit: product.unit, expectedHarvestDate,
  });
  await Notification.create({ userId: product.farmerId, type: "booking", message: `${req.user.fullName} requested an advance booking for ${product.cropName}.`, relatedId: booking._id });
  return res.status(201).json(booking);
});

router.get("/bookings", authenticate, async (req, res) => {
  const filter = req.user.role === "farmer" ? { farmerId: req.user._id } : { customerId: req.user._id };
  return res.json(await AdvanceBooking.find(filter).sort({ createdAt: -1 }).lean());
});

router.patch("/bookings/:id", authenticate, requireRole("farmer"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid booking id." });
  if (!["Approved", "Declined"].includes(req.body.status)) {
    return res.status(400).json({ message: "Booking status must be Approved or Declined." });
  }
  const booking = await AdvanceBooking.findOneAndUpdate(
    { _id: req.params.id, farmerId: req.user._id, status: "Pending" },
    { $set: { status: req.body.status } },
    { new: true, runValidators: true },
  );
  if (!booking) return res.status(404).json({ message: "Pending booking not found." });
  await Notification.create({
    userId: booking.customerId, type: "booking",
    message: `Your ${booking.cropName} advance booking was ${booking.status.toLowerCase()}.`,
    relatedId: booking._id,
  });
  return res.json(booking);
});

router.get("/notifications", authenticate, async (req, res) => {
  return res.json(await Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(50).lean());
});

router.get("/seller/payment-details", authenticate, requireRole("farmer"), async (req, res) => {
  return res.json(req.user.paymentDetails || {});
});

router.put("/seller/payment-details", authenticate, requireRole("farmer"), imageUpload.single("paymentQr"), async (req, res) => {
  let submittedMethods = req.body.enabledMethods;
  if (typeof submittedMethods === "string") {
    try {
      submittedMethods = JSON.parse(submittedMethods);
    } catch {
      return res.status(400).json({ message: "enabledMethods must be a valid list." });
    }
  }
  const methods = submittedMethods ?? [];
  if (!Array.isArray(methods) || methods.some((method) => !["upi", "cash_on_delivery"].includes(method))) {
    return res.status(400).json({ message: "Choose only UPI or cash on delivery as a payment method." });
  }
  const paymentDetails = {
    accountHolder: String(req.body.accountHolder || "").trim(),
    bankAccount: String(req.body.bankAccount || "").trim(),
    ifscCode: String(req.body.ifscCode || "").trim().toUpperCase(),
    upiId: String(req.body.upiId || "").trim().toLowerCase(),
    enabledMethods: methods,
  };
  if (methods.includes("upi") && !/^[a-z0-9._-]{2,256}@[a-z0-9.-]{2,64}$/i.test(paymentDetails.upiId)) {
    return res.status(400).json({ message: "Enter a valid UPI ID before enabling UPI payments." });
  }
  if (req.file) paymentDetails.qrCodeBase64 = imageDataUrl(req.file);
  if (req.body.removeQrCode === "true") paymentDetails.qrCodeBase64 = "";
  req.user.paymentDetails = { ...req.user.paymentDetails?.toObject?.(), ...paymentDetails };
  await req.user.save();
  return res.json(req.user.paymentDetails);
});

router.get("/seller/payment-details/:farmerId", authenticate, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.farmerId)) return res.status(400).json({ message: "Invalid seller id." });
  const farmer = await User.findOne({ _id: req.params.farmerId, role: "farmer" }).select("farmName fullName paymentDetails");
  if (!farmer) return res.status(404).json({ message: "Seller not found." });
  return res.json({ farmName: farmer.farmName || farmer.fullName, paymentDetails: farmer.paymentDetails });
});

export default router;
