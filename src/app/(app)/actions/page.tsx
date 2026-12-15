"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Sparkles,
  AlertCircle,
  CheckSquare,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface SupportingRecord {
  id: string;
  reportingMonth: string;
  electricityKwh: number | null;
  waterLitres: number | null;
  wasteKg: number | null;
  lpgKg: number | null;
}

interface RecommendationItem {
  id: string;
  actionTitle: string;
  category: "electricity" | "water" | "waste" | "lpg" | "general";
  description: string;
  reason: string;
  supportingRecordIds: string[];
  supportingRecords?: SupportingRecord[];
  estimatedCostInr: number | null;
  estimatedAnnualSavingsInr: number | null;
  confidence: "low" | "medium" | "high";
  implementationStatus: "pending" | "done";
  environmentalOutcomeStatus: "not_yet_measured";
  createdAt: string;
  completedAt: string | null;
}

const CATEGORY_STYLES: Record<string, string> = {
  electricity: "bg-amber-50 text-amber-800 ring-amber-200",
  water: "bg-sky-50 text-sky-800 ring-sky-200",
  waste: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  lpg: "bg-orange-50 text-orange-800 ring-orange-200",
  general: "bg-slate-100 text-slate-700 ring-slate-200",
};

const CONFIDENCE_STYLES: Record<string, string> = {
  high: "bg-emerald-50 text-emerald-700",
  medium: "bg-amber-50 text-amber-700",
  low: "bg-slate-100 text-slate-600",
};

export default function ActionsPage() {
  const { showToast } = useToast();
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "pending" | "done">("all");

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/recommendations", { cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to load recommendations.");
      }
      const data = await res.json();
      setRecommendations(data.recommendations || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load recommendations."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecommendations();
  }, [loadRecommendations]);

  async function handleStatusUpdate(
    rec: RecommendationItem,
    nextStatus: "pending" | "done"
  ) {
    setUpdatingId(rec.id);
    try {
      const res = await fetch(`/api/recommendations/${rec.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ implementationStatus: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update action status.");
      }

      setRecommendations((prev) =>
        prev.map((item) =>
          item.id === rec.id
            ? {
                ...item,
                implementationStatus: data.recommendation.implementationStatus,
                completedAt: data.recommendation.completedAt,
                environmentalOutcomeStatus:
                  data.recommendation.environmentalOutcomeStatus,
              }
            : item
        )
      );

      showToast({
        type: "success",
        message:
          nextStatus === "done"
            ? `"${rec.actionTitle}" marked as Done. Measured dashboard metrics remain unchanged until new monthly data is entered.`
            : `"${rec.actionTitle}" moved back to Pending.`,
      });
    } catch (err) {
      showToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Unable to update status.",
      });
    } finally {
      setUpdatingId(null);
    }
  }

  const pendingCount = recommendations.filter(
    (r) => r.implementationStatus === "pending"
  ).length;
  const doneCount = recommendations.filter(
    (r) => r.implementationStatus === "done"
  ).length;

  const visibleRecommendations = recommendations.filter((r) => {
    if (filter === "all") return true;
    return r.implementationStatus === filter;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sustainability Actions
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track implementation of recommendations generated through Ask
            EcoPilot.
          </p>
        </div>

        <Link
          href="/intelligence"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
        >
          <Sparkles className="h-4 w-4" />
          Ask EcoPilot for Advice
        </Link>
      </div>

      {/* Environmental Data Integrity Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-xs text-slate-600 shadow-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p className="leading-relaxed">
          <span className="font-semibold text-slate-800">
            Environmental Data Integrity:
          </span>{" "}
          Marking an action as <span className="font-semibold">Done</span>{" "}
          records that you implemented it, without altering electricity, water,
          LPG, waste, or carbon figures. Real environmental impact remains{" "}
          <span className="font-mono text-[11px] text-slate-800">
            not_yet_measured
          </span>{" "}
          until new monthly measurements are entered in Data Management.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {(
          [
            { key: "all", label: `All (${recommendations.length})` },
            { key: "pending", label: `Pending (${pendingCount})` },
            { key: "done", label: `Done (${doneCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              filter === tab.key
                ? "bg-emerald-600 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
          Loading sustainability actions...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          <AlertCircle className="mr-2 inline h-4 w-4" />
          {error}
        </div>
      ) : visibleRecommendations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckSquare className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            {recommendations.length === 0
              ? "No recommendations yet"
              : `No ${filter} recommendations`}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {recommendations.length === 0
              ? "Ask EcoPilot a question in Intelligence to receive data-backed sustainability recommendations tailored to your restaurant."
              : "Switch tabs above to view other recommendations."}
          </p>
          {recommendations.length === 0 && (
            <Link
              href="/intelligence"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Open Ask EcoPilot
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {visibleRecommendations.map((rec) => {
            const isDone = rec.implementationStatus === "done";
            const isUpdating = updatingId === rec.id;

            return (
              <article
                key={rec.id}
                className={`rounded-2xl border bg-white p-6 shadow-sm transition ${
                  isDone ? "border-emerald-200 bg-emerald-50/20" : "border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${
                          CATEGORY_STYLES[rec.category] ||
                          CATEGORY_STYLES.general
                        }`}
                      >
                        {rec.category}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          CONFIDENCE_STYLES[rec.confidence] ||
                          CONFIDENCE_STYLES.medium
                        }`}
                      >
                        {rec.confidence} confidence
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isDone
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Clock className="h-3.5 w-3.5" />
                        )}
                        {isDone ? "Done" : "Pending"}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {rec.actionTitle}
                    </h2>
                  </div>

                  {!isDone ? (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => void handleStatusUpdate(rec, "done")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {isUpdating ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      Done
                    </button>
                  ) : (
                    <div className="text-right text-xs text-emerald-800">
                      <p className="font-semibold">Implemented</p>
                      {rec.completedAt && (
                        <p className="text-slate-500">
                          {new Date(rec.completedAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Action &amp; Problem Explanation
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                      {rec.description}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Data-Backed Reason
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                      {rec.reason}
                    </p>
                  </div>
                </div>

                {/* Metadata footer */}
                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
                  <div>
                    <span className="font-medium text-slate-500">
                      Estimated cost:{" "}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {rec.estimatedCostInr !== null
                        ? `₹${rec.estimatedCostInr.toLocaleString("en-IN")}`
                        : "Not reliably available"}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-slate-500">
                      Est. annual savings:{" "}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {rec.estimatedAnnualSavingsInr !== null
                        ? `₹${rec.estimatedAnnualSavingsInr.toLocaleString("en-IN")}/yr`
                        : "Not reliably available"}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-slate-500">
                      Environmental outcome:{" "}
                    </span>
                    <span className="font-medium text-slate-700">
                      Not yet measured
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-slate-500">Created: </span>
                    <span>
                      {new Date(rec.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>

                {rec.supportingRecords && rec.supportingRecords.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-medium text-slate-500">
                      Supporting periods:
                    </span>
                    {rec.supportingRecords.map((sr) => (
                      <span
                        key={sr.id}
                        className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700"
                      >
                        {sr.reportingMonth}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
