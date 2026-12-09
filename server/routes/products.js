import { Router } from "express";
import mongoose from "mongoose";
import Product from "../models/Product.js";
import ProductReview from "../models/ProductReview.js";
import User from "../models/User.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { imageDataUrl, imageUpload } from "../middleware/upload.js";

const router = Router();
const editableFields = [
  "cropName", "farmLocation", "availableQty", "unit", "minOrderQty", "pricePerUnit",
  "marketRefPrice", "bulkDiscountStart", "bulkDiscountPercent", "harvestDate", "imageUrl", "isSoldOut", "category",
];
let stockBaselineMigration;

async function initializeStockBaselines() {
  if (!stockBaselineMigration) {
    stockBaselineMigration = Product.updateMany(
      { $or: [{ initialQty: { $exists: false } }, { initialQty: null }] },
      [{ $set: { initialQty: "$availableQty" } }],
    ).catch((error) => {
      stockBaselineMigration = null;
      throw error;
    });
  }
  await stockBaselineMigration;
}

router.get("/", async (req, res) => {
  await initializeStockBaselines();
  const filter = {};
  if (req.query.includeSoldOut !== "true") filter.isSoldOut = false;
  if (req.query.farmerId && mongoose.isValidObjectId(req.query.farmerId)) filter.farmerId = req.query.farmerId;
  if (req.query.search) {
    const escaped = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = ["cropName", "farmLocation", "farmerName", "category"].map((key) => ({ [key]: { $regex: escaped, $options: "i" } }));
  }
  if (req.query.category) filter.category = String(req.query.category);
  let products = await Product.find(filter).sort({ createdAt: -1 }).populate("farmerId", "rating reviewCount").lean();
  const reviews = products.length
    ? await ProductReview.aggregate([
      { $match: { productId: { $in: products.map((product) => product._id) } } },
      { $group: { _id: "$productId", ratingAverage: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
    ])
    : [];
  const reviewMap = new Map(reviews.map((review) => [String(review._id), review]));
  products = products.map((product) => ({
    ...product,
    ratingAverage: reviewMap.get(String(product._id))?.ratingAverage || 0,
    reviewCount: reviewMap.get(String(product._id))?.reviewCount || 0,
  }));
  if (Number.isFinite(Number(req.query.lat)) && Number.isFinite(Number(req.query.lng))) {
    const farmerIds = [...new Set(products.map((product) => String(product.farmerId?._id || product.farmerId)))];
    const farmers = await User.find({ _id: { $in: farmerIds } }).select("location").lean();
    const locations = new Map(farmers.map((farmer) => [String(farmer._id), farmer.location]));
    const radians = (value) => value * Math.PI / 180;
    const distance = (location) => {
      if (!Number.isFinite(location?.lat) || !Number.isFinite(location?.lng)) return Number.POSITIVE_INFINITY;
      const dLat = radians(location.lat - Number(req.query.lat));
      const dLng = radians(location.lng - Number(req.query.lng));
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(Number(req.query.lat))) * Math.cos(radians(location.lat)) * Math.sin(dLng / 2) ** 2;
      return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };
    products = products.sort((a, b) => distance(locations.get(String(a.farmerId?._id || a.farmerId))) - distance(locations.get(String(b.farmerId?._id || b.farmerId))));
  }
  return res.json(products);
});

router.post("/", authenticate, requireRole("farmer"), imageUpload.single("cropImage"), async (req, res) => {
  const body = req.body;
  const cropName = String(body.cropName || "").trim();
  const availableQty = Number(body.availableQty);
  const pricePerUnit = Number(body.pricePerUnit);
  if (!cropName || !Number.isFinite(availableQty) || availableQty <= 0 || !Number.isFinite(pricePerUnit) || pricePerUnit < 0) {
    return res.status(400).json({ message: "Provide a crop name, positive quantity, and valid price." });
  }
  const product = await Product.create({
    farmerId: req.user._id,
    farmerName: req.user.farmName || req.user.fullName,
    farmLocation: body.farmLocation || [req.user.location?.district, req.user.location?.state].filter(Boolean).join(", "),
    cropName, category: body.category || "Other", availableQty, initialQty: availableQty, unit: body.unit || "kg",
    minOrderQty: Number(body.minOrderQty || 1), pricePerUnit,
    marketRefPrice: Number(body.marketRefPrice || 0), bulkDiscountStart: Number(body.bulkDiscountStart || 0),
    bulkDiscountPercent: Number(body.bulkDiscountPercent || 0), harvestDate: body.harvestDate || undefined,
    imageUrl: req.file ? imageDataUrl(req.file) : String(body.imageUrl || ""),
  });
  return res.status(201).json(product);
});

router.patch("/:id", authenticate, requireRole("farmer"), imageUpload.single("cropImage"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid product id." });
  const update = {};
  for (const key of editableFields) {
    if (Object.hasOwn(req.body, key)) update[key] = req.body[key];
  }
  for (const key of ["availableQty", "minOrderQty", "pricePerUnit", "marketRefPrice", "bulkDiscountStart", "bulkDiscountPercent"]) {
    if (Object.hasOwn(update, key)) update[key] = Number(update[key]);
  }
  if (Object.hasOwn(update, "availableQty")) {
    update.initialQty = update.availableQty;
    if (update.availableQty > 0) update.isSoldOut = false;
  }
  if (req.file) update.imageUrl = imageDataUrl(req.file);
  const product = await Product.findOneAndUpdate({ _id: req.params.id, farmerId: req.user._id }, update, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ message: "Listing not found." });
  return res.json(product);
});

router.delete("/:id", authenticate, requireRole("farmer"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid product id." });
  const product = await Product.findOneAndDelete({ _id: req.params.id, farmerId: req.user._id });
  if (!product) return res.status(404).json({ message: "Listing not found." });
  return res.json({ message: "Listing deleted." });
});

export default router;
