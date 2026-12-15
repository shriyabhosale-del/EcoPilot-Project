import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedContext } from "@/lib/auth";
import { recommendationPatchSchema } from "@/lib/validation";

export async function PATCH(
  request: NextRequest,
  routeContext: { params: Promise<{ id: string }> }
) {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await routeContext.params;
  if (!id) {
    return NextResponse.json(
      { error: "Recommendation ID is required." },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.recommendation.findFirst({
      where: {
        id,
        businessId: context.business.id,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Recommendation not found." },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = recommendationPatchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Invalid status update payload.",
        },
        { status: 400 }
      );
    }

    const { implementationStatus } = parsed.data;
    const completedAt = implementationStatus === "done" ? new Date() : null;

    // Critical environmental data integrity rule:
    // Updating implementationStatus never modifies measured monthly records
    // or environmentalOutcomeStatus (remains not_yet_measured).
    const updated = await prisma.recommendation.update({
      where: { id: existing.id },
      data: {
        implementationStatus,
        completedAt,
      },
    });

    return NextResponse.json({ recommendation: updated });
  } catch (error) {
    console.error("Update recommendation error:", error);
    return NextResponse.json(
      { error: "Failed to update recommendation status." },
      { status: 500 }
    );
  }
}
