import app from "./app.js";
import { connectToDatabase } from "./database.js";

async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24) {
    throw new Error("JWT_SECRET must be configured with at least 24 characters.");
  }
  if (process.env.NODE_ENV === "production" && !process.env.CLIENT_ORIGIN) {
    throw new Error("CLIENT_ORIGIN must be explicitly configured in production.");
  }
  await connectToDatabase();
  const port = Number(process.env.PORT || 5000);
  app.listen(port, () => console.info(`KisanDirect API listening on http://localhost:${port}`));
}

startServer().catch((error) => {
  console.error("[KisanDirect startup failed]", error.message);
  process.exitCode = 1;
});
