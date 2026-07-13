import {
  CRM_FIELDS,
  CRM_STATUS_VALUES,
  DATA_SOURCE_VALUES,
  CrmRecord,
  ExtractionSummary,
  RawRow,
} from "../types/crm";

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.AI_MODEL || "claude-sonnet-4-5";
const BATCH_SIZE = Number(process.env.AI_BATCH_SIZE || 25);
const MAX_RETRIES = Number(process.env.AI_MAX_RETRIES || 2);

/**
 * The system prompt encodes every business rule from the assignment spec
 * as an explicit, unambiguous instruction, and forces strict JSON output
 * so the response can be parsed deterministically.
 */
function buildSystemPrompt(): string {
  return `You are a data-mapping engine for a real-estate CRM called GrowEasy.

You will be given a JSON array of raw lead rows extracted from an arbitrary CSV
file (Facebook Lead Ads exports, Google Ads exports, Excel exports, real-estate
CRM exports, sales reports, marketing agency sheets, manually built spreadsheets,
etc). Column names, order, and casing vary between files and are NOT fixed.

Your job: for EACH input row, decide whether it can become a valid CRM lead
record, and if so, map its data into the following GrowEasy CRM fields:

${CRM_FIELDS.map((f) => `- ${f}`).join("\n")}

FIELD MAPPING RULES
1. Look at column names AND cell values to infer meaning. Column names may be
   abbreviated, differently-cased, in another language, or misleading. Infer
   from context (e.g. a column with values like "9876543210" is likely a phone
   number even if named "contact").
2. "name": combine first/last name fields if separate. Trim whitespace.
3. "email": use the FIRST valid email you find for that row. If MORE than one
   email address appears anywhere in the row, append the remaining ones into
   crm_note in the form "Additional email: <email>".
4. "mobile_without_country_code": the phone number WITHOUT its country code.
   "country_code": the phone country code including the leading "+" (e.g. "+91").
   If a phone number includes a country code, split it out. If no country code
   is present, make your best guess based on other location fields in the row,
   otherwise leave country_code blank.
   If MORE than one phone number appears anywhere in the row, use the first as
   mobile_without_country_code and append the rest into crm_note in the form
   "Additional phone: <number>".
5. "crm_status": choose EXACTLY ONE of: ${CRM_STATUS_VALUES.join(", ")}.
   Infer from any status/stage/disposition column. If nothing indicates status
   with reasonable confidence, leave it as an empty string "". Never invent a
   value outside this list.
6. "data_source": choose EXACTLY ONE of: ${DATA_SOURCE_VALUES.join(", ")}.
   Infer from a source/campaign/project column. If nothing matches confidently,
   leave it as an empty string "". Never invent a value outside this list.
7. "crm_note": use for remarks, follow-up notes, extra comments, extra phone
   numbers/emails (per rules above), and any other useful information from the
   row that doesn't fit a dedicated field. Combine multiple such pieces of info
   into one readable string separated by " | ".
8. "created_at": must be a string parsable by JavaScript's new Date(...) constructor.
   Prefer ISO-like "YYYY-MM-DD HH:mm:ss" or "YYYY-MM-DD". If no date exists in
   the row, use an empty string "" (do NOT invent a date).
9. "possession_time": only fill if the row is clearly about real-estate
   property possession/handover timing, else leave blank.
10. Any field you cannot confidently determine should be an empty string "",
    never null, never omitted from the JSON object.
11. SKIP a row entirely (do not include it in "records") if it has NEITHER a
    usable email NOR a usable mobile number anywhere in it. Instead include it
    in "skipped" with a short, specific reason (e.g. "No email or phone number
    present in row").
12. Keep every mapped value a single line with no raw newline characters
    (replace internal newlines with a space) so the record stays CSV-safe.

OUTPUT FORMAT
Respond with ONLY a single valid JSON object (no markdown fences, no prose,
no commentary before or after) of the exact shape:

{
  "records": [
    { "sourceRowIndex": <number>, ${CRM_FIELDS.map((f) => `"${f}": "<string>"`).join(", ")} }
  ],
  "skipped": [
    { "sourceRowIndex": <number>, "reason": "<string>" }
  ]
}

"sourceRowIndex" is the 0-based index of the row WITHIN THIS BATCH as given to
you in the input array (matching the "index" field on each input item). Every
input row must appear in exactly one of "records" or "skipped", never both,
never neither.`;
}

function buildUserPrompt(rows: { index: number; data: RawRow }[]): string {
  return `Map the following ${rows.length} raw CSV rows into GrowEasy CRM records
following all rules in your system prompt. Input rows:

${JSON.stringify(rows, null, 2)}`;
}

interface BatchApiResult {
  records: (Partial<CrmRecord> & { sourceRowIndex: number })[];
  skipped: { sourceRowIndex: number; reason: string }[];
}

function extractJson(text: string): BatchApiResult {
  // Models occasionally wrap JSON in markdown fences despite instructions;
  // strip defensively before parsing.
  const cleaned = text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  const jsonSlice = cleaned.slice(firstBrace, lastBrace + 1);
  return JSON.parse(jsonSlice);
}

function normalizeRecord(partial: Partial<CrmRecord>): CrmRecord {
  const record = {} as CrmRecord;
  for (const field of CRM_FIELDS) {
    const value = (partial as any)[field];
    (record as any)[field] = typeof value === "string" ? value.replace(/[\r\n]+/g, " ").trim() : "";
  }
  // Guard against the model inventing values outside allowed enums.
  if (!CRM_STATUS_VALUES.includes(record.crm_status as any)) {
    record.crm_status = "";
  }
  if (!DATA_SOURCE_VALUES.includes(record.data_source as any)) {
    record.data_source = "";
  }
  return record;
}

async function callClaude(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Add it to backend/.env (see .env.example)."
    );
  }

  const response = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 8000,
      temperature: 0,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Anthropic API error ${response.status}: ${errText}`);
  }

  const data: any = await response.json();
  const textBlock = data.content?.find((b: any) => b.type === "text");
  if (!textBlock) throw new Error("No text content returned by model");
  return textBlock.text;
}

async function processBatch(
  batch: { index: number; data: RawRow }[],
  attempt = 0
): Promise<BatchApiResult> {
  try {
    const systemPrompt = buildSystemPrompt();
    const userPrompt = buildUserPrompt(batch);
    const responseText = await callClaude(systemPrompt, userPrompt);
    const parsed = extractJson(responseText);

    if (!Array.isArray(parsed.records) || !Array.isArray(parsed.skipped)) {
      throw new Error("Malformed response shape from model");
    }
    return parsed;
  } catch (err) {
    if (attempt < MAX_RETRIES) {
      return processBatch(batch, attempt + 1);
    }
    throw err;
  }
}

/**
 * Splits rows into batches, sends each batch to Claude for field mapping,
 * retries failed batches up to MAX_RETRIES, and assembles a final summary.
 * A batch that fails on every retry has all of its rows marked as skipped
 * (with the failure reason) rather than aborting the whole import.
 */
export async function extractCrmRecords(rawRows: RawRow[]): Promise<ExtractionSummary> {
  const indexed = rawRows.map((data, index) => ({ index, data }));
  const batches: { index: number; data: RawRow }[][] = [];
  for (let i = 0; i < indexed.length; i += BATCH_SIZE) {
    batches.push(indexed.slice(i, i + BATCH_SIZE));
  }

  const imported: CrmRecord[] = [];
  const skipped: ExtractionSummary["skipped"] = [];
  let batchesFailed = 0;

  for (const batch of batches) {
    try {
      const result = await processBatch(batch);
      const seen = new Set<number>();

      for (const rec of result.records) {
        seen.add(rec.sourceRowIndex);
        imported.push(normalizeRecord(rec));
      }
      for (const skip of result.skipped) {
        seen.add(skip.sourceRowIndex);
        const original = batch.find((r) => r.index === skip.sourceRowIndex);
        skipped.push({
          sourceRowIndex: skip.sourceRowIndex,
          reason: skip.reason || "Skipped by AI mapping",
          raw: original?.data || {},
        });
      }
      // Safety net: any row the model silently dropped is still accounted for.
      for (const row of batch) {
        if (!seen.has(row.index)) {
          skipped.push({
            sourceRowIndex: row.index,
            reason: "Row missing from AI response; treated as skipped",
            raw: row.data,
          });
        }
      }
    } catch (err: any) {
      batchesFailed += 1;
      for (const row of batch) {
        skipped.push({
          sourceRowIndex: row.index,
          reason: `Batch processing failed after retries: ${err.message}`,
          raw: row.data,
        });
      }
    }
  }

  return {
    totalRecords: rawRows.length,
    totalImported: imported.length,
    totalSkipped: skipped.length,
    imported,
    skipped,
    batchesProcessed: batches.length,
    batchesFailed,
  };
}
