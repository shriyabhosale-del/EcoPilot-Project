-- CreateEnum
CREATE TYPE "RecommendationCategory" AS ENUM ('electricity', 'water', 'waste', 'lpg', 'general');

-- CreateEnum
CREATE TYPE "ConfidenceLevel" AS ENUM ('low', 'medium', 'high');

-- CreateEnum
CREATE TYPE "ImplementationStatus" AS ENUM ('pending', 'done');

-- CreateEnum
CREATE TYPE "EnvironmentalOutcomeStatus" AS ENUM ('not_yet_measured');

-- CreateEnum
CREATE TYPE "ChatRole" AS ENUM ('user', 'assistant');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "business_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "business_name" TEXT NOT NULL,
    "business_category" TEXT NOT NULL,
    "location" TEXT NOT NULL DEFAULT 'India',
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "business_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monthly_records" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "reporting_month" TEXT NOT NULL,
    "electricity_kwh" DOUBLE PRECISION,
    "water_litres" DOUBLE PRECISION,
    "waste_kg" DOUBLE PRECISION,
    "lpg_kg" DOUBLE PRECISION,
    "customer_count" INTEGER,
    "is_demo_data" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monthly_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recommendations" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "action_title" TEXT NOT NULL,
    "category" "RecommendationCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "supporting_record_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "estimated_cost_inr" DOUBLE PRECISION,
    "estimated_annual_savings_inr" DOUBLE PRECISION,
    "confidence" "ConfidenceLevel" NOT NULL,
    "implementation_status" "ImplementationStatus" NOT NULL DEFAULT 'pending',
    "environmental_outcome_status" "EnvironmentalOutcomeStatus" NOT NULL DEFAULT 'not_yet_measured',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" TEXT NOT NULL,
    "business_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "role" "ChatRole" NOT NULL,
    "content" TEXT NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "emission_factors" (
    "id" TEXT NOT NULL,
    "factor_key" TEXT NOT NULL,
    "factor_name" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "reference_year" INTEGER NOT NULL,
    "last_verified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "emission_factors_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "business_profiles_user_id_key" ON "business_profiles"("user_id");

-- CreateIndex
CREATE INDEX "business_profiles_user_id_idx" ON "business_profiles"("user_id");

-- CreateIndex
CREATE INDEX "monthly_records_business_id_reporting_month_idx" ON "monthly_records"("business_id", "reporting_month");

-- CreateIndex
CREATE UNIQUE INDEX "monthly_records_business_id_reporting_month_key" ON "monthly_records"("business_id", "reporting_month");

-- CreateIndex
CREATE INDEX "recommendations_business_id_implementation_status_idx" ON "recommendations"("business_id", "implementation_status");

-- CreateIndex
CREATE INDEX "recommendations_business_id_created_at_idx" ON "recommendations"("business_id", "created_at");

-- CreateIndex
CREATE INDEX "chat_messages_business_id_conversation_id_created_at_idx" ON "chat_messages"("business_id", "conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "chat_messages_user_id_created_at_idx" ON "chat_messages"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "emission_factors_factor_key_key" ON "emission_factors"("factor_key");

-- AddForeignKey
ALTER TABLE "business_profiles" ADD CONSTRAINT "business_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monthly_records" ADD CONSTRAINT "monthly_records_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "business_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
