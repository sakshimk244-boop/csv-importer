"use client";

import { RawRow } from "@/types/crm";

interface CsvPreviewTableProps {
  columns: string[];
  rows: RawRow[];
  maxHeight?: string;
}

export default function CsvPreviewTable({
  columns,
  rows,
  maxHeight = "24rem",
}: CsvPreviewTableProps) {
  return (
    <div
      className="w-full overflow-auto rounded-xl border border-slate-200 dark:border-slate-800"
      style={{ maxHeight }}
    >
      <table className="min-w-full border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800">
          <tr>
            <th className="sticky left-0 z-20 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-left font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
              #
            </th>
            {columns.map((col) => (
              <th
                key={col}
                className="px-4 py-2 text-left font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={i}
              className="border-t border-slate-100 dark:border-slate-800 odd:bg-white even:bg-slate-50 dark:odd:bg-slate-900 dark:even:bg-slate-900/60"
            >
              <td className="sticky left-0 z-10 bg-inherit px-3 py-2 text-slate-400">{i + 1}</td>
              {columns.map((col) => (
                <td key={col} className="px-4 py-2 whitespace-nowrap text-slate-700 dark:text-slate-300">
                  {row[col] ?? ""}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
