import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedContext } from "@/lib/auth";
import { monthlyRecordInputSchema } from "@/lib/validation";

export async function GET() {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const records = await prisma.monthlyRecord.findMany({
    where: { businessId: context.business.id },
    orderBy: { reportingMonth: "desc" },
  });

  return NextResponse.json({ records });
}

export async function POST(request: NextRequest) {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = monthlyRecordInputSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Invalid monthly operational record.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const {
      reportingMonth,
      electricityKwh,
      waterLitres,
      wasteKg,
      lpgKg,
      customerCount,
      overwriteExisting,
    } = parsed.data;

    const existing = await prisma.monthlyRecord.findUnique({
      where: {
        businessId_reportingMonth: {
          businessId: context.business.id,
          reportingMonth,
        },
      },
    });

    if (existing && !overwriteExisting) {
      return NextResponse.json(
        {
          error: `A record for ${reportingMonth} already exists. Confirm overwrite to update it.`,
          code: "DUPLICATE_REPORTING_MONTH",
          existingRecord: existing,
        },
        { status: 409 }
      );
    }

    if (existing && overwriteExisting) {
      const updated = await prisma.monthlyRecord.update({
        where: { id: existing.id },
        data: {
          electricityKwh,
          waterLitres,
          wasteKg,
          lpgKg,
          customerCount,
          isDemoData: false,
        },
      });
      return NextResponse.json({ record: updated, overwritten: true }, { status: 200 });
    }

    const created = await prisma.monthlyRecord.create({
      data: {
        businessId: context.business.id,
        reportingMonth,
        electricityKwh,
        waterLitres,
        wasteKg,
        lpgKg,
        customerCount,
        isDemoData: false,
      },
    });

    return NextResponse.json({ record: created, overwritten: false }, { status: 201 });
  } catch (error) {
    console.error("Create monthly record error:", error);
    return NextResponse.json(
      { error: "Failed to save monthly record." },
      { status: 500 }
    );
  }
}
