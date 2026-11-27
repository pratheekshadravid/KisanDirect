import { Router } from "express";
import SupportReport from "../models/SupportReport.js";

const router = Router();

router.post("/report", async (req, res) => {
  const { role, issueCategory, description, contactInfo } = req.body;
  if (!["farmer", "customer"].includes(role) || !issueCategory?.trim() || !description?.trim() || !contactInfo?.trim()) {
    return res.status(400).json({ message: "Role, issue category, description, and contact information are required." });
  }
  const report = await SupportReport.create({ role, issueCategory, description, contactInfo });
  return res.status(201).json({ message: "Your report has been submitted.", reportId: report.id });
});

export default router;
