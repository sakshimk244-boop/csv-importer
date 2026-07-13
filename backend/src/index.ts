import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import uploadRouter from "./routes/upload";
import extractRouter from "./routes/extract";
import { errorHandler, notFoundHandler } from "./middleware/error";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json({ limit: "10mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", model: process.env.AI_MODEL || "claude-sonnet-4-5" });
});

app.use("/api/upload", uploadRouter);
app.use("/api/extract", extractRouter);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`CSV Importer backend listening on http://localhost:${PORT}`);
});
