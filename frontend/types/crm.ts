export const CRM_FIELDS = [
  "created_at",
  "name",
  "email",
  "country_code",
  "mobile_without_country_code",
  "company",
  "city",
  "state",
  "country",
  "lead_owner",
  "crm_status",
  "crm_note",
  "data_source",
  "possession_time",
  "description",
] as const;

export type CrmField = (typeof CRM_FIELDS)[number];

export interface CrmRecord {
  created_at: string;
  name: string;
  email: string;
  country_code: string;
  mobile_without_country_code: string;
  company: string;
  city: string;
  state: string;
  country: string;
  lead_owner: string;
  crm_status: string;
  crm_note: string;
  data_source: string;
  possession_time: string;
  description: string;
}

export interface RawRow {
  [column: string]: string;
}

export interface UploadResponse {
  fileName: string;
  columns: string[];
  rowCount: number;
  rows: RawRow[];
}

export interface ExtractionSummary {
  totalRecords: number;
  totalImported: number;
  totalSkipped: number;
  imported: CrmRecord[];
  skipped: { sourceRowIndex: number; reason: string; raw: RawRow }[];
  batchesProcessed: number;
  batchesFailed: number;
}
