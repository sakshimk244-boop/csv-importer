import Papa from "papaparse";
import { RawRow } from "@/types/crm";

export interface ClientParsedCsv {
  columns: string[];
  rows: RawRow[];
}

/**
 * Parses a CSV file entirely client-side so the preview step (Step 2)
 * never touches the backend or triggers any AI processing.
 */
export function parseCsvFile(file: File): Promise<ClientParsedCsv> {
  return new Promise((resolve, reject) => {
    Papa.parse<RawRow>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: (results) => {
        if (results.errors.length > 0 && results.data.length === 0) {
          reject(new Error(results.errors[0].message));
          return;
        }
        const columns = results.meta.fields || [];
        resolve({ columns, rows: results.data });
      },
      error: (err) => reject(err),
    });
  });
}
