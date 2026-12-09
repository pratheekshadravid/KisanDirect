import { Router } from "express";
import mongoose from "mongoose";
import Product from "../models/Product.js";
import Order from "../models/Order.js";
import ProductReview from "../models/ProductReview.js";
import AdvanceBooking from "../models/AdvanceBooking.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { imageDataUrl, imageUpload } from "../middleware/upload.js";
import { canCancelOrder, dateIsAtLeastDaysAhead, validDateOnly } from "../utils/orderPolicy.js";

const router = Router();

const orderStatuses = ["Pending", "Confirmed", "Packed", "On the way", "Delivered", "Cancelled", "Rejected"];
const allowedStatusChanges = {
  Pending: ["Confirmed", "Packed"],
  Confirmed: ["Packed"],
  Packed: ["On the way"],
  "On the way": ["Delivered"],
};

router.post("/orders", authenticate, requireRole("customer"), async (req, res) => {
  const requested = Array.isArray(req.body.items) ? req.body.items : [];
  const paymentMethod = String(req.body.paymentMethod || "");
  const deliveryAddress = String(req.body.deliveryAddress || "").trim();
  const deliveryPincode = String(req.body.deliveryPincode || "").trim();
  if (!requested.length) return res.status(400).json({ message: "Add at least one product to your order." });
  if (!deliveryAddress || deliveryAddress.length > 300) {
    return res.status(400).json({ message: "Enter a delivery address of 1 to 300 characters." });
  }
  if (!/^[0-9]{6}$/.test(deliveryPincode)) {
    return res.status(400).json({ message: "Enter a valid 6-digit delivery pincode." });
  }
  if (req.body.policyAccepted !== true) {
    return res.status(400).json({ message: "Confirm the order and cancellation policy before placing an order." });
  }
  if (!["upi", "cash_on_delivery"].includes(paymentMethod)) {
    return res.status(400).json({ message: "Choose a payment method enabled by the seller." });
  }
  const normalizedItems = new Map();
  for (const item of requested) {
    if (!mongoose.isValidObjectId(item.productId) || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0) {
      return res.status(400).json({ message: "Each order item needs a valid product and positive quantity." });
    }
    const key = String(item.productId);
    normalizedItems.set(key, (normalizedItems.get(key) || 0) + Number(item.quantity));
  }
  const normalized = [...normalizedItems].map(([productId, quantity]) => ({ productId, quantity }));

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
      if (!groups.has(key)) groups.set(key, { farmerId: product.farmerId, items: [], subtotal: 0, discountTotal: 0, bulkOrder: false });
      const group = groups.get(key);
      group.items.push({
        productId: product._id, cropName: product.cropName, quantity, unit: product.unit,
        pricePerUnit: product.pricePerUnit, discountApplied,
      });
      group.subtotal += subtotal;
      group.discountTotal += discountTotal;
      if (product.bulkDiscountStart > 0 && quantity >= product.bulkDiscountStart) group.bulkOrder = true;
      if (product.availableQty === 0) {
        await Product.updateOne({ _id: product._id }, { $set: { isSoldOut: true } });
      }
    }
    if (groups.size !== 1) {
      throw Object.assign(new Error("Place an order with one farmer at a time."), { status: 400 });
    }
    const expectedDeliveryDate = req.body.expectedDeliveryDate || "";
    const group = [...groups.values()][0];
    if (group.bulkOrder && !dateIsAtLeastDaysAhead(expectedDeliveryDate, 3)) {
      throw Object.assign(new Error("Bulk orders need a delivery date at least 3 days from today."), { status: 400 });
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
        customerId: req.user._id,
        customerName: req.user.fullName,
        customerPhone: req.user.phone,
        customerVillage: req.user.location?.district || "",
        customerAddress: deliveryAddress,
        customerPincode: deliveryPincode,
        ...group,
        grandTotal: group.subtotal - group.discountTotal, paymentMethod,
        expectedDeliveryDate: expectedDeliveryDate || undefined,
        policyAcceptedAt: new Date(),
        statusHistory: [{ status: "Pending", changedBy: req.user._id, changedAt: new Date() }],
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
  let query = Order.find(filter).sort({ createdAt: -1 });
  query = req.user.role === "farmer"
    ? query.populate("customerId", "fullName phone location deliveryAddress")
    : query.populate("farmerId", "farmName fullName");
  const orders = await query.lean();
  const reviews = req.user.role === "customer" && orders.length
    ? await ProductReview.find({ customerId: req.user._id, orderId: { $in: orders.map((order) => order._id) } }).lean()
    : [];
  const reviewsByOrder = new Map();
  for (const review of reviews) {
    const key = String(review.orderId);
    reviewsByOrder.set(key, [...(reviewsByOrder.get(key) || []), review]);
  }
  const now = new Date();
  for (const order of orders) {
    if (req.user.role === "customer") {
      order.reviews = reviewsByOrder.get(String(order._id)) || [];
      order.canCancel = canCancelOrder(order, now);
    }
    if (!order.statusHistory?.length) {
      order.statusHistory = [{ status: order.status, changedAt: order.createdAt }];
    }
  }
  return res.json(orders);
});

router.patch("/orders/:id/status", authenticate, requireRole("farmer"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id." });
  const order = await Order.findOne({ _id: req.params.id, farmerId: req.user._id });
  if (!order) return res.status(404).json({ message: "Order not found." });
  const nextStatus = String(req.body.status || "");
  if (!orderStatuses.includes(nextStatus) || !allowedStatusChanges[order.status]?.includes(nextStatus)) {
    return res.status(409).json({ message: `Order status cannot move from ${order.status} to ${nextStatus || "that status"}.` });
  }
  const changedAt = new Date();
  const updatedOrder = await Order.findOneAndUpdate(
    { _id: order._id, farmerId: req.user._id, status: order.status },
    {
      $set: { status: nextStatus },
      $push: { statusHistory: { status: nextStatus, changedBy: req.user._id, changedAt } },
    },
    { new: true, runValidators: true },
  );
  if (!updatedOrder) return res.status(409).json({ message: "The order status changed. Refresh and try again." });
  await Notification.create({
    userId: order.customerId,
    type: "order",
    message: `Your ${order.items.map((item) => item.cropName).join(", ")} order is now ${nextStatus.toLowerCase()}.`,
    relatedId: order._id,
  });
  return res.json(updatedOrder);
});

router.post("/orders/:id/reject", authenticate, requireRole("farmer"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id." });
  const reason = String(req.body.reason || "").trim();
  if (reason.length < 3 || reason.length > 500) {
    return res.status(400).json({ message: "Provide a rejection reason between 3 and 500 characters." });
  }
  const order = await Order.findOne({
    _id: req.params.id,
    farmerId: req.user._id,
    status: { $in: ["Pending", "Confirmed"] },
  });
  if (!order) return res.status(409).json({ message: "Only pending or confirmed orders can be rejected." });
  const changedAt = new Date();
  const rejectedOrder = await Order.findOneAndUpdate(
    { _id: order._id, farmerId: req.user._id, status: order.status },
    {
      $set: { status: "Rejected", rejectionReason: reason },
      $push: { statusHistory: { status: "Rejected", changedBy: req.user._id, changedAt } },
    },
    { new: true, runValidators: true },
  );
  if (!rejectedOrder) return res.status(409).json({ message: "The order status changed. Refresh and try again." });
  await Promise.all(order.items.map((item) => Product.updateOne(
    { _id: item.productId },
    { $inc: { availableQty: item.quantity }, $set: { isSoldOut: false } },
  )));
  await Notification.create({
    userId: order.customerId,
    type: "order",
    message: `Your ${order.items.map((item) => item.cropName).join(", ")} order was rejected. Reason: ${reason}`,
    relatedId: order._id,
  });
  return res.json(rejectedOrder);
});

router.post("/orders/:id/cancel", authenticate, requireRole("customer"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid order id." });
  const order = await Order.findOne({ _id: req.params.id, customerId: req.user._id });
  if (!order) return res.status(404).json({ message: "Order not found." });
  if (!canCancelOrder(order)) {
    return res.status(409).json({ message: "This order is no longer within its cancellation window." });
  }
  const changedAt = new Date();
  const cancelledOrder = await Order.findOneAndUpdate(
    { _id: order._id, customerId: req.user._id, status: { $in: ["Pending", "Confirmed"] } },
    {
      $set: { status: "Cancelled", cancelledAt: changedAt },
      $push: { statusHistory: { status: "Cancelled", changedBy: req.user._id, changedAt } },
    },
    { new: true, runValidators: true },
  );
  if (!cancelledOrder) return res.status(409).json({ message: "The order status changed and it can no longer be cancelled." });
  await Promise.all(order.items.map((item) => Product.updateOne(
    { _id: item.productId },
    { $inc: { availableQty: item.quantity }, $set: { isSoldOut: false } },
  )));
  await Notification.create({
    userId: order.farmerId,
    type: "order",
    message: `${req.user.fullName} cancelled an order.`,
    relatedId: order._id,
  });
  return res.json(cancelledOrder);
});

router.post("/orders/:id/reviews", authenticate, requireRole("customer"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.body.productId)) {
    return res.status(400).json({ message: "Provide a valid order and product." });
  }
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length > 500) {
    return res.status(400).json({ message: "Choose a rating from 1 to 5 and keep comments under 500 characters." });
  }
  const order = await Order.findOne({
    _id: req.params.id,
    customerId: req.user._id,
    status: "Delivered",
    "items.productId": req.body.productId,
  });
  if (!order) return res.status(409).json({ message: "You can rate an item after its order is delivered." });
  try {
    const review = await ProductReview.create({
      productId: req.body.productId,
      orderId: order._id,
      customerId: req.user._id,
      rating,
      comment,
    });
    return res.status(201).json(review);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "You have already rated this item in this order." });
    throw error;
  }
});

router.post("/bookings", authenticate, requireRole("customer"), async (req, res) => {
  const { productId, requestedQty, expectedHarvestDate } = req.body;
  if (!mongoose.isValidObjectId(productId) || !Number.isFinite(Number(requestedQty)) || Number(requestedQty) <= 0 || !validDateOnly(expectedHarvestDate)) {
    return res.status(400).json({ message: "Provide a product, positive quantity, and expected harvest date." });
  }
  if (!dateIsAtLeastDaysAhead(expectedHarvestDate, 14)) {
    return res.status(400).json({ message: "Advance booking dates must be at least 14 days from today." });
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
