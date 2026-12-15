import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { VERIFIED_INDIAN_EMISSION_FACTORS } from "../src/lib/emission-factors";

const prisma = new PrismaClient();

export const DEMO_ACCOUNT = {
  name: "Aarav Mehta",
  email: "owner@beantherecafe.in",
  password: "DemoPassword123!",
  businessName: "Bean There Cafe",
  businessCategory: "Cafe",
  location: "India",
};

export const DEMO_MONTHLY_RECORDS = [
  {
    reportingMonth: "2026-08",
    electricityKwh: 1340,
    waterLitres: 28500,
    wasteKg: 185,
    lpgKg: 142,
    customerCount: 2210,
  },
  {
    reportingMonth: "2026-09",
    electricityKwh: 1290,
    waterLitres: 27200,
    wasteKg: 178,
    lpgKg: 138,
    customerCount: 2180,
  },
  {
    reportingMonth: "2026-10",
    electricityKwh: 1210,
    waterLitres: 26400,
    wasteKg: 168,
    lpgKg: 132,
    customerCount: 2290,
  },
  {
    reportingMonth: "2026-11",
    electricityKwh: 1325,
    waterLitres: 27900,
    wasteKg: 176,
    lpgKg: 140,
    customerCount: 2360,
  },
];

async function main() {
  console.log("Seeding verified emission factors...");
  for (const factor of Object.values(VERIFIED_INDIAN_EMISSION_FACTORS)) {
    await prisma.emissionFactor.upsert({
      where: { factorKey: factor.factorKey },
      update: {
        factorName: factor.factorName,
        value: factor.value,
        unit: factor.unit,
        source: factor.source,
        referenceYear: factor.referenceYear,
        lastVerifiedAt: factor.lastVerifiedAt
          ? new Date(factor.lastVerifiedAt)
          : null,
      },
      create: {
        factorKey: factor.factorKey,
        factorName: factor.factorName,
        value: factor.value,
        unit: factor.unit,
        source: factor.source,
        referenceYear: factor.referenceYear,
        lastVerifiedAt: factor.lastVerifiedAt
          ? new Date(factor.lastVerifiedAt)
          : null,
      },
    });
  }

  console.log("Seeding demonstration restaurant: Bean There Cafe...");
  const passwordHash = await bcrypt.hash(DEMO_ACCOUNT.password, 12);

  const user = await prisma.user.upsert({
    where: { email: DEMO_ACCOUNT.email },
    update: {
      name: DEMO_ACCOUNT.name,
    },
    create: {
      name: DEMO_ACCOUNT.name,
      email: DEMO_ACCOUNT.email,
      passwordHash,
    },
  });

  const business = await prisma.businessProfile.upsert({
    where: { userId: user.id },
    update: {
      businessName: DEMO_ACCOUNT.businessName,
      businessCategory: DEMO_ACCOUNT.businessCategory,
      location: DEMO_ACCOUNT.location,
      isDemo: true,
    },
    create: {
      userId: user.id,
      businessName: DEMO_ACCOUNT.businessName,
      businessCategory: DEMO_ACCOUNT.businessCategory,
      location: DEMO_ACCOUNT.location,
      isDemo: true,
    },
  });

  for (const record of DEMO_MONTHLY_RECORDS) {
    await prisma.monthlyRecord.upsert({
      where: {
        businessId_reportingMonth: {
          businessId: business.id,
          reportingMonth: record.reportingMonth,
        },
      },
      update: {
        electricityKwh: record.electricityKwh,
        waterLitres: record.waterLitres,
        wasteKg: record.wasteKg,
        lpgKg: record.lpgKg,
        customerCount: record.customerCount,
        isDemoData: true,
      },
      create: {
        businessId: business.id,
        reportingMonth: record.reportingMonth,
        electricityKwh: record.electricityKwh,
        waterLitres: record.waterLitres,
        wasteKg: record.wasteKg,
        lpgKg: record.lpgKg,
        customerCount: record.customerCount,
        isDemoData: true,
      },
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
