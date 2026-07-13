import { Router } from "express";
import multer from "multer";
import { parseCsv } from "../services/csvParser";
import { asyncHandler, AppError } from "../middleware/error";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (_req, file, cb) => {
    const isCsv =
      file.mimetype === "text/csv" ||
      file.mimetype === "application/vnd.ms-excel" ||
      file.originalname.toLowerCase().endsWith(".csv");
    if (!isCsv) {
      return cb(new AppError("Only .csv files are accepted") as any);
    }
    cb(null, true);
  },
});

/**
 * POST /api/upload
 * Accepts a CSV file, parses it, and returns the raw rows + detected
 * columns for client-side preview. No AI processing happens here.
 */
router.post(
  "/",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new AppError("No file uploaded. Attach a file under field name 'file'.");
    }

    const csvText = req.file.buffer.toString("utf-8");
    const { columns, rows } = parseCsv(csvText);

    res.json({
      fileName: req.file.originalname,
      columns,
      rowCount: rows.length,
      rows,
    });
  })
);

export default router;
