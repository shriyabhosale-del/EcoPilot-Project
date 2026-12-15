import { describe, expect, it } from "vitest";
import {
  monthlyRecordInputSchema,
  monthlyRecordUpdateSchema,
  recommendationCreateSchema,
} from "@/lib/validation";

describe("Monthly Record Input Validation", () => {
  it("accepts valid positive and measured-zero values", () => {
    const parsed = monthlyRecordInputSchema.safeParse({
      reportingMonth: "2026-12",
      electricityKwh: 0,
      waterLitres: 25000,
      wasteKg: null,
      lpgKg: 130,
      customerCount: 2100,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.electricityKwh).toBe(0);
      expect(parsed.data.wasteKg).toBeNull();
    }
  });

  it("rejects negative consumption values", () => {
    const parsed = monthlyRecordInputSchema.safeParse({
      reportingMonth: "2026-12",
      electricityKwh: -50,
      waterLitres: 1000,
      wasteKg: 10,
      lpgKg: 20,
      customerCount: 100,
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects non-integer customer count", () => {
    const parsed = monthlyRecordInputSchema.safeParse({
      reportingMonth: "2026-12",
      electricityKwh: 100,
      waterLitres: 1000,
      wasteKg: 10,
      lpgKg: 20,
      customerCount: 100.5,
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects invalid reporting months", () => {
    expect(
      monthlyRecordInputSchema.safeParse({
        reportingMonth: "2026-13",
        electricityKwh: 100,
      }).success
    ).toBe(false);

    expect(
      monthlyRecordInputSchema.safeParse({
        reportingMonth: "Nov 2026",
        electricityKwh: 100,
      }).success
    ).toBe(false);
  });

  it("rejects completely empty submissions with all fields null", () => {
    const parsed = monthlyRecordUpdateSchema.safeParse({
      electricityKwh: null,
      waterLitres: null,
      wasteKg: null,
      lpgKg: null,
      customerCount: null,
    });
    expect(parsed.success).toBe(false);
  });
});

describe("Recommendation Payload Validation", () => {
  it("restricts categories and confidence enums", () => {
    const invalidCat = recommendationCreateSchema.safeParse({
      actionTitle: "Install LEDs",
      category: "transport",
      description: "Replace halogens",
      reason: "High kWh",
      confidence: "medium",
    });
    expect(invalidCat.success).toBe(false);

    const valid = recommendationCreateSchema.safeParse({
      actionTitle: "Install LED lighting",
      category: "electricity",
      description: "Replace older bulbs with LED fixtures.",
      reason: "Electricity rose 9.5% in 2026-11.",
      confidence: "high",
      estimatedCostInr: 6500,
      estimatedAnnualSavingsInr: 18000,
    });
    expect(valid.success).toBe(true);
  });
});
