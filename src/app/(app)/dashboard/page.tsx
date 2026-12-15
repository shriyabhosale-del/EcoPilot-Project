"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Zap,
  Flame,
  Droplets,
  Trash2,
  CloudCog,
  Users,
  AlertCircle,
  Info,
  PlusCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { MetricCard } from "@/components/MetricCard";
import { ElectricityTrendChart } from "@/components/ElectricityTrendChart";
import type {
  CarbonCalculationResult,
  ElectricityTrendResult,
  MetricComparisonResult,
  MonthlyRecordMetrics,
  ResourceEfficiencyResult,
} from "@/lib/calculations";

interface DashboardPayload {
  business: {
    id: string;
    businessName: string;
    businessCategory: string;
    location: string;
    isDemo: boolean;
  };
  latestRecord: (MonthlyRecordMetrics & { label: string }) | null;
  previousRecord: (MonthlyRecordMetrics & { label: string }) | null;
  comparisons: {
    electricity: MetricComparisonResult;
    water: MetricComparisonResult;
    waste: MetricComparisonResult;
    lpg: MetricComparisonResult;
    carbon: MetricComparisonResult;
  };
  carbon: CarbonCalculationResult;
  efficiency: ResourceEfficiencyResult;
  electricityTrend: ElectricityTrendResult;
  totalRecordsCount: number;
  hasDemoRecords: boolean;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to load dashboard data.");
      }
      const json: DashboardPayload = await res.json();
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Loading sustainability overview...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <h2 className="text-base font-semibold">
              Unable to load dashboard
            </h2>
            <p className="mt-1 text-sm text-rose-700">
              {error || "Unexpected error."}
            </p>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const {
    business,
    latestRecord,
    previousRecord,
    comparisons,
    carbon,
    efficiency,
    electricityTrend,
    hasDemoRecords,
  } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sustainability Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {latestRecord ? (
              <>
                Reporting period:{" "}
                <span className="font-semibold text-slate-800">
                  {latestRecord.label} ({latestRecord.reportingMonth})
                </span>
                {previousRecord && (
                  <span className="text-slate-400">
                    {" "}
                    · Compared against {previousRecord.label}
                  </span>
                )}
              </>
            ) : (
              `No monthly operational records entered yet for ${business.businessName}.`
            )}
          </p>
        </div>

        <Link
          href="/data-management"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          <PlusCircle className="h-4 w-4" />
          Enter Monthly Data
        </Link>
      </div>

      {/* Demo Data Banner */}
      {(business.isDemo || latestRecord?.isDemoData || hasDemoRecords) && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 text-sm text-amber-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              Demonstration Data Notice — {business.businessName}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
              Records marked as demonstration data are fictional sample values
              created to illustrate EcoPilot trends and calculations—not actual
              utility measurements from a live business.
            </p>
          </div>
        </div>
      )}

      {/* Empty State when user has zero records */}
      {!latestRecord ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <PlusCircle className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            No operational data recorded yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
            Record your restaurant&apos;s first monthly electricity, water, LPG,
            waste, and customer metrics in Data Management to populate your
            dashboard and carbon footprint calculations.
          </p>
          <Link
            href="/data-management"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Add First Monthly Record
          </Link>
        </div>
      ) : (
        <>
          {/* Group 1: Energy & Fuel */}
          <section aria-labelledby="group-energy-fuel">
            <div className="mb-3 flex items-center justify-between">
              <h2
                id="group-energy-fuel"
                className="text-sm font-semibold uppercase tracking-wider text-slate-500"
              >
                Energy &amp; Fuel
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <MetricCard
                title="Electricity Consumption"
                value={latestRecord.electricityKwh}
                unit="kWh"
                icon={<Zap className="h-5 w-5" />}
                accentClass="bg-amber-50 text-amber-600"
                comparison={comparisons.electricity}
              />
              <MetricCard
                title="LPG Consumption"
                value={latestRecord.lpgKg}
                unit="kg"
                icon={<Flame className="h-5 w-5" />}
                accentClass="bg-orange-50 text-orange-600"
                comparison={comparisons.lpg}
              />
            </div>
          </section>

          {/* Group 2: Water & Waste */}
          <section aria-labelledby="group-water-waste">
            <div className="mb-3 flex items-center justify-between">
              <h2
                id="group-water-waste"
                className="text-sm font-semibold uppercase tracking-wider text-slate-500"
              >
                Water &amp; Waste
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <MetricCard
                title="Water Consumption"
                value={latestRecord.waterLitres}
                unit="Litres"
                icon={<Droplets className="h-5 w-5" />}
                accentClass="bg-sky-50 text-sky-600"
                comparison={comparisons.water}
              />
              <MetricCard
                title="Waste Generated"
                value={latestRecord.wasteKg}
                unit="kg"
                icon={<Trash2 className="h-5 w-5" />}
                accentClass="bg-emerald-50 text-emerald-700"
                comparison={comparisons.waste}
              />
            </div>
          </section>

          {/* Group 3: Carbon Footprint */}
          <section aria-labelledby="group-carbon">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2
                id="group-carbon"
                className="text-sm font-semibold uppercase tracking-wider text-slate-500"
              >
                Carbon Footprint
              </h2>
              <span className="rounded-full bg-slate-200/80 px-3 py-1 text-xs font-medium text-slate-700">
                Partial operational footprint covering electricity and LPG only
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="lg:col-span-1">
                <MetricCard
                  title="Partial Operational Carbon Footprint"
                  value={carbon.available ? carbon.totalKgCo2e : null}
                  unit="kg CO₂e"
                  icon={<CloudCog className="h-5 w-5" />}
                  accentClass="bg-emerald-100 text-emerald-800"
                  comparison={comparisons.carbon}
                  unavailableText="Calculation unavailable"
                  subtitle={
                    carbon.available
                      ? "Partial operational footprint covering electricity (Scope 2) and LPG (Scope 1) only."
                      : carbon.unavailableReason
                  }
                />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Scope Breakdown &amp; Verified Emission Factors
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Calculated deterministically on the server. Does not include
                  supply chain, delivery, refrigerant, or water/waste lifecycle
                  emissions.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                    <p className="text-xs font-medium text-slate-500">
                      Scope 2 — Electricity
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {carbon.electricityEmissionsKg !== null
                        ? `${carbon.electricityEmissionsKg.toLocaleString("en-IN")} kg CO₂e`
                        : "Unavailable"}
                    </p>
                    {carbon.factorsUsed.electricity ? (
                      <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                        Factor: {carbon.factorsUsed.electricity.value}{" "}
                        {carbon.factorsUsed.electricity.unit} ·{" "}
                        {carbon.factorsUsed.electricity.source} (Ref{" "}
                        {carbon.factorsUsed.electricity.referenceYear})
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-rose-600">
                        Verified electricity grid factor unavailable.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                    <p className="text-xs font-medium text-slate-500">
                      Scope 1 — LPG Combustion
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {carbon.lpgEmissionsKg !== null
                        ? `${carbon.lpgEmissionsKg.toLocaleString("en-IN")} kg CO₂e`
                        : "Unavailable"}
                    </p>
                    {carbon.factorsUsed.lpg ? (
                      <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                        Factor: {carbon.factorsUsed.lpg.value}{" "}
                        {carbon.factorsUsed.lpg.unit} ·{" "}
                        {carbon.factorsUsed.lpg.source} (Ref{" "}
                        {carbon.factorsUsed.lpg.referenceYear})
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-rose-600">
                        Verified LPG emission factor unavailable.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Trend Chart & Resource Efficiency */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <ElectricityTrendChart trend={electricityTrend} />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Resource Efficiency
                  </h2>
                  <p className="text-xs text-slate-500">
                    Normalized per customer served
                  </p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Users className="h-4 w-4" />
                </div>
              </div>

              <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                Customers served:{" "}
                <span className="font-semibold text-slate-900">
                  {latestRecord.customerCount !== null
                    ? latestRecord.customerCount.toLocaleString("en-IN")
                    : "Not recorded"}
                </span>
              </div>

              {efficiency.unavailableReason ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                  {efficiency.unavailableReason}
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-3">
                    <span className="text-xs font-medium text-slate-600">
                      Electricity / customer
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {efficiency.electricityPerCustomerKwh !== null
                        ? `${efficiency.electricityPerCustomerKwh} kWh`
                        : "Unavailable"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-3">
                    <span className="text-xs font-medium text-slate-600">
                      Water / customer
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {efficiency.waterPerCustomerLitres !== null
                        ? `${efficiency.waterPerCustomerLitres} L`
                        : "Unavailable"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-3">
                    <span className="text-xs font-medium text-slate-600">
                      Waste / customer
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {efficiency.wastePerCustomerKg !== null
                        ? `${efficiency.wastePerCustomerKg} kg`
                        : "Unavailable"}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
