"use client";

import { useState } from "react";
import FileUpload from "@/components/FileUpload";
import CsvPreviewTable from "@/components/CsvPreviewTable";
import ResultsTable from "@/components/ResultsTable";
import { parseCsvFile } from "@/lib/csvParse";
import { extractCrmRecords } from "@/lib/api";
import { ExtractionSummary, RawRow } from "@/types/crm";

type Step = "upload" | "preview" | "processing" | "results";

export default function Home() {
  const [step, setStep] = useState<Step>("upload");
  const [dark, setDark] = useState(false);
  const [fileName, setFileName] = useState("");
  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<RawRow[]>([]);
  const [summary, setSummary] = useState<ExtractionSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [progressMsg, setProgressMsg] = useState("");

  async function handleFileSelected(file: File) {
    setError(null);
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please upload a valid .csv file.");
      return;
    }
    setIsParsing(true);
    try {
      const parsed = await parseCsvFile(file);
      if (parsed.rows.length === 0) {
        throw new Error("This CSV has no data rows.");
      }
      setFileName(file.name);
      setColumns(parsed.columns);
      setRows(parsed.rows);
      setStep("preview");
    } catch (err: any) {
      setError(err.message || "Could not parse this CSV file.");
    } finally {
      setIsParsing(false);
    }
  }

  async function handleConfirm() {
    setStep("processing");
    setError(null);
    setProgressMsg(`Sending ${rows.length} rows to AI for CRM field mapping…`);
    try {
      const result = await extractCrmRecords(rows);
      setSummary(result);
      setStep("results");
    } catch (err: any) {
      setError(err.message || "AI extraction failed.");
      setStep("preview");
    }
  }

  function handleRetryExtraction() {
    handleConfirm();
  }

  function handleReset() {
    setStep("upload");
    setFileName("");
    setColumns([]);
    setRows([]);
    setSummary(null);
    setError(null);
  }

  return (
    <div className={dark ? "dark" : ""}>
      <main className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
          <header className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">GrowEasy CSV Importer</h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Upload any lead CSV — AI maps it to your CRM format automatically.
              </p>
            </div>
            <button
              onClick={() => setDark((d) => !d)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle dark mode"
            >
              {dark ? "☀️ Light" : "🌙 Dark"}
            </button>
          </header>

          <Stepper step={step} />

          <div className="mt-8">
            {step === "upload" && (
              <FileUpload onFileSelected={handleFileSelected} isLoading={isParsing} error={error} />
            )}

            {step === "preview" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{fileName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {rows.length} rows · {columns.length} columns detected
                    </p>
                  </div>
                  <button
                    onClick={handleReset}
                    className="text-sm font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  >
                    Upload a different file
                  </button>
                </div>

                <CsvPreviewTable columns={columns} rows={rows} />

                {error && (
                  <p className="text-sm text-rose-600 dark:text-rose-400" role="alert">
                    {error}
                  </p>
                )}

                <div className="flex justify-end gap-3">
                  <button
                    onClick={handleReset}
                    className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirm}
                    className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Confirm Import
                  </button>
                </div>
              </div>
            )}

            {step === "processing" && (
              <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 p-16 text-center">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
                <p className="text-sm font-medium">{progressMsg}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Rows are processed in batches — this may take a moment for large files.
                </p>
              </div>
            )}

            {step === "results" && summary && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Import results for {fileName}</p>
                  <div className="flex gap-3">
                    {summary.batchesFailed > 0 && (
                      <button
                        onClick={handleRetryExtraction}
                        className="text-sm font-medium text-amber-600 hover:text-amber-700 dark:text-amber-400"
                      >
                        Retry failed batches
                      </button>
                    )}
                    <button
                      onClick={handleReset}
                      className="text-sm font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                    >
                      Import another file
                    </button>
                  </div>
                </div>
                <ResultsTable summary={summary} />
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  const steps: { key: Step; label: string }[] = [
    { key: "upload", label: "1. Upload" },
    { key: "preview", label: "2. Preview" },
    { key: "processing", label: "3. Confirm" },
    { key: "results", label: "4. Result" },
  ];
  const order: Step[] = ["upload", "preview", "processing", "results"];
  const currentIndex = order.indexOf(step);

  return (
    <div className="flex items-center gap-2">
      {steps.map((s, i) => (
        <div key={s.key} className="flex flex-1 items-center gap-2">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
              i <= currentIndex
                ? "bg-indigo-600 text-white"
                : "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-500"
            }`}
          >
            {i + 1}
          </div>
          <span
            className={`hidden text-xs font-medium sm:block ${
              i <= currentIndex ? "text-slate-700 dark:text-slate-200" : "text-slate-400 dark:text-slate-600"
            }`}
          >
            {s.label.slice(3)}
          </span>
          {i < steps.length - 1 && (
            <div
              className={`h-0.5 flex-1 ${
                i < currentIndex ? "bg-indigo-600" : "bg-slate-200 dark:bg-slate-800"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
