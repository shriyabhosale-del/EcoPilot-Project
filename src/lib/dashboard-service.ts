import { prisma } from "./prisma";
import { getEmissionFactors } from "./emission-factors";
import {
  buildElectricityTrend,
  calculateCarbonFootprint,
  calculatePercentageChange,
  calculateResourceEfficiency,
  formatReportingMonthLabel,
  MonthlyRecordMetrics,
} from "./calculations";

export async function getDashboardDataForBusiness(businessId: string) {
  const [business, rawRecords, factors] = await Promise.all([
    prisma.businessProfile.findUnique({
      where: { id: businessId },
      select: {
        id: true,
        businessName: true,
        businessCategory: true,
        location: true,
        isDemo: true,
      },
    }),
    prisma.monthlyRecord.findMany({
      where: { businessId },
      orderBy: { reportingMonth: "asc" },
    }),
    getEmissionFactors(),
  ]);

  if (!business) {
    return null;
  }

  const records: MonthlyRecordMetrics[] = rawRecords.map((r) => ({
    id: r.id,
    reportingMonth: r.reportingMonth,
    electricityKwh: r.electricityKwh,
    waterLitres: r.waterLitres,
    wasteKg: r.wasteKg,
    lpgKg: r.lpgKg,
    customerCount: r.customerCount,
    isDemoData: r.isDemoData,
  }));

  const latestRecord =
    records.length > 0 ? records[records.length - 1] : null;
  const previousRecord =
    records.length > 1 ? records[records.length - 2] : null;

  const latestCarbon = calculateCarbonFootprint(latestRecord, factors);
  const previousCarbon = previousRecord
    ? calculateCarbonFootprint(previousRecord, factors)
    : null;

  const efficiency = calculateResourceEfficiency(latestRecord);
  const electricityTrend = buildElectricityTrend(records);

  const comparisons = {
    electricity: calculatePercentageChange(
      latestRecord?.electricityKwh ?? null,
      previousRecord?.electricityKwh ?? null
    ),
    water: calculatePercentageChange(
      latestRecord?.waterLitres ?? null,
      previousRecord?.waterLitres ?? null
    ),
    waste: calculatePercentageChange(
      latestRecord?.wasteKg ?? null,
      previousRecord?.wasteKg ?? null
    ),
    lpg: calculatePercentageChange(
      latestRecord?.lpgKg ?? null,
      previousRecord?.lpgKg ?? null
    ),
    carbon: calculatePercentageChange(
      latestCarbon.totalKgCo2e,
      previousCarbon?.totalKgCo2e ?? null
    ),
  };

  return {
    business,
    latestRecord: latestRecord
      ? {
          ...latestRecord,
          label: formatReportingMonthLabel(latestRecord.reportingMonth),
        }
      : null,
    previousRecord: previousRecord
      ? {
          ...previousRecord,
          label: formatReportingMonthLabel(previousRecord.reportingMonth),
        }
      : null,
    comparisons,
    carbon: latestCarbon,
    efficiency,
    electricityTrend,
    totalRecordsCount: records.length,
    hasDemoRecords: records.some((r) => r.isDemoData),
  };
}
