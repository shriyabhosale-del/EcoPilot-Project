import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedContext } from "@/lib/auth";
import { monthlyRecordUpdateSchema } from "@/lib/validation";

export async function PUT(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await routeContext.params;
  if (!id) {
    return NextResponse.json({ error: "Record ID is required." }, { status: 400 });
  }

  try {
    const existing = await prisma.monthlyRecord.findFirst({
      where: {
        id,
        businessId: context.business.id,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Monthly record not found." },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = monthlyRecordUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Invalid monthly record update.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const nextMonth = parsed.data.reportingMonth ?? existing.reportingMonth;
    if (nextMonth !== existing.reportingMonth) {
      const collision = await prisma.monthlyRecord.findUnique({
        where: {
          businessId_reportingMonth: {
            businessId: context.business.id,
            reportingMonth: nextMonth,
          },
        },
      });
      if (collision) {
        return NextResponse.json(
          {
            error: `A record for ${nextMonth} already exists.`,
            code: "DUPLICATE_REPORTING_MONTH",
          },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.monthlyRecord.update({
      where: { id: existing.id },
      data: {
        reportingMonth: nextMonth,
        electricityKwh: parsed.data.electricityKwh,
        waterLitres: parsed.data.waterLitres,
        wasteKg: parsed.data.wasteKg,
        lpgKg: parsed.data.lpgKg,
        customerCount: parsed.data.customerCount,
        isDemoData: false,
      },
    });

    return NextResponse.json({ record: updated });
  } catch (error) {
    console.error("Update monthly record error:", error);
    return NextResponse.json(
      { error: "Failed to update monthly record." },
      { status: 500 }
    );
  }
}
