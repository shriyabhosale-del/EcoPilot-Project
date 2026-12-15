import Groq from "groq-sdk";
import {
  CarbonCalculationResult,
  MonthlyRecordMetrics,
  ResourceEfficiencyResult,
  calculateCarbonFootprint,
  calculatePercentageChange,
  calculateResourceEfficiency,
} from "./calculations";
import { EmissionFactorSet } from "./emission-factors";
import {
  AskEcoPilotAiResponse,
  VALID_AI_METRICS,
  VALID_AI_SOURCES,
  ValidatedDataSource,
  ValidatedRecommendationPayload,
  askEcoPilotAiResponseSchema,
} from "./validation";

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
const GROQ_TIMEOUT_MS = 25_000;

export const ASK_ECOPILOT_JSON_SCHEMA = {
  type: "object",
  properties: {
    question: { type: "string" },
    answer: { type: "string" },
    data_sources: {
      type: "array",
      items: {
        type: "object",
        properties: {
          source: { type: "string" },
          record_id: { type: "string" },
          metric: { type: "string" },
          period: { type: "string" },
          value: { type: "number" },
          unit: { type: "string" },
        },
        required: ["source", "record_id", "metric", "period", "value", "unit"],
        additionalProperties: false,
      },
    },
    needs_more_data: { type: "boolean" },
    missing_data_fields: {
      type: "array",
      items: { type: "string" },
    },
    recommendation: {
      anyOf: [
        {
          type: "object",
          properties: {
            action_title: { type: "string" },
            category: {
              type: "string",
              enum: ["electricity", "water", "waste", "lpg", "general"],
            },
            description: { type: "string" },
            reason: { type: "string" },
            supporting_record_ids: {
              type: "array",
              items: { type: "string" },
            },
            estimated_cost_inr: {
              anyOf: [{ type: "number" }, { type: "null" }],
            },
            estimated_annual_savings_inr: {
              anyOf: [{ type: "number" }, { type: "null" }],
            },
            confidence: {
              type: "string",
              enum: ["low", "medium", "high"],
            },
          },
          required: [
            "action_title",
            "category",
            "description",
            "reason",
            "supporting_record_ids",
            "estimated_cost_inr",
            "estimated_annual_savings_inr",
            "confidence",
          ],
          additionalProperties: false,
        },
        { type: "null" },
      ],
    },
    suggested_follow_up: { type: "string" },
  },
  required: [
    "question",
    "answer",
    "data_sources",
    "needs_more_data",
    "missing_data_fields",
    "recommendation",
    "suggested_follow_up",
  ],
  additionalProperties: false,
} as const;

export class AiServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 502, code = "AI_SERVICE_ERROR") {
    super(message);
    this.name = "AiServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface ExistingRecommendationSummary {
  id: string;
  actionTitle: string;
  category: string;
  implementationStatus: string;
  environmentalOutcomeStatus: string;
  createdAt: string;
}

export interface AiBusinessContext {
  businessName: string;
  businessCategory: string;
  location: string;
  isDemoBusiness: boolean;
  records: MonthlyRecordMetrics[];
  factors: EmissionFactorSet;
  existingRecommendations: ExistingRecommendationSummary[];
}

export interface RecordComputedSummary {
  record: MonthlyRecordMetrics;
  carbon: CarbonCalculationResult;
  efficiency: ResourceEfficiencyResult;
}

export interface ValidatedAiOutcome {
  response: AskEcoPilotAiResponse;
  rejectedDataSources: Array<{ reason: string; raw: unknown }>;
  duplicateRecommendationSkipped: boolean;
  sanitizedRecommendation: ValidatedRecommendationPayload | null;
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isDuplicateRecommendation(
  candidateTitle: string,
  candidateCategory: string,
  existing: ExistingRecommendationSummary[]
): boolean {
  const normCandidate = normalizeTitle(candidateTitle);
  const candidateTokens = new Set(
    normCandidate.split(" ").filter((w) => w.length > 2)
  );

  for (const item of existing) {
    const normExisting = normalizeTitle(item.actionTitle);
    if (normCandidate === normExisting) return true;

    if (item.category === candidateCategory && candidateTokens.size > 0) {
      const existingTokens = new Set(
        normExisting.split(" ").filter((w) => w.length > 2)
      );
      if (existingTokens.size === 0) continue;
      let intersection = 0;
      for (const t of candidateTokens) {
        if (existingTokens.has(t)) intersection++;
      }
      const union = new Set([...candidateTokens, ...existingTokens]).size;
      const jaccard = union > 0 ? intersection / union : 0;
      if (jaccard >= 0.72) {
        return true;
      }
    }
  }
  return false;
}

function getExpectedMetricValue(
  computed: RecordComputedSummary,
  source: string,
  metric: string
): number | null {
  const { record, carbon, efficiency } = computed;
  if (source === "monthly_records") {
    switch (metric) {
      case "electricity":
        return record.electricityKwh;
      case "water":
        return record.waterLitres;
      case "waste":
        return record.wasteKg;
      case "lpg":
        return record.lpgKg;
      case "customer_count":
        return record.customerCount;
      default:
        return null;
    }
  }
  if (source === "backend_calculations") {
    switch (metric) {
      case "carbon_footprint":
        return carbon.totalKgCo2e;
      case "electricity_per_customer":
        return efficiency.electricityPerCustomerKwh;
      case "water_per_customer":
        return efficiency.waterPerCustomerLitres;
      case "waste_per_customer":
        return efficiency.wastePerCustomerKg;
      default:
        return null;
    }
  }
  return null;
}

function numbersRoughlyEqual(a: number, b: number): boolean {
  const tolerance = Math.max(0.1, Math.abs(b) * 0.01);
  return Math.abs(a - b) <= tolerance;
}

export function buildComputedSummaries(
  records: MonthlyRecordMetrics[],
  factors: EmissionFactorSet
): RecordComputedSummary[] {
  const sorted = [...records].sort((a, b) =>
    a.reportingMonth.localeCompare(b.reportingMonth)
  );
  return sorted.map((record) => ({
    record,
    carbon: calculateCarbonFootprint(record, factors),
    efficiency: calculateResourceEfficiency(record),
  }));
}

/**
 * Independently validates raw JSON from Groq against the strict schema and
 * verifies all record IDs, metric names, and numerical values against actual
 * restaurant records and backend calculations.
 */
export function validateAndSanitizeAiResponse(
  rawContent: string,
  context: AiBusinessContext,
  originalQuestion: string
): ValidatedAiOutcome {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawContent);
  } catch {
    throw new AiServiceError(
      "EcoPilot AI returned malformed JSON that could not be parsed.",
      502,
      "AI_MALFORMED_JSON"
    );
  }

  const schemaCheck = askEcoPilotAiResponseSchema.safeParse(parsedJson);
  if (!schemaCheck.success) {
    throw new AiServiceError(
      "EcoPilot AI response failed strict schema validation.",
      502,
      "AI_SCHEMA_VALIDATION_FAILED"
    );
  }

  const data = schemaCheck.data;
  const computedList = buildComputedSummaries(context.records, context.factors);
  const computedByRecordId = new Map<string, RecordComputedSummary>(
    computedList.map((item) => [item.record.id, item])
  );

  const validDataSources: ValidatedDataSource[] = [];
  const rejectedDataSources: Array<{ reason: string; raw: unknown }> = [];

  for (const ds of data.data_sources) {
    if (!VALID_AI_SOURCES.has(ds.source)) {
      rejectedDataSources.push({
        reason: `Unsupported source "${ds.source}"`,
        raw: ds,
      });
      continue;
    }
    if (!VALID_AI_METRICS.has(ds.metric)) {
      rejectedDataSources.push({
        reason: `Unsupported metric "${ds.metric}"`,
        raw: ds,
      });
      continue;
    }

    if (ds.source === "monthly_records" || ds.source === "backend_calculations") {
      const target = computedByRecordId.get(ds.record_id);
      if (!target) {
        rejectedDataSources.push({
          reason: `Record ID "${ds.record_id}" does not belong to this restaurant or does not exist`,
          raw: ds,
        });
        continue;
      }
      if (ds.period !== target.record.reportingMonth) {
        rejectedDataSources.push({
          reason: `Period "${ds.period}" does not match record period "${target.record.reportingMonth}"`,
          raw: ds,
        });
        continue;
      }
      const expectedValue = getExpectedMetricValue(target, ds.source, ds.metric);
      if (expectedValue === null || !numbersRoughlyEqual(ds.value, expectedValue)) {
        rejectedDataSources.push({
          reason: `Cited value ${ds.value} for ${ds.metric} does not match stored/calculated value ${expectedValue}`,
          raw: ds,
        });
        continue;
      }
    }

    validDataSources.push(ds);
  }

  let sanitizedRecommendation: ValidatedRecommendationPayload | null = null;
  let duplicateRecommendationSkipped = false;

  if (data.recommendation) {
    const validSupportingIds = Array.from(
      new Set(
        data.recommendation.supporting_record_ids.filter((id) =>
          computedByRecordId.has(id)
        )
      )
    );

    if (
      isDuplicateRecommendation(
        data.recommendation.action_title,
        data.recommendation.category,
        context.existingRecommendations
      )
    ) {
      duplicateRecommendationSkipped = true;
    } else {
      sanitizedRecommendation = {
        ...data.recommendation,
        supporting_record_ids: validSupportingIds,
      };
    }
  }

  return {
    response: {
      ...data,
      question: originalQuestion,
      data_sources: validDataSources,
      recommendation: sanitizedRecommendation,
    },
    rejectedDataSources,
    duplicateRecommendationSkipped,
    sanitizedRecommendation,
  };
}

export function buildAskEcoPilotPromptContext(context: AiBusinessContext): string {
  const computedList = buildComputedSummaries(context.records, context.factors);
  const latest = computedList.length > 0 ? computedList[computedList.length - 1] : null;
  const previous = computedList.length > 1 ? computedList[computedList.length - 2] : null;

  const comparisons =
    latest && previous
      ? {
          current_period: latest.record.reportingMonth,
          previous_period: previous.record.reportingMonth,
          electricity_mom: calculatePercentageChange(
            latest.record.electricityKwh,
            previous.record.electricityKwh
          ),
          water_mom: calculatePercentageChange(
            latest.record.waterLitres,
            previous.record.waterLitres
          ),
          waste_mom: calculatePercentageChange(
            latest.record.wasteKg,
            previous.record.wasteKg
          ),
          lpg_mom: calculatePercentageChange(latest.record.lpgKg, previous.record.lpgKg),
          carbon_mom: calculatePercentageChange(
            latest.carbon.totalKgCo2e,
            previous.carbon.totalKgCo2e
          ),
        }
      : null;

  const payload = {
    restaurant: {
      name: context.businessName,
      category: context.businessCategory,
      location: context.location,
      contains_demonstration_data: context.isDemoBusiness,
    },
    emission_factors: {
      electricity: context.factors.electricity,
      lpg: context.factors.lpg,
      carbon_scope_note:
        "Partial operational footprint covering electricity (Scope 2) and LPG (Scope 1) only.",
    },
    monthly_records_chronological: computedList.map((item) => ({
      record_id: item.record.id,
      reporting_month: item.record.reportingMonth,
      is_demo_data: Boolean(item.record.isDemoData),
      measured_inputs: {
        electricity_kwh: item.record.electricityKwh,
        water_litres: item.record.waterLitres,
        waste_kg: item.record.wasteKg,
        lpg_kg: item.record.lpgKg,
        customer_count: item.record.customerCount,
      },
      backend_calculated_metrics: {
        electricity_emissions_kg_co2e: item.carbon.electricityEmissionsKg,
        lpg_emissions_kg_co2e: item.carbon.lpgEmissionsKg,
        partial_carbon_footprint_kg_co2e: item.carbon.totalKgCo2e,
        carbon_unavailable_reason: item.carbon.unavailableReason,
        electricity_per_customer_kwh: item.efficiency.electricityPerCustomerKwh,
        water_per_customer_litres: item.efficiency.waterPerCustomerLitres,
        waste_per_customer_kg: item.efficiency.wastePerCustomerKg,
        efficiency_unavailable_reason: item.efficiency.unavailableReason,
      },
    })),
    latest_vs_previous_comparisons: comparisons,
    existing_recommendations: context.existingRecommendations,
  };

  return JSON.stringify(payload, null, 2);
}

export const ASK_ECOPILOT_SYSTEM_PROMPT = `You are EcoPilot, an AI sustainability advisor for small and medium-sized cafes and restaurants in India.

STRICT GROUNDING & INTEGRITY RULES:
1. Base every answer strictly on the JSON context provided by the backend. Never invent consumption numbers, dates, record IDs, or trends.
2. Never recalculate or alter backend-computed carbon or efficiency numbers; cite the exact values provided.
3. Clearly distinguish measured operational data from estimates (such as estimated cost or savings in INR).
4. If records are marked is_demo_data: true, note clearly when relevant that they are demonstration records.
5. If data is missing or insufficient to answer a question (for example, 0 records, fewer than 2 months for a comparison, or null metrics), set "needs_more_data": true, list the missing items in "missing_data_fields", and explain the limitation clearly.
6. Never claim that marking a recommendation as "done" has already reduced consumption. Environmental outcomes are "not_yet_measured" until new monthly measurements are entered.
7. Only generate a "recommendation" object when it adds genuine practical value for an Indian cafe/restaurant and does NOT duplicate any item in "existing_recommendations". Otherwise set "recommendation": null.
8. When citing "data_sources", use ONLY exact record_id, period, metric, and value entries from the provided context. Valid source values: "monthly_records" or "backend_calculations". Valid metric values: "electricity", "water", "waste", "lpg", "customer_count", "carbon_footprint", "electricity_per_customer", "water_per_customer", "waste_per_customer".
9. If estimated_cost_inr or estimated_annual_savings_inr cannot be estimated reliably, set them to null.
10. Return ONLY valid JSON matching the exact schema.`;

export interface GroqCompletionRunner {
  createStructuredCompletion(params: {
    model: string;
    systemPrompt: string;
    userPrompt: string;
    timeoutMs: number;
  }): Promise<string>;
}

const defaultGroqRunner: GroqCompletionRunner = {
  async createStructuredCompletion({
    model,
    systemPrompt,
    userPrompt,
    timeoutMs,
  }) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey || apiKey === "gsk_your_groq_api_key_here") {
      throw new AiServiceError(
        "GROQ_API_KEY is not configured. Add a valid Groq API key to .env on the server.",
        503,
        "GROQ_NOT_CONFIGURED"
      );
    }

    const client = new Groq({
      apiKey,
      timeout: timeoutMs,
      maxRetries: 1,
    });

    try {
      const completion = await client.chat.completions.create({
        model,
        temperature: 0.2,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "ask_ecopilot_response",
            strict: true,
            schema: ASK_ECOPILOT_JSON_SCHEMA as unknown as Record<string, unknown>,
          },
        } as unknown as { type: "json_object" },
      });

      const content = completion.choices?.[0]?.message?.content;
      if (!content) {
        throw new AiServiceError(
          "Groq returned an empty response.",
          502,
          "AI_EMPTY_RESPONSE"
        );
      }
      return content;
    } catch (error) {
      if (error instanceof AiServiceError) throw error;
      const errObj = error as { status?: number; name?: string; message?: string };
      if (
        errObj?.name === "APIConnectionTimeoutError" ||
        errObj?.name === "AbortError" ||
        errObj?.message?.toLowerCase().includes("timeout")
      ) {
        throw new AiServiceError(
          "EcoPilot AI request timed out. Please try again.",
          504,
          "AI_TIMEOUT"
        );
      }
      if (errObj?.status === 401 || errObj?.status === 403) {
        throw new AiServiceError(
          "Groq authentication failed. Check GROQ_API_KEY configuration on the server.",
          503,
          "GROQ_AUTH_FAILED"
        );
      }
      throw new AiServiceError(
        "Unable to reach EcoPilot AI service right now. Please try again shortly.",
        502,
        "GROQ_API_FAILURE"
      );
    }
  },
};

export async function askEcoPilot(
  question: string,
  context: AiBusinessContext,
  runner: GroqCompletionRunner = defaultGroqRunner
): Promise<ValidatedAiOutcome> {
  const model = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL;
  const serializedContext = buildAskEcoPilotPromptContext(context);

  const userPrompt = `Restaurant Sustainability Context (Authoritative Backend Data):
${serializedContext}

User Question:
${question}

Respond with valid JSON adhering to the schema.`;

  const rawContent = await runner.createStructuredCompletion({
    model,
    systemPrompt: ASK_ECOPILOT_SYSTEM_PROMPT,
    userPrompt,
    timeoutMs: GROQ_TIMEOUT_MS,
  });

  return validateAndSanitizeAiResponse(rawContent, context, question);
}
