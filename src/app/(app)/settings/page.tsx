"use client";

import React, { useEffect, useState } from "react";
import { Building2, Loader2, ShieldCheck, AlertCircle } from "lucide-react";
import type { EmissionFactorSet } from "@/lib/emission-factors";

interface BusinessSettingsPayload {
  business: {
    id: string;
    businessName: string;
    businessCategory: string;
    location: string;
    isDemo: boolean;
  };
  user: {
    id: string;
    name: string;
    email: string;
  };
  emissionFactors: EmissionFactorSet;
}

export default function SettingsPage() {
  const [data, setData] = useState<BusinessSettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/business", { cache: "no-store" });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Failed to load business settings.");
        }
        const json: BusinessSettingsPayload = await res.json();
        setData(json);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load settings."
        );
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
        Loading business profile...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        <AlertCircle className="mr-2 inline h-4 w-4" />
        {error || "Unable to load settings."}
      </div>
    );
  }

  const factors = [
    data.emissionFactors.electricity,
    data.emissionFactors.lpg,
  ].filter((f): f is NonNullable<typeof f> => Boolean(f));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Business profile and verified carbon calculation factors.
        </p>
      </div>

      {/* Business Profile Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Restaurant Business Profile
            </h2>
            <p className="text-xs text-slate-500">
              Loaded directly from PostgreSQL
            </p>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <dt className="text-xs font-medium text-slate-500">
              Restaurant Name
            </dt>
            <dd className="mt-1 text-base font-semibold text-slate-900">
              {data.business.businessName}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <dt className="text-xs font-medium text-slate-500">
              Business Category
            </dt>
            <dd className="mt-1 text-base font-semibold text-slate-900">
              {data.business.businessCategory}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <dt className="text-xs font-medium text-slate-500">Location</dt>
            <dd className="mt-1 text-base font-semibold text-slate-900">
              {data.business.location}
            </dd>
          </div>
        </dl>

        <div className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
          Signed in as{" "}
          <span className="font-semibold text-slate-700">{data.user.name}</span>{" "}
          ({data.user.email})
        </div>
      </section>

      {/* Emission Factors Transparency */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Documented Emission Factors
            </h2>
            <p className="text-xs text-slate-500">
              Used by the backend to calculate Scope 1 (LPG) and Scope 2
              (Electricity) partial operational carbon emissions.
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {factors.map((factor) => (
            <div
              key={factor.factorKey}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">
                  {factor.factorName}
                </p>
                <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800">
                  {factor.value} {factor.unit}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                <span className="font-medium text-slate-700">Source:</span>{" "}
                {factor.source}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Reference Year: {factor.referenceYear}
                {factor.lastVerifiedAt &&
                  ` · Last verified: ${new Date(
                    factor.lastVerifiedAt
                  ).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}`}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
