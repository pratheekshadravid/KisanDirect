import { Router } from "express";
import { GoogleGenAI } from "@google/genai";
import Product from "../models/Product.js";
import { imageUpload } from "../middleware/upload.js";

const router = Router();
const languageNames = new Set(["English", "Kannada", "Hindi"]);

router.post("/assist", imageUpload.single("cropImage"), async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ message: "AI assistant is unavailable until GEMINI_API_KEY is configured." });
  const message = String(req.body.message || "").trim();
  if (!message && !req.file) return res.status(400).json({ message: "Enter a question or attach a crop image." });
  const role = ["farmer", "customer"].includes(req.body.role) ? req.body.role : req.user?.role || "customer";
  const language = languageNames.has(req.body.language) ? req.body.language : "English";
  let history = [];
  try {
    const parsed = req.body.history ? JSON.parse(req.body.history) : [];
    if (!Array.isArray(parsed)) return res.status(400).json({ message: "History must be a list of chat turns." });
    history = parsed.slice(-20).filter((turn) => ["user", "model"].includes(turn.role) && Array.isArray(turn.parts))
      .map((turn) => ({ role: turn.role, parts: turn.parts.filter((part) => typeof part.text === "string").slice(0, 1) }))
      .filter((turn) => turn.parts.length);
  } catch {
    return res.status(400).json({ message: "Chat history must be valid JSON." });
  }

  const products = await Product.find({ isSoldOut: false })
    .select("farmerName farmLocation cropName availableQty unit pricePerUnit marketRefPrice bulkDiscountStart bulkDiscountPercent")
    .limit(150).lean();
  const liveListings = products.map((product) => ({
    farmer: product.farmerName, location: product.farmLocation, crop: product.cropName,
    quantity: product.availableQty, unit: product.unit, price: product.pricePerUnit,
    farmerMarketReference: product.marketRefPrice, bulkDiscountStart: product.bulkDiscountStart,
    bulkDiscountPercent: product.bulkDiscountPercent,
  }));
  const roleContext = role === "farmer"
    ? "Help with crop symptom triage, prudent organic and chemical options, listing descriptions, and farm-gate pricing. For crop treatments, state uncertainty, recommend local agricultural extension advice for serious disease, and avoid unsafe dosage claims when details are missing."
    : "Recommend only available listings below, explain bulk savings accurately, suggest recipes from available produce, and explain traceability. Never imply that market references are independently verified.";
  const systemInstruction = `You are KisanDirect's helpful agriculture and marketplace assistant. Reply only in ${language}. The signed-in user is a ${role}. ${roleContext}\nCurrent available listings (live database snapshot): ${JSON.stringify(liveListings)}`;
  const contents = [...history, {
    role: "user",
    parts: [
      ...(message ? [{ text: message }] : [{ text: "Please examine this crop image and help diagnose what you observe." }]),
      ...(req.file ? [{ inlineData: { mimeType: req.file.mimetype, data: req.file.buffer.toString("base64") } }] : []),
    ],
  }];
  const ai = new GoogleGenAI({ apiKey });
  const result = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents,
    config: { systemInstruction },
  });
  const text = result.text;
  if (!text) return res.status(502).json({ message: "AI returned an empty response. Please try again." });
  return res.json({ text, language });
});

export default router;
