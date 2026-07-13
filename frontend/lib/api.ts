import { ExtractionSummary, RawRow } from "@/types/crm";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000";

/**
 * Sends confirmed rows to the backend for AI-powered CRM field extraction.
 * This is the ONLY network call that triggers AI processing, and it only
 * fires after the user clicks "Confirm Import".
 */
export async function extractCrmRecords(rows: RawRow[]): Promise<ExtractionSummary> {
  const response = await fetch(`${API_BASE}/api/extract`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rows }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Extraction failed with status ${response.status}`);
  }

  return response.json();
}
