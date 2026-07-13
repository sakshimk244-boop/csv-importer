"use client";

import { useState } from "react";
import { CRM_FIELDS, ExtractionSummary } from "@/types/crm";

interface ResultsTableProps {
  summary: ExtractionSummary;
}

export default function ResultsTable({ summary }: ResultsTableProps) {
  const [tab, setTab] = useState<"imported" | "skipped">("imported");

  return (
    <div className="w-full">
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total Rows" value={summary.totalRecords} tone="neutral" />
        <StatCard label="Imported" value={summary.totalImported} tone="success" />
        <StatCard label="Skipped" value={summary.totalSkipped} tone="warning" />
        <StatCard
          label="Batches"
          value={`${summary.batchesProcessed - summary.batchesFailed}/${summary.batchesProcessed}`}
          tone={summary.batchesFailed > 0 ? "warning" : "neutral"}
        />
      </div>

      <div className="mb-3 flex gap-2">
        <TabButton active={tab === "imported"} onClick={() => setTab("imported")}>
          Imported ({summary.totalImported})
        </TabButton>
        <TabButton active={tab === "skipped"} onClick={() => setTab("skipped")}>
          Skipped ({summary.totalSkipped})
        </TabButton>
      </div>

      {tab === "imported" ? (
        <div className="w-full overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-[28rem]">
          <table className="min-w-full border-collapse text-sm">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800">
              <tr>
                {CRM_FIELDS.map((field) => (
                  <th
                    key={field}
                    className="px-4 py-2 text-left font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                  >
                    {field}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summary.imported.map((record, i) => (
                <tr
                  key={i}
                  className="border-t border-slate-100 dark:border-slate-800 odd:bg-white even:bg-slate-50 dark:odd:bg-slate-900 dark:even:bg-slate-900/60"
                >
                  {CRM_FIELDS.map((field) => (
                    <td key={field} className="px-4 py-2 whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {record[field] || <span className="text-slate-300 dark:text-slate-600">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
              {summary.imported.length === 0 && (
                <tr>
                  <td colSpan={CRM_FIELDS.length} className="px-4 py-6 text-center text-slate-400">
                    No records were successfully imported.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="w-full overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-[28rem]">
          <table className="min-w-full border-collapse text-sm">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-2 text-left font-semibold text-slate-700 dark:text-slate-200">Row #</th>
                <th className="px-4 py-2 text-left font-semibold text-slate-700 dark:text-slate-200">Reason</th>
                <th className="px-4 py-2 text-left font-semibold text-slate-700 dark:text-slate-200">Raw Data</th>
              </tr>
            </thead>
            <tbody>
              {summary.skipped.map((item, i) => (
                <tr
                  key={i}
                  className="border-t border-slate-100 dark:border-slate-800 odd:bg-white even:bg-slate-50 dark:odd:bg-slate-900 dark:even:bg-slate-900/60"
                >
                  <td className="px-4 py-2 text-slate-500">{item.sourceRowIndex + 1}</td>
                  <td className="px-4 py-2 text-rose-600 dark:text-rose-400">{item.reason}</td>
                  <td className="px-4 py-2 text-slate-500 max-w-md truncate">
                    {JSON.stringify(item.raw)}
                  </td>
                </tr>
              ))}
              {summary.skipped.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-slate-400">
                    Nothing was skipped — every row had an email or phone number.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: "neutral" | "success" | "warning";
}) {
  const toneClasses = {
    neutral: "text-slate-700 dark:text-slate-200",
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
  }[tone];

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${toneClasses}`}>{value}</p>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
        active
          ? "bg-indigo-600 text-white"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
      }`}
    >
      {children}
    </button>
  );
}
