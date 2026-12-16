"use client";

import Link from "next/link";
import { BookOpenCheck } from "lucide-react";

interface JournalEntrySummary {
  id: number;
  posting_number?: string | null;
  status?: string;
}

interface JournalEntryLinkBadgeProps {
  journalEntry?: JournalEntrySummary | null;
  journalEntryId?: number | null;
  locale: string;
  labelPrefix?: string;
  variant?: "default" | "reversal";
}

export function JournalEntryLinkBadge({
  journalEntry,
  journalEntryId,
  locale,
  labelPrefix,
  variant = "default",
}: JournalEntryLinkBadgeProps) {
  const id = journalEntry?.id ?? journalEntryId;
  if (!id) return null;

  const isAr = locale === "ar";
  const prefix = labelPrefix ?? (isAr ? "القيد:" : "JE:");
  const text = journalEntry?.posting_number || `#${id}`;

  const colorClass =
    variant === "reversal"
      ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
      : "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100";

  return (
    <Link
      href={`/${locale}/journalEntries`}
      title={isAr ? "فتح شاشة القيود المحاسبية" : "Open Journal Entries"}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${colorClass}`}
    >
      <BookOpenCheck className="h-3.5 w-3.5 shrink-0" />
      <span>
        {prefix} <span className="font-mono font-semibold">{text}</span>
      </span>
    </Link>
  );
}
