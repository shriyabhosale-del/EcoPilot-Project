import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { getAuthenticatedContext } from "@/lib/auth";
import { getEmissionFactors } from "@/lib/emission-factors";
import { AiServiceError, askEcoPilot } from "@/lib/groq";
import { chatRequestSchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requestedConversationId = request.nextUrl.searchParams.get("conversationId");

  let conversationId = requestedConversationId;
  if (!conversationId) {
    const latestMessage = await prisma.chatMessage.findFirst({
      where: {
        businessId: context.business.id,
        userId: context.user.id,
      },
      orderBy: { createdAt: "desc" },
      select: { conversationId: true },
    });
    conversationId = latestMessage?.conversationId ?? null;
  }

  if (!conversationId) {
    return NextResponse.json({
      conversationId: null,
      messages: [],
    });
  }

  const messages = await prisma.chatMessage.findMany({
    where: {
      businessId: context.business.id,
      userId: context.user.id,
      conversationId,
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    conversationId,
    messages,
  });
}

export async function POST(request: NextRequest) {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = chatRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid chat request.",
        },
        { status: 400 }
      );
    }

    const { question } = parsed.data;
    const conversationId = parsed.data.conversationId || randomUUID();

    const [records, factors, existingRecommendations] = await Promise.all([
      prisma.monthlyRecord.findMany({
        where: { businessId: context.business.id },
        orderBy: { reportingMonth: "asc" },
      }),
      getEmissionFactors(),
      prisma.recommendation.findMany({
        where: { businessId: context.business.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const outcome = await askEcoPilot(question, {
      businessName: context.business.businessName,
      businessCategory: context.business.businessCategory,
      location: context.business.location,
      isDemoBusiness: context.business.isDemo,
      records: records.map((r) => ({
        id: r.id,
        reportingMonth: r.reportingMonth,
        electricityKwh: r.electricityKwh,
        waterLitres: r.waterLitres,
        wasteKg: r.wasteKg,
        lpgKg: r.lpgKg,
        customerCount: r.customerCount,
        isDemoData: r.isDemoData,
      })),
      factors,
      existingRecommendations: existingRecommendations.map((rec) => ({
        id: rec.id,
        actionTitle: rec.actionTitle,
        category: rec.category,
        implementationStatus: rec.implementationStatus,
        environmentalOutcomeStatus: rec.environmentalOutcomeStatus,
        createdAt: rec.createdAt.toISOString(),
      })),
    });

    const persisted = await prisma.$transaction(async (tx) => {
      const userMessage = await tx.chatMessage.create({
        data: {
          businessId: context.business.id,
          userId: context.user.id,
          conversationId,
          role: "user",
          content: question,
        },
      });

      let persistedRecommendation = null;
      if (outcome.sanitizedRecommendation) {
        persistedRecommendation = await tx.recommendation.create({
          data: {
            businessId: context.business.id,
            actionTitle: outcome.sanitizedRecommendation.action_title,
            category: outcome.sanitizedRecommendation.category,
            description: outcome.sanitizedRecommendation.description,
            reason: outcome.sanitizedRecommendation.reason,
            supportingRecordIds:
              outcome.sanitizedRecommendation.supporting_record_ids,
            estimatedCostInr: outcome.sanitizedRecommendation.estimated_cost_inr,
            estimatedAnnualSavingsInr:
              outcome.sanitizedRecommendation.estimated_annual_savings_inr,
            confidence: outcome.sanitizedRecommendation.confidence,
            implementationStatus: "pending",
            environmentalOutcomeStatus: "not_yet_measured",
          },
        });
      }

      const assistantMessage = await tx.chatMessage.create({
        data: {
          businessId: context.business.id,
          userId: context.user.id,
          conversationId,
          role: "assistant",
          content: outcome.response.answer,
          metadata: {
            data_sources: outcome.response.data_sources,
            needs_more_data: outcome.response.needs_more_data,
            missing_data_fields: outcome.response.missing_data_fields,
            suggested_follow_up: outcome.response.suggested_follow_up,
            recommendation_id: persistedRecommendation?.id ?? null,
            duplicate_recommendation_skipped:
              outcome.duplicateRecommendationSkipped,
            rejected_citations_count: outcome.rejectedDataSources.length,
          },
        },
      });

      return {
        userMessage,
        assistantMessage,
        persistedRecommendation,
      };
    });

    return NextResponse.json({
      conversationId,
      userMessage: persisted.userMessage,
      assistantMessage: persisted.assistantMessage,
      structuredResponse: outcome.response,
      persistedRecommendation: persisted.persistedRecommendation,
      duplicateRecommendationSkipped: outcome.duplicateRecommendationSkipped,
    });
  } catch (error) {
    if (error instanceof AiServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    console.error("Chat endpoint error:", error);
    return NextResponse.json(
      { error: "Failed to process Ask EcoPilot request." },
      { status: 500 }
    );
  }
}
