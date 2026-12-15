"use client";

import React from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Zap } from "lucide-react";
import type { ElectricityTrendResult } from "@/lib/calculations";

export function ElectricityTrendChart({
  trend,
}: {
  trend: ElectricityTrendResult;
}) {
  const chartData = trend.points.filter((p) => p.electricityKwh !== null);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Electricity Consumption Trend
          </h2>
          <p className="text-xs text-slate-500">
            Chronological kWh usage across the last three reporting months
          </p>
        </div>
        {trend.points.some((p) => p.isDemoData) && (
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
            Includes demo data
          </span>
        )}
      </div>

      {!trend.hasSufficientData ? (
        <div className="mt-6 flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <Zap className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-medium text-slate-700">
            Insufficient historical data for trend chart
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            {trend.emptyReason ||
              "Add at least two months of electricity measurements in Data Management to view the trend."}
          </p>
        </div>
      ) : (
        <div className="mt-6 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 20, left: 4, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
                unit=" kWh"
                width={75}
              />
              <Tooltip
                formatter={(value) => [`${value} kWh`, "Electricity"]}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
                }}
              />
              <Line
                type="monotone"
                dataKey="electricityKwh"
                stroke="#16a34a"
                strokeWidth={2.5}
                dot={{ r: 5, fill: "#16a34a", strokeWidth: 2, stroke: "#fff" }}
                activeDot={{ r: 7 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
