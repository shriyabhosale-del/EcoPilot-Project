"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Database,
  Edit3,
  Loader2,
  Plus,
  Save,
  X,
  AlertCircle,
} from "lucide-react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";

interface MonthlyRecordRow {
  id: string;
  reportingMonth: string;
  electricityKwh: number | null;
  waterLitres: number | null;
  wasteKg: number | null;
  lpgKg: number | null;
  customerCount: number | null;
  isDemoData: boolean;
  updatedAt: string;
}

interface FormState {
  reportingMonth: string;
  electricityKwh: string;
  waterLitres: string;
  wasteKg: string;
  lpgKg: string;
  customerCount: string;
}

const INITIAL_FORM: FormState = {
  reportingMonth: "2026-12",
  electricityKwh: "",
  waterLitres: "",
  wasteKg: "",
  lpgKg: "",
  customerCount: "",
};

function parseNullableNumber(
  raw: string,
  label: string,
  mustBeInt = false
): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { value: null, error: null };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { value: null, error: `${label} must be a valid number.` };
  }
  if (num < 0) {
    return { value: null, error: `${label} cannot be negative.` };
  }
  if (mustBeInt && !Number.isInteger(num)) {
    return { value: null, error: `${label} must be a whole integer.` };
  }
  return { value: num, error: null };
}

export default function DataManagementPage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<MonthlyRecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [overwriteModalOpen, setOverwriteModalOpen] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<Record<
    string,
    unknown
  > | null>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/records", { cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to load monthly records.");
      }
      const data = await res.json();
      setRecords(data.records || []);
    } catch (err) {
      showToast({
        type: "error",
        message:
          err instanceof Error ? err.message : "Failed to load records.",
      });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  function validateForm(): {
    payload: Record<string, unknown> | null;
    error: string | null;
  } {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(form.reportingMonth.trim())) {
      return {
        payload: null,
        error: "Reporting month must be a valid YYYY-MM period (e.g., 2026-12).",
      };
    }

    const elec = parseNullableNumber(
      form.electricityKwh,
      "Electricity Consumption"
    );
    if (elec.error) return { payload: null, error: elec.error };

    const water = parseNullableNumber(form.waterLitres, "Water Consumption");
    if (water.error) return { payload: null, error: water.error };

    const waste = parseNullableNumber(form.wasteKg, "Waste Generated");
    if (waste.error) return { payload: null, error: waste.error };

    const lpg = parseNullableNumber(form.lpgKg, "LPG Consumption");
    if (lpg.error) return { payload: null, error: lpg.error };

    const customers = parseNullableNumber(
      form.customerCount,
      "Customer Count",
      true
    );
    if (customers.error) return { payload: null, error: customers.error };

    if (
      elec.value === null &&
      water.value === null &&
      waste.value === null &&
      lpg.value === null &&
      customers.value === null
    ) {
      return {
        payload: null,
        error: "Enter at least one operational measurement before saving.",
      };
    }

    return {
      payload: {
        reportingMonth: form.reportingMonth.trim(),
        electricityKwh: elec.value,
        waterLitres: water.value,
        wasteKg: waste.value,
        lpgKg: lpg.value,
        customerCount: customers.value,
      },
      error: null,
    };
  }

  async function submitPayload(
    payload: Record<string, unknown>,
    overwriteExisting = false
  ) {
    setSaving(true);
    setFormError(null);
    try {
      const url = editingId ? `/api/records/${editingId}` : "/api/records";
      const method = editingId ? "PUT" : "POST";
      const bodyPayload = editingId
        ? payload
        : { ...payload, overwriteExisting };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json();

      if (res.status === 409 && data.code === "DUPLICATE_REPORTING_MONTH" && !editingId) {
        setPendingPayload(payload);
        setOverwriteModalOpen(true);
        return;
      }

      if (!res.ok) {
        setFormError(data.error || "Unable to save monthly record.");
        return;
      }

      showToast({
        type: "success",
        message: editingId
          ? `Updated record for ${data.record.reportingMonth}.`
          : data.overwritten
          ? `Overwrote record for ${data.record.reportingMonth}.`
          : `Saved new record for ${data.record.reportingMonth}.`,
      });

      setForm(INITIAL_FORM);
      setEditingId(null);
      setOverwriteModalOpen(false);
      setPendingPayload(null);
      await loadRecords();
    } catch {
      setFormError("Network error while saving record. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const { payload, error } = validateForm();
    if (error || !payload) {
      setFormError(error || "Invalid form values.");
      return;
    }
    void submitPayload(payload, false);
  }

  function startEdit(row: MonthlyRecordRow) {
    setEditingId(row.id);
    setFormError(null);
    setForm({
      reportingMonth: row.reportingMonth,
      electricityKwh:
        row.electricityKwh !== null ? String(row.electricityKwh) : "",
      waterLitres: row.waterLitres !== null ? String(row.waterLitres) : "",
      wasteKg: row.wasteKg !== null ? String(row.wasteKg) : "",
      lpgKg: row.lpgKg !== null ? String(row.lpgKg) : "",
      customerCount:
        row.customerCount !== null ? String(row.customerCount) : "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFormError(null);
  }

  function formatMetricCell(value: number | null, unit?: string): string {
    if (value === null) return "Not recorded";
    const formatted = value.toLocaleString("en-IN");
    return unit ? `${formatted} ${unit}` : formatted;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Data Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manually enter or update monthly utility, waste, LPG, and customer
          records. Leave a field blank if unmeasured; enter 0 only when the
          measured value is zero.
        </p>
      </div>

      {/* Entry / Edit Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            {editingId
              ? `Edit Monthly Record (${form.reportingMonth})`
              : "New Monthly Operational Record"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" />
              Cancel Edit
            </button>
          )}
        </div>

        {formError && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="reportingMonth"
                className="block text-sm font-medium text-slate-700"
              >
                Reporting Month (YYYY-MM)
              </label>
              <input
                id="reportingMonth"
                type="month"
                required
                value={form.reportingMonth}
                onChange={(e) =>
                  setForm((f) => ({ ...f, reportingMonth: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="electricityKwh"
                className="block text-sm font-medium text-slate-700"
              >
                Electricity Consumption (kWh)
              </label>
              <input
                id="electricityKwh"
                type="number"
                step="any"
                min="0"
                placeholder="Blank if missing"
                value={form.electricityKwh}
                onChange={(e) =>
                  setForm((f) => ({ ...f, electricityKwh: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="waterLitres"
                className="block text-sm font-medium text-slate-700"
              >
                Water Consumption (Litres)
              </label>
              <input
                id="waterLitres"
                type="number"
                step="any"
                min="0"
                placeholder="Blank if missing"
                value={form.waterLitres}
                onChange={(e) =>
                  setForm((f) => ({ ...f, waterLitres: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="wasteKg"
                className="block text-sm font-medium text-slate-700"
              >
                Waste Generated (kg)
              </label>
              <input
                id="wasteKg"
                type="number"
                step="any"
                min="0"
                placeholder="Blank if missing"
                value={form.wasteKg}
                onChange={(e) =>
                  setForm((f) => ({ ...f, wasteKg: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="lpgKg"
                className="block text-sm font-medium text-slate-700"
              >
                LPG Consumption (kg)
              </label>
              <input
                id="lpgKg"
                type="number"
                step="any"
                min="0"
                placeholder="Blank if missing"
                value={form.lpgKg}
                onChange={(e) =>
                  setForm((f) => ({ ...f, lpgKg: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="customerCount"
                className="block text-sm font-medium text-slate-700"
              >
                Customer Count (Integer)
              </label>
              <input
                id="customerCount"
                type="number"
                step="1"
                min="0"
                placeholder="Blank if missing"
                value={form.customerCount}
                onChange={(e) =>
                  setForm((f) => ({ ...f, customerCount: e.target.value }))
                }
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : editingId ? (
                <Save className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {saving
                ? "Saving..."
                : editingId
                ? "Update Monthly Record"
                : "Save Monthly Record"}
            </button>
          </div>
        </form>
      </section>

      {/* Historical Records Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-emerald-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Historical Monthly Records
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {records.length} {records.length === 1 ? "record" : "records"}
          </span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center p-10 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
            Loading historical records...
          </div>
        ) : records.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No monthly records saved yet. Use the form above to add your first
            month.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Reporting Month</th>
                  <th className="px-5 py-3">Electricity</th>
                  <th className="px-5 py-3">Water</th>
                  <th className="px-5 py-3">Waste</th>
                  <th className="px-5 py-3">LPG</th>
                  <th className="px-5 py-3">Customers</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((row) => (
                  <tr
                    key={row.id}
                    className={`hover:bg-slate-50/80 ${
                      editingId === row.id ? "bg-emerald-50/40" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <span>{row.reportingMonth}</span>
                        {row.isDemoData && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                            Demo
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {formatMetricCell(row.electricityKwh, "kWh")}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {formatMetricCell(row.waterLitres, "L")}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {formatMetricCell(row.wasteKg, "kg")}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {formatMetricCell(row.lpgKg, "kg")}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {formatMetricCell(row.customerCount)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => startEdit(row)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmModal
        open={overwriteModalOpen}
        title="Overwrite Existing Reporting Month?"
        description={`A monthly record already exists for ${form.reportingMonth}. Confirming will replace the existing measurements for this period.`}
        confirmLabel="Confirm Overwrite"
        loading={saving}
        onConfirm={() => {
          if (pendingPayload) {
            void submitPayload(pendingPayload, true);
          }
        }}
        onCancel={() => {
          setOverwriteModalOpen(false);
          setPendingPayload(null);
        }}
      />
    </div>
  );
}
