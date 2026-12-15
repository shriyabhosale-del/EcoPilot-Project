import { prisma } from "./prisma";

export interface EmissionFactorMetadata {
  factorKey: string;
  factorName: string;
  value: number;
  unit: string;
  source: string;
  referenceYear: number;
  lastVerifiedAt: string | null;
}

export interface EmissionFactorSet {
  electricity: EmissionFactorMetadata | null;
  lpg: EmissionFactorMetadata | null;
}

/**
 * Documented, verified emission factors for the Indian restaurant context.
 *
 * - Electricity (Scope 2): Central Electricity Authority (CEA) CO2 Baseline Database
 *   for the Indian Power Sector, Version 20.0 (Dec 2024), Weighted Average Emission Factor
 *   including renewable energy sources = 0.727 tCO2/MWh = 0.727 kg CO2/kWh.
 * - LPG (Scope 1): IPCC 2006 Guidelines for National Greenhouse Gas Inventories
 *   (Vol. 2: Energy), 63,100 kg CO2/TJ * NCV 47.3 TJ/Gg = 2.9846 kg CO2/kg
 *   (rounded to 2.98 kg CO2e/kg, aligned with India GHG Program cross-sector standard).
 */
export const VERIFIED_INDIAN_EMISSION_FACTORS: Record<
  "electricity_india_cea" | "lpg_india_ipcc",
  EmissionFactorMetadata
> = {
  electricity_india_cea: {
    factorKey: "electricity_india_cea",
    factorName: "India National Grid Weighted Average Emission Factor (CEA v20.0)",
    value: 0.727,
    unit: "kg CO2e/kWh",
    source:
      "Central Electricity Authority (CEA), CO2 Baseline Database for the Indian Power Sector, Version 20.0 (Dec 2024, FY 2023-24 data)",
    referenceYear: 2024,
    lastVerifiedAt: "2026-12-14T00:00:00.000Z",
  },
  lpg_india_ipcc: {
    factorKey: "lpg_india_ipcc",
    factorName: "LPG Stationary Combustion Emission Factor (IPCC 2006 / India GHG Program)",
    value: 2.98,
    unit: "kg CO2e/kg",
    source:
      "IPCC 2006 Guidelines (Vol. 2: Energy: 63,100 kg CO2/TJ × NCV 47.3 TJ/Gg), aligned with India GHG Program",
    referenceYear: 2006,
    lastVerifiedAt: "2026-12-14T00:00:00.000Z",
  },
};

export function isValidEmissionFactor(
  factor: EmissionFactorMetadata | null | undefined
): factor is EmissionFactorMetadata {
  if (!factor) return false;
  return (
    typeof factor.value === "number" &&
    Number.isFinite(factor.value) &&
    factor.value > 0 &&
    Boolean(factor.factorName?.trim()) &&
    Boolean(factor.unit?.trim()) &&
    Boolean(factor.source?.trim()) &&
    Number.isInteger(factor.referenceYear) &&
    factor.referenceYear >= 1990
  );
}

/**
 * Loads emission factors from PostgreSQL `emission_factors`.
 * If the database table has valid verified rows, those are returned.
 * If the table has not been seeded yet, returns null for missing factors
 * unless fallbackToDefaults is explicitly requested (or let callers inspect).
 * By default, falls back to VERIFIED_INDIAN_EMISSION_FACTORS only if the table is completely empty;
 * if a row exists with invalid data, it is rejected rather than silently replaced.
 */
export async function getEmissionFactors(): Promise<EmissionFactorSet> {
  const rows = await prisma.emissionFactor.findMany({
    where: {
      factorKey: {
        in: ["electricity_india_cea", "lpg_india_ipcc"],
      },
    },
  });

  if (rows.length === 0) {
    // Table not yet seeded — use the documented verified backend configuration
    return {
      electricity: VERIFIED_INDIAN_EMISSION_FACTORS.electricity_india_cea,
      lpg: VERIFIED_INDIAN_EMISSION_FACTORS.lpg_india_ipcc,
    };
  }

  const byKey = new Map(rows.map((r) => [r.factorKey, r]));
  const elecRow = byKey.get("electricity_india_cea");
  const lpgRow = byKey.get("lpg_india_ipcc");

  const electricity: EmissionFactorMetadata | null = elecRow
    ? {
        factorKey: elecRow.factorKey,
        factorName: elecRow.factorName,
        value: elecRow.value,
        unit: elecRow.unit,
        source: elecRow.source,
        referenceYear: elecRow.referenceYear,
        lastVerifiedAt: elecRow.lastVerifiedAt ? elecRow.lastVerifiedAt.toISOString() : null,
      }
    : null;

  const lpg: EmissionFactorMetadata | null = lpgRow
    ? {
        factorKey: lpgRow.factorKey,
        factorName: lpgRow.factorName,
        value: lpgRow.value,
        unit: lpgRow.unit,
        source: lpgRow.source,
        referenceYear: lpgRow.referenceYear,
        lastVerifiedAt: lpgRow.lastVerifiedAt ? lpgRow.lastVerifiedAt.toISOString() : null,
      }
    : null;

  return {
    electricity: isValidEmissionFactor(electricity) ? electricity : null,
    lpg: isValidEmissionFactor(lpg) ? lpg : null,
  };
}
