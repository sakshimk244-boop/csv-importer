import { parse } from "csv-parse/sync";
import { RawRow } from "../types/crm";

export interface ParsedCsv {
  columns: string[];
  rows: RawRow[];
}

/**
 * Parses raw CSV text into row objects keyed by header column name.
 * Does NOT assume any fixed column names - whatever headers exist
 * in the file become the object keys, to be resolved later by the
 * AI mapping step.
 */
export function parseCsv(csvText: string): ParsedCsv {
  if (!csvText || !csvText.trim()) {
    throw new Error("CSV file is empty");
  }

  let records: RawRow[];
  try {
    records = parse(csvText, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      bom: true,
    }) as RawRow[];
  } catch (err: any) {
    throw new Error(`Failed to parse CSV: ${err.message}`);
  }

  if (records.length === 0) {
    throw new Error("CSV contains no data rows");
  }

  const columns = Object.keys(records[0]);

  return { columns, rows: records };
}
