import { EmissionFactorSet, isValidEmissionFactor } from "./emission-factors";

export interface MonthlyRecordMetrics {
  id: string;
  reportingMonth: string;
  electricityKwh: number | null;
  waterLitres: number | null;
  wasteKg: number | null;
  lpgKg: number | null;
  customerCount: number | null;
  isDemoData?: boolean;
}

export interface CarbonCalculationResult {
  available: boolean;
  isPartialFootprint: true;
  scopeDescription: string;
  electricityEmissionsKg: number | null;
  lpgEmissionsKg: number | null;
  totalKgCo2e: number | null;
  unavailableReason: string | null;
  factorsUsed: EmissionFactorSet;
}

export interface ResourceEfficiencyResult {
  electricityPerCustomerKwh: number | null;
  waterPerCustomerLitres: number | null;
  wastePerCustomerKg: number | null;
  unavailableReason: string | null;
}

export interface MetricComparisonResult {
  currentValue: number | null;
  previousValue: number | null;
  percentageChange: number | null;
  direction: "increased" | "decreased" | "unchanged" | "unavailable";
  comparable: boolean;
  unavailableReason: string | null;
}

export interface ElectricityTrendPoint {
  reportingMonth: string;
  label: string;
  electricityKwh: number | null;
  isDemoData: boolean;
}

export interface ElectricityTrendResult {
  points: ElectricityTrendPoint[];
  hasSufficientData: boolean;
  emptyReason: string | null;
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatReportingMonthLabel(reportingMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(reportingMonth);
  if (!match) return reportingMonth;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const date = new Date(Date.UTC(year, monthIndex, 1));
  if (Number.isNaN(date.getTime())) return reportingMonth;
  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function calculateCarbonFootprint(
  record: MonthlyRecordMetrics | null,
  factors: EmissionFactorSet
): CarbonCalculationResult {
  const scopeDescription =
    "Partial operational footprint covering electricity (Scope 2) and LPG (Scope 1) only.";

  if (!record) {
    return {
      available: false,
      isPartialFootprint: true,
      scopeDescription,
      electricityEmissionsKg: null,
      lpgEmissionsKg: null,
      totalKgCo2e: null,
      unavailableReason: "No monthly operational record is available yet.",
      factorsUsed: factors,
    };
  }

  const elecFactorValid = isValidEmissionFactor(factors.electricity);
  const lpgFactorValid = isValidEmissionFactor(factors.lpg);

  if (!elecFactorValid || !lpgFactorValid) {
    const missingFactors: string[] = [];
    if (!elecFactorValid) missingFactors.push("electricity grid emission factor");
    if (!lpgFactorValid) missingFactors.push("LPG emission factor");
    return {
      available: false,
      isPartialFootprint: true,
      scopeDescription,
      electricityEmissionsKg:
        elecFactorValid && record.electricityKwh !== null
          ? roundTo(record.electricityKwh * factors.electricity!.value, 2)
          : null,
      lpgEmissionsKg:
        lpgFactorValid && record.lpgKg !== null
          ? roundTo(record.lpgKg * factors.lpg!.value, 2)
          : null,
      totalKgCo2e: null,
      unavailableReason: `Carbon calculation unavailable because verified ${missingFactors.join(
        " and "
      )} data could not be verified.`,
      factorsUsed: factors,
    };
  }

  const electricityEmissionsKg =
    record.electricityKwh !== null
      ? roundTo(record.electricityKwh * factors.electricity!.value, 2)
      : null;

  const lpgEmissionsKg =
    record.lpgKg !== null ? roundTo(record.lpgKg * factors.lpg!.value, 2) : null;

  if (electricityEmissionsKg === null || lpgEmissionsKg === null) {
    const missingInputs: string[] = [];
    if (electricityEmissionsKg === null) missingInputs.push("electricity consumption");
    if (lpgEmissionsKg === null) missingInputs.push("LPG consumption");

    return {
      available: false,
      isPartialFootprint: true,
      scopeDescription,
      electricityEmissionsKg,
      lpgEmissionsKg,
      totalKgCo2e: null,
      unavailableReason: `Complete partial carbon footprint unavailable because ${missingInputs.join(
        " and "
      )} is missing for ${record.reportingMonth}.`,
      factorsUsed: factors,
    };
  }

  return {
    available: true,
    isPartialFootprint: true,
    scopeDescription,
    electricityEmissionsKg,
    lpgEmissionsKg,
    totalKgCo2e: roundTo(electricityEmissionsKg + lpgEmissionsKg, 2),
    unavailableReason: null,
    factorsUsed: factors,
  };
}

export function calculateResourceEfficiency(
  record: MonthlyRecordMetrics | null
): ResourceEfficiencyResult {
  if (!record) {
    return {
      electricityPerCustomerKwh: null,
      waterPerCustomerLitres: null,
      wastePerCustomerKg: null,
      unavailableReason: "No monthly record available.",
    };
  }

  if (record.customerCount === null || record.customerCount <= 0) {
    return {
      electricityPerCustomerKwh: null,
      waterPerCustomerLitres: null,
      wastePerCustomerKg: null,
      unavailableReason:
        record.customerCount === 0
          ? "Customer count is 0 for this period; per-customer ratios are unavailable."
          : "Customer count is missing for this period; per-customer ratios are unavailable.",
    };
  }

  const customers = record.customerCount;
  return {
    electricityPerCustomerKwh:
      record.electricityKwh !== null ? roundTo(record.electricityKwh / customers, 3) : null,
    waterPerCustomerLitres:
      record.waterLitres !== null ? roundTo(record.waterLitres / customers, 3) : null,
    wastePerCustomerKg:
      record.wasteKg !== null ? roundTo(record.wasteKg / customers, 3) : null,
    unavailableReason: null,
  };
}

export function calculatePercentageChange(
  currentValue: number | null,
  previousValue: number | null
): MetricComparisonResult {
  if (currentValue === null) {
    return {
      currentValue: null,
      previousValue,
      percentageChange: null,
      direction: "unavailable",
      comparable: false,
      unavailableReason: "Current month value is missing.",
    };
  }

  if (previousValue === null) {
    return {
      currentValue,
      previousValue: null,
      percentageChange: null,
      direction: "unavailable",
      comparable: false,
      unavailableReason: "No previous month data available for comparison.",
    };
  }

  if (previousValue === 0) {
    return {
      currentValue,
      previousValue: 0,
      percentageChange: null,
      direction: "unavailable",
      comparable: false,
      unavailableReason:
        "Previous month value was 0, so percentage change cannot be calculated reliably.",
    };
  }

  const rawChange = ((currentValue - previousValue) / previousValue) * 100;
  const percentageChange = roundTo(rawChange, 1);

  let direction: "increased" | "decreased" | "unchanged" = "unchanged";
  if (percentageChange > 0) direction = "increased";
  else if (percentageChange < 0) direction = "decreased";

  return {
    currentValue,
    previousValue,
    percentageChange,
    direction,
    comparable: true,
    unavailableReason: null,
  };
}

export function buildElectricityTrend(
  records: MonthlyRecordMetrics[]
): ElectricityTrendResult {
  const sorted = [...records].sort((a, b) =>
    a.reportingMonth.localeCompare(b.reportingMonth)
  );
  const lastThree = sorted.slice(-3);

  const points: ElectricityTrendPoint[] = lastThree.map((rec) => ({
    reportingMonth: rec.reportingMonth,
    label: formatReportingMonthLabel(rec.reportingMonth),
    electricityKwh: rec.electricityKwh,
    isDemoData: Boolean(rec.isDemoData),
  }));

  const measurablePoints = points.filter((p) => p.electricityKwh !== null);
  if (measurablePoints.length < 2) {
    return {
      points,
      hasSufficientData: false,
      emptyReason:
        measurablePoints.length === 0
          ? "No electricity consumption records available yet. Add monthly data to view the trend."
          : "At least two reporting months with electricity measurements are required to display a trend.",
    };
  }

  return {
    points,
    hasSufficientData: true,
    emptyReason: null,
  };
}
