import { describe, expect, it } from "vitest";
import {
  AiBusinessContext,
  AiServiceError,
  askEcoPilot,
  validateAndSanitizeAiResponse,
} from "@/lib/groq";
import { VERIFIED_INDIAN_EMISSION_FACTORS } from "@/lib/emission-factors";

const BASE_CONTEXT: AiBusinessContext = {
  businessName: "Bean There Cafe",
  businessCategory: "Cafe",
  location: "India",
  isDemoBusiness: true,
  factors: {
    electricity: VERIFIED_INDIAN_EMISSION_FACTORS.electricity_india_cea,
    lpg: VERIFIED_INDIAN_EMISSION_FACTORS.lpg_india_ipcc,
  },
  records: [
    {
      id: "rec-oct",
      reportingMonth: "2026-10",
      electricityKwh: 1210,
      waterLitres: 26400,
      wasteKg: 168,
      lpgKg: 132,
      customerCount: 2290,
      isDemoData: true,
    },
    {
      id: "rec-nov",
      reportingMonth: "2026-11",
      electricityKwh: 1325,
      waterLitres: 27900,
      wasteKg: 176,
      lpgKg: 140,
      customerCount: 2360,
      isDemoData: true,
    },
  ],
  existingRecommendations: [],
};

describe("Ask EcoPilot AI Integration & Validation", () => {
  it("accepts and validates a well-formed Groq response with matching DB record references", async () => {
    const validPayload = JSON.stringify({
      question: "How much electricity did my restaurant consume last month?",
      answer:
        "In 2026-11 (demonstration data), Bean There Cafe consumed 1,325 kWh of electricity, up 9.5% from 1,210 kWh in 2026-10.",
      data_sources: [
        {
          source: "monthly_records",
          record_id: "rec-nov",
          metric: "electricity",
          period: "2026-11",
          value: 1325,
          unit: "kWh",
        },
      ],
      needs_more_data: false,
      missing_data_fields: [],
      recommendation: {
        action_title: "Service AC filters and set thermostat to 24C",
        category: "electricity",
        description:
          "Clean cafe split-AC filters monthly and standardize cooling setpoints at 24C during service hours.",
        reason:
          "Electricity increased from 1,210 kWh in 2026-10 to 1,325 kWh in 2026-11.",
        supporting_record_ids: ["rec-oct", "rec-nov"],
        estimated_cost_inr: 1500,
        estimated_annual_savings_inr: 12000,
        confidence: "medium",
      },
      suggested_follow_up: "What is contributing to my carbon footprint?",
    });

    const outcome = await askEcoPilot(
      "How much electricity did my restaurant consume last month?",
      BASE_CONTEXT,
      {
        createStructuredCompletion: async () => validPayload,
      }
    );

    expect(outcome.response.data_sources).toHaveLength(1);
    expect(outcome.rejectedDataSources).toHaveLength(0);
    expect(outcome.sanitizedRecommendation?.action_title).toContain("AC filters");
    expect(outcome.sanitizedRecommendation?.supporting_record_ids).toEqual([
      "rec-oct",
      "rec-nov",
    ]);
  });

  it("rejects malformed JSON from Groq", async () => {
    await expect(
      askEcoPilot("Test question", BASE_CONTEXT, {
        createStructuredCompletion: async () => "{not valid json",
      })
    ).rejects.toMatchObject({
      code: "AI_MALFORMED_JSON",
      statusCode: 502,
    });
  });

  it("rejects schema-invalid AI responses", () => {
    const missingRequired = JSON.stringify({
      question: "Hello",
      answer: "Hi",
    });

    expect(() =>
      validateAndSanitizeAiResponse(missingRequired, BASE_CONTEXT, "Hello")
    ).toThrowError(AiServiceError);
  });

  it("strips invalid or cross-restaurant record IDs and fabricated metric values", () => {
    const forgedPayload = JSON.stringify({
      question: "How much electricity?",
      answer: "Some answer.",
      data_sources: [
        {
          source: "monthly_records",
          record_id: "other-restaurant-rec-999",
          metric: "electricity",
          period: "2026-11",
          value: 9999,
          unit: "kWh",
        },
        {
          source: "monthly_records",
          record_id: "rec-nov",
          metric: "electricity",
          period: "2026-11",
          value: 5000, // fabricated value != 1325
          unit: "kWh",
        },
        {
          source: "monthly_records",
          record_id: "rec-nov",
          metric: "electricity",
          period: "2026-11",
          value: 1325, // real value
          unit: "kWh",
        },
      ],
      needs_more_data: false,
      missing_data_fields: [],
      recommendation: {
        action_title: "Install LEDs in kitchen",
        category: "electricity",
        description: "Switch kitchen tube lights to LEDs.",
        reason: "High electricity usage.",
        supporting_record_ids: ["other-restaurant-rec-999", "rec-nov"],
        estimated_cost_inr: 2000,
        estimated_annual_savings_inr: null,
        confidence: "medium",
      },
      suggested_follow_up: "Check LPG usage?",
    });

    const outcome = validateAndSanitizeAiResponse(
      forgedPayload,
      BASE_CONTEXT,
      "How much electricity?"
    );

    expect(outcome.rejectedDataSources).toHaveLength(2);
    expect(outcome.response.data_sources).toHaveLength(1);
    expect(outcome.response.data_sources[0].value).toBe(1325);
    expect(outcome.sanitizedRecommendation?.supporting_record_ids).toEqual([
      "rec-nov",
    ]);
  });

  it("handles missing data and unsupported questions without inventing metrics", async () => {
    const emptyContext: AiBusinessContext = {
      ...BASE_CONTEXT,
      records: [],
    };

    const response = JSON.stringify({
      question: "What was my electricity bill last year and Bitcoin price?",
      answer:
        "I do not have any monthly operational records for your restaurant yet, and I cannot answer questions unrelated to your restaurant's sustainability data.",
      data_sources: [],
      needs_more_data: true,
      missing_data_fields: ["monthly_records.electricity_kwh"],
      recommendation: null,
      suggested_follow_up:
        "Would you like to add your first monthly record in Data Management?",
    });

    const outcome = await askEcoPilot(
      "What was my electricity bill last year and Bitcoin price?",
      emptyContext,
      {
        createStructuredCompletion: async () => response,
      }
    );

    expect(outcome.response.needs_more_data).toBe(true);
    expect(outcome.response.missing_data_fields).toContain(
      "monthly_records.electricity_kwh"
    );
    expect(outcome.sanitizedRecommendation).toBeNull();
  });

  it("avoids generating duplicate recommendations", () => {
    const contextWithRec: AiBusinessContext = {
      ...BASE_CONTEXT,
      existingRecommendations: [
        {
          id: "existing-1",
          actionTitle: "Install low-flow tap aerators",
          category: "water",
          implementationStatus: "pending",
          environmentalOutcomeStatus: "not_yet_measured",
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      ],
    };

    const duplicatePayload = JSON.stringify({
      question: "How can I reduce water consumption?",
      answer: "Install low-flow tap aerators on prep and wash sinks.",
      data_sources: [],
      needs_more_data: false,
      missing_data_fields: [],
      recommendation: {
        action_title: "Install low flow tap aerators",
        category: "water",
        description: "Fit aerators to dishwashing taps.",
        reason: "Reduces sink flow rate.",
        supporting_record_ids: ["rec-nov"],
        estimated_cost_inr: 1200,
        estimated_annual_savings_inr: 8000,
        confidence: "high",
      },
      suggested_follow_up: "Ask about waste reduction?",
    });

    const outcome = validateAndSanitizeAiResponse(
      duplicatePayload,
      contextWithRec,
      "How can I reduce water consumption?"
    );

    expect(outcome.duplicateRecommendationSkipped).toBe(true);
    expect(outcome.sanitizedRecommendation).toBeNull();
  });

  it("propagates API timeouts and failures cleanly", async () => {
    await expect(
      askEcoPilot("Test timeout", BASE_CONTEXT, {
        createStructuredCompletion: async () => {
          throw new AiServiceError(
            "EcoPilot AI request timed out. Please try again.",
            504,
            "AI_TIMEOUT"
          );
        },
      })
    ).rejects.toMatchObject({
      statusCode: 504,
      code: "AI_TIMEOUT",
    });
  });
});
