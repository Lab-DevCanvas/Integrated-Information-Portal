"use client";

import { createContext, useContext } from "react";
import { daysUntil, formatDday } from "@/lib/mock/dateHelpers";

// Public home snapshots have the same Korean calendar day during SSR and hydration.
export const HomeDate = createContext<number | null>(null);

export function DdayBadge({ applyEndDate, isAlwaysOpen }: { applyEndDate: string; isAlwaysOpen?: boolean }) {
  const timestamp = useContext(HomeDate);
  const remaining = timestamp === null ? daysUntil(applyEndDate) :
    Math.floor(Date.parse(applyEndDate.slice(0, 10)) / 86400000) - Math.floor((timestamp + 9 * 3600000) / 86400000);
  const label = formatDday(applyEndDate, isAlwaysOpen, remaining);
  const urgent = !isAlwaysOpen && remaining >= 0 && remaining <= 3;

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${
        urgent
          ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400"
          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
      }`}
    >
      {label}
    </span>
  );
}
