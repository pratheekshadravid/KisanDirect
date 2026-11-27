import mongoose from "mongoose";

const supportReportSchema = new mongoose.Schema({
  role: { type: String, enum: ["farmer", "customer"], required: true },
  issueCategory: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  contactInfo: { type: String, required: true, trim: true, maxlength: 200 },
  status: { type: String, enum: ["Open", "In Progress", "Resolved"], default: "Open" },
}, { timestamps: true, versionKey: false });

export default mongoose.models.SupportReport || mongoose.model("SupportReport", supportReportSchema);
