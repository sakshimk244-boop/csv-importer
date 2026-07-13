import { Router } from "express";
import { extractCrmRecords } from "../services/aiExtraction";
import { asyncHandler, AppError } from "../middleware/error";
import { RawRow } from "../types/crm";

const router = Router();

/**
 * POST /api/extract
 * Body: { rows: RawRow[] }
 * Only called after the user confirms the import in the UI.
 * Batches rows to the AI model and returns structured CRM JSON.
 */
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const rows: RawRow[] = req.body?.rows;

    if (!Array.isArray(rows) || rows.length === 0) {
      throw new AppError("Request body must include a non-empty 'rows' array.");
    }
    if (rows.length > 5000) {
      throw new AppError("Maximum 5000 rows per import. Split the file and retry.");
    }

    const summary = await extractCrmRecords(rows);
    res.json(summary);
  })
);

export default router;
