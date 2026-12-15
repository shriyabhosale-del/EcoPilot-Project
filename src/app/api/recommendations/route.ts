import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedContext } from "@/lib/auth";
import { recommendationCreateSchema } from "@/lib/validation";

export async function GET() {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [recommendations, records] = await Promise.all([
    prisma.recommendation.findMany({
      where: { businessId: context.business.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.monthlyRecord.findMany({
      where: { businessId: context.business.id },
      select: {
        id: true,
        reportingMonth: true,
        electricityKwh: true,
        waterLitres: true,
        wasteKg: true,
        lpgKg: true,
        customerCount: true,
        isDemoData: true,
      },
    }),
  ]);

  const recordMap = new Map(records.map((r) => [r.id, r]));

  const enriched = recommendations.map((rec) => ({
    ...rec,
    supportingRecords: rec.supportingRecordIds
      .map((id) => recordMap.get(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r)),
  }));

  return NextResponse.json({ recommendations: enriched });
}

export async function POST(request: NextRequest) {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = recommendationCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Invalid recommendation payload.",
        },
        { status: 400 }
      );
    }

    const {
      actionTitle,
      category,
      description,
      reason,
      supportingRecordIds,
      estimatedCostInr,
      estimatedAnnualSavingsInr,
      confidence,
    } = parsed.data;

    let verifiedSupportingIds: string[] = [];
    if (supportingRecordIds.length > 0) {
      const ownedRecords = await prisma.monthlyRecord.findMany({
        where: {
          businessId: context.business.id,
          id: { in: supportingRecordIds },
        },
        select: { id: true },
      });
      verifiedSupportingIds = ownedRecords.map((r) => r.id);
    }

    const created = await prisma.recommendation.create({
      data: {
        businessId: context.business.id,
        actionTitle,
        category,
        description,
        reason,
        supportingRecordIds: verifiedSupportingIds,
        estimatedCostInr,
        estimatedAnnualSavingsInr,
        confidence,
        implementationStatus: "pending",
        environmentalOutcomeStatus: "not_yet_measured",
      },
    });

    return NextResponse.json({ recommendation: created }, { status: 201 });
  } catch (error) {
    console.error("Create recommendation error:", error);
    return NextResponse.json(
      { error: "Failed to save recommendation." },
      { status: 500 }
    );
  }
}
