import { describe, expect, it } from "vitest";
import {
  buildElectricityTrend,
  calculateCarbonFootprint,
  calculatePercentageChange,
  calculateResourceEfficiency,
} from "@/lib/calculations";
import { VERIFIED_INDIAN_EMISSION_FACTORS } from "@/lib/emission-factors";

const VERIFIED_FACTORS = {
  electricity: VERIFIED_INDIAN_EMISSION_FACTORS.electricity_india_cea,
  lpg: VERIFIED_INDIAN_EMISSION_FACTORS.lpg_india_ipcc,
};

describe("Backend Carbon Calculations", () => {
  it("calculates Scope 1 (LPG) and Scope 2 (Electricity) partial carbon footprint accurately", () => {
    const result = calculateCarbonFootprint(
      {
        id: "rec-1",
        reportingMonth: "2026-11",
        electricityKwh: 1000,
        waterLitres: 20000,
        wasteKg: 150,
        lpgKg: 100,
        customerCount: 2000,
      },
      VERIFIED_FACTORS
    );

    expect(result.available).toBe(true);
    expect(result.isPartialFootprint).toBe(true);
    expect(result.electricityEmissionsKg).toBe(727);
    expect(result.lpgEmissionsKg).toBe(298);
    expect(result.totalKgCo2e).toBe(1025);
    expect(result.scopeDescription).toContain("electricity");
    expect(result.scopeDescription).toContain("LPG");
  });

  it("handles measured zero consumption as 0 emissions rather than missing", () => {
    const result = calculateCarbonFootprint(
      {
        id: "rec-zero",
        reportingMonth: "2026-11",
        electricityKwh: 0,
        waterLitres: 1000,
        wasteKg: 10,
        lpgKg: 0,
        customerCount: 100,
      },
      VERIFIED_FACTORS
    );

    expect(result.available).toBe(true);
    expect(result.electricityEmissionsKg).toBe(0);
    expect(result.lpgEmissionsKg).toBe(0);
    expect(result.totalKgCo2e).toBe(0);
  });

  it("marks calculation unavailable when electricity or LPG measurement is missing (null)", () => {
    const result = calculateCarbonFootprint(
      {
        id: "rec-missing",
        reportingMonth: "2026-11",
        electricityKwh: 1200,
        waterLitres: 20000,
        wasteKg: 150,
        lpgKg: null,
        customerCount: 2000,
      },
      VERIFIED_FACTORS
    );

    expect(result.available).toBe(false);
    expect(result.totalKgCo2e).toBeNull();
    expect(result.electricityEmissionsKg).toBe(872.4);
    expect(result.lpgEmissionsKg).toBeNull();
    expect(result.unavailableReason).toContain("LPG");
  });

  it("marks calculation unavailable when a verified emission factor is missing", () => {
    const result = calculateCarbonFootprint(
      {
        id: "rec-1",
        reportingMonth: "2026-11",
        electricityKwh: 1000,
        waterLitres: 20000,
        wasteKg: 150,
        lpgKg: 100,
        customerCount: 2000,
      },
      { electricity: null, lpg: VERIFIED_FACTORS.lpg }
    );

    expect(result.available).toBe(false);
    expect(result.totalKgCo2e).toBeNull();
    expect(result.unavailableReason).toContain("electricity grid emission factor");
  });
});

describe("Resource Efficiency Calculations", () => {
  it("computes per-customer electricity, water, and waste", () => {
    const eff = calculateResourceEfficiency({
      id: "rec-1",
      reportingMonth: "2026-11",
      electricityKwh: 1000,
      waterLitres: 25000,
      wasteKg: 200,
      lpgKg: 100,
      customerCount: 2000,
    });

    expect(eff.unavailableReason).toBeNull();
    expect(eff.electricityPerCustomerKwh).toBe(0.5);
    expect(eff.waterPerCustomerLitres).toBe(12.5);
    expect(eff.wastePerCustomerKg).toBe(0.1);
  });

  it("avoids division by zero when customer count is 0 or null", () => {
    const zeroResult = calculateResourceEfficiency({
      id: "rec-0",
      reportingMonth: "2026-11",
      electricityKwh: 1000,
      waterLitres: 25000,
      wasteKg: 200,
      lpgKg: 100,
      customerCount: 0,
    });
    expect(zeroResult.electricityPerCustomerKwh).toBeNull();
    expect(zeroResult.waterPerCustomerLitres).toBeNull();
    expect(zeroResult.wastePerCustomerKg).toBeNull();
    expect(zeroResult.unavailableReason).toContain("0");

    const nullResult = calculateResourceEfficiency({
      id: "rec-null",
      reportingMonth: "2026-11",
      electricityKwh: 1000,
      waterLitres: 25000,
      wasteKg: 200,
      lpgKg: 100,
      customerCount: null,
    });
    expect(nullResult.electricityPerCustomerKwh).toBeNull();
    expect(nullResult.unavailableReason).toContain("missing");
  });
});

describe("Month-on-Month Comparison & Electricity Trend", () => {
  it("calculates percentage increase and decrease accurately", () => {
    const inc = calculatePercentageChange(1325, 1210);
    expect(inc.comparable).toBe(true);
    expect(inc.direction).toBe("increased");
    expect(inc.percentageChange).toBe(9.5);

    const dec = calculatePercentageChange(1210, 1290);
    expect(dec.comparable).toBe(true);
    expect(dec.direction).toBe("decreased");
    expect(dec.percentageChange).toBe(-6.2);
  });

  it("refuses misleading comparison when previous value is 0 or missing", () => {
    const zeroPrev = calculatePercentageChange(500, 0);
    expect(zeroPrev.comparable).toBe(false);
    expect(zeroPrev.percentageChange).toBeNull();
    expect(zeroPrev.direction).toBe("unavailable");

    const missingPrev = calculatePercentageChange(500, null);
    expect(missingPrev.comparable).toBe(false);
    expect(missingPrev.percentageChange).toBeNull();
  });

  it("sorts electricity trend chronologically and keeps the last 3 reporting months", () => {
    const trend = buildElectricityTrend([
      { id: "4", reportingMonth: "2026-11", electricityKwh: 1325, waterLitres: null, wasteKg: null, lpgKg: null, customerCount: null },
      { id: "1", reportingMonth: "2026-08", electricityKwh: 1340, waterLitres: null, wasteKg: null, lpgKg: null, customerCount: null },
      { id: "3", reportingMonth: "2026-10", electricityKwh: 1210, waterLitres: null, wasteKg: null, lpgKg: null, customerCount: null },
      { id: "2", reportingMonth: "2026-09", electricityKwh: 1290, waterLitres: null, wasteKg: null, lpgKg: null, customerCount: null },
    ]);

    expect(trend.hasSufficientData).toBe(true);
    expect(trend.points.map((p) => p.reportingMonth)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
  });

  it("returns empty state when fewer than two months have electricity measurements", () => {
    const trend = buildElectricityTrend([
      { id: "1", reportingMonth: "2026-11", electricityKwh: 1200, waterLitres: null, wasteKg: null, lpgKg: null, customerCount: null },
    ]);

    expect(trend.hasSufficientData).toBe(false);
    expect(trend.emptyReason).toContain("two reporting months");
  });
});
