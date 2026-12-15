"use client";

import React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { MetricComparisonResult } from "@/lib/calculations";

interface MetricCardProps {
  title: string;
  value: number | null;
  unit: string;
  icon: React.ReactNode;
  accentClass?: string;
  comparison?: MetricComparisonResult;
  subtitle?: string | null;
  unavailableText?: string | null;
}

export function MetricCard({
  title,
  value,
  unit,
  icon,
  accentClass = "bg-emerald-50 text-emerald-700",
  comparison,
  subtitle,
  unavailableText,
}: MetricCardProps) {
  const formattedValue =
    value !== null
      ? value.toLocaleString("en-IN", { maximumFractionDigits: 2 })
      : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            {formattedValue !== null ? (
              <>
                <span className="text-2xl font-bold tracking-tight text-slate-900">
                  {formattedValue}
                </span>
                <span className="text-sm font-medium text-slate-500">
                  {unit}
                </span>
              </>
            ) : (
              <span className="text-base font-semibold text-slate-400">
                {unavailableText || "Not recorded"}
              </span>
            )}
          </div>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accentClass}`}
        >
          {icon}
        </div>
      </div>

      {subtitle && (
        <p className="mt-2 text-xs leading-relaxed text-slate-500">{subtitle}</p>
      )}

      {comparison && (
        <div className="mt-3 border-t border-slate-100 pt-3 text-xs">
          {comparison.comparable && comparison.percentageChange !== null ? (
            <div className="flex items-center gap-1.5">
              {comparison.direction === "increased" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  Increased {Math.abs(comparison.percentageChange)}%
                </span>
              )}
              {comparison.direction === "decreased" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                  <ArrowDownRight className="h-3.5 w-3.5" />
                  Decreased {Math.abs(comparison.percentageChange)}%
                </span>
              )}
              {comparison.direction === "unchanged" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                  <Minus className="h-3.5 w-3.5" />
                  No change (0%)
                </span>
              )}
              <span className="text-slate-500">vs prev. month</span>
            </div>
          ) : (
            <p className="text-slate-400">
              {comparison.unavailableReason || "Comparison unavailable"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
