import app from "../server/app.js";
import { connectToDatabase } from "../server/database.js";

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
    return res.status(500).json({
      code: "JWT_SECRET_NOT_CONFIGURED",
      message: "JWT_SECRET must be configured with at least 24 characters.",
    });
  }
  if (!process.env.CLIENT_ORIGIN) {
    return res.status(500).json({
      code: "CLIENT_ORIGIN_NOT_CONFIGURED",
      message: "CLIENT_ORIGIN must be configured for the deployed application.",
    });
  }
  try {
    await connectToDatabase();
  } catch (error) {
    console.error("[KisanDirect database connection failed]", error.message);
    return res.status(503).json({
      code: "DATABASE_UNAVAILABLE",
      message: "The API database is unavailable. Check MONGO_URI and database network access.",
    });
  }
  return app(req, res);
}
