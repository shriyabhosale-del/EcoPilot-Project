import { z } from "zod";

export const REPORTING_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidReportingMonth(value: string): boolean {
  if (!REPORTING_MONTH_REGEX.test(value)) return false;
  const [yearStr] = value.split("-");
  const year = Number(yearStr);
  return year >= 2000 && year <= 2100;
}

const nullableNonNegativeFloat = z
  .union([
    z
      .number({ invalid_type_error: "Value must be a valid number." })
      .finite("Value must be finite.")
      .min(0, "Consumption value cannot be negative.")
      .max(10_000_000, "Value exceeds reasonable operational bounds."),
    z.null(),
  ])
  .optional()
  .transform((val) => (val === undefined ? null : val));

const nullableNonNegativeInt = z
  .union([
    z
      .number({ invalid_type_error: "Customer count must be a valid number." })
      .int("Customer count must be a whole integer.")
      .min(0, "Customer count cannot be negative.")
      .max(1_000_000, "Customer count exceeds reasonable operational bounds."),
    z.null(),
  ])
  .optional()
  .transform((val) => (val === undefined ? null : val));

export const monthlyRecordInputSchema = z
  .object({
    reportingMonth: z
      .string()
      .trim()
      .refine(isValidReportingMonth, {
        message: "Reporting month must be a valid YYYY-MM period (e.g., 2026-11).",
      }),
    electricityKwh: nullableNonNegativeFloat,
    waterLitres: nullableNonNegativeFloat,
    wasteKg: nullableNonNegativeFloat,
    lpgKg: nullableNonNegativeFloat,
    customerCount: nullableNonNegativeInt,
    overwriteExisting: z.boolean().optional().default(false),
  })
  .refine(
    (data) =>
      data.electricityKwh !== null ||
      data.waterLitres !== null ||
      data.wasteKg !== null ||
      data.lpgKg !== null ||
      data.customerCount !== null,
    {
      message: "Enter at least one operational measurement before saving.",
      path: ["electricityKwh"],
    }
  );

export const monthlyRecordUpdateSchema = z
  .object({
    reportingMonth: z
      .string()
      .trim()
      .refine(isValidReportingMonth, {
        message: "Reporting month must be a valid YYYY-MM period (e.g., 2026-11).",
      })
      .optional(),
    electricityKwh: nullableNonNegativeFloat,
    waterLitres: nullableNonNegativeFloat,
    wasteKg: nullableNonNegativeFloat,
    lpgKg: nullableNonNegativeFloat,
    customerCount: nullableNonNegativeInt,
  })
  .refine(
    (data) =>
      data.electricityKwh !== null ||
      data.waterLitres !== null ||
      data.wasteKg !== null ||
      data.lpgKg !== null ||
      data.customerCount !== null,
    {
      message: "At least one operational measurement must be provided.",
      path: ["electricityKwh"],
    }
  );

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128),
  businessName: z
    .string()
    .trim()
    .min(2, "Restaurant name must be at least 2 characters.")
    .max(120),
  businessCategory: z
    .string()
    .trim()
    .min(2, "Business category is required.")
    .max(60)
    .default("Cafe"),
  location: z.string().trim().min(2).max(100).default("India"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

export const chatRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, "Please enter a question.")
    .max(1000, "Question must be 1000 characters or fewer."),
  conversationId: z.string().trim().min(1).max(100).optional(),
});

export const recommendationCategoryEnum = z.enum([
  "electricity",
  "water",
  "waste",
  "lpg",
  "general",
]);

export const confidenceEnum = z.enum(["low", "medium", "high"]);

export const recommendationCreateSchema = z.object({
  actionTitle: z.string().trim().min(3).max(160),
  category: recommendationCategoryEnum,
  description: z.string().trim().min(5).max(1500),
  reason: z.string().trim().min(5).max(1000),
  supportingRecordIds: z.array(z.string().trim().min(1)).max(24).default([]),
  estimatedCostInr: z
    .union([z.number().finite().min(0).max(50_000_000), z.null()])
    .optional()
    .transform((v) => (v === undefined ? null : v)),
  estimatedAnnualSavingsInr: z
    .union([z.number().finite().min(0).max(50_000_000), z.null()])
    .optional()
    .transform((v) => (v === undefined ? null : v)),
  confidence: confidenceEnum,
});

export const recommendationPatchSchema = z.object({
  implementationStatus: z.enum(["pending", "done"]),
});

export const VALID_AI_METRICS = new Set([
  "electricity",
  "water",
  "waste",
  "lpg",
  "customer_count",
  "carbon_footprint",
  "electricity_per_customer",
  "water_per_customer",
  "waste_per_customer",
]);

export const VALID_AI_SOURCES = new Set([
  "monthly_records",
  "backend_calculations",
  "recommendations",
  "emission_factors",
]);

export const aiDataSourceSchema = z.object({
  source: z.string().trim().min(1),
  record_id: z.string().trim().min(1),
  metric: z.string().trim().min(1),
  period: z.string().trim().min(1),
  value: z.number().finite().min(0).max(100_000_000),
  unit: z.string().trim().min(1).max(40),
});

export const aiRecommendationSchema = z.object({
  action_title: z.string().trim().min(3).max(160),
  category: recommendationCategoryEnum,
  description: z.string().trim().min(5).max(1500),
  reason: z.string().trim().min(5).max(1000),
  supporting_record_ids: z.array(z.string().trim().min(1)).max(24),
  estimated_cost_inr: z.number().finite().min(0).max(10_000_000).nullable(),
  estimated_annual_savings_inr: z.number().finite().min(0).max(10_000_000).nullable(),
  confidence: confidenceEnum,
});

export const askEcoPilotAiResponseSchema = z.object({
  question: z.string().trim().min(1).max(1000),
  answer: z.string().trim().min(1).max(4000),
  data_sources: z.array(aiDataSourceSchema).max(30),
  needs_more_data: z.boolean(),
  missing_data_fields: z.array(z.string().trim().min(1).max(80)).max(20),
  recommendation: aiRecommendationSchema.nullable(),
  suggested_follow_up: z.string().trim().min(1).max(400),
});

export type AskEcoPilotAiResponse = z.infer<typeof askEcoPilotAiResponseSchema>;
export type ValidatedDataSource = z.infer<typeof aiDataSourceSchema>;
export type ValidatedRecommendationPayload = z.infer<typeof aiRecommendationSchema>;
