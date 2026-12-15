import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockAuthContext = vi.hoisted(() => ({
  current: {
    user: { id: "user-a", name: "Owner A", email: "a@cafe.in" },
    business: {
      id: "biz-a",
      businessName: "Bean There Cafe",
      businessCategory: "Cafe",
      location: "India",
      isDemo: true,
    },
  } as {
    user: { id: string; name: string; email: string };
    business: {
      id: string;
      businessName: string;
      businessCategory: string;
      location: string;
      isDemo: boolean;
    };
  } | null,
}));

const mockPrisma = vi.hoisted(() => ({
  monthlyRecord: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  recommendation: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  chatMessage: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
  },
  emissionFactor: {
    findMany: vi.fn(),
  },
  businessProfile: {
    findUnique: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getAuthenticatedContext: async () => mockAuthContext.current,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

import { GET as getRecords, POST as postRecord } from "@/app/api/records/route";
import { PUT as putRecord } from "@/app/api/records/[id]/route";
import { PATCH as patchRecommendation } from "@/app/api/recommendations/[id]/route";
import { GET as getBusiness } from "@/app/api/business/route";

describe("API Authentication, Duplicate Handling, Isolation, and Integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthContext.current = {
      user: { id: "user-a", name: "Owner A", email: "a@cafe.in" },
      business: {
        id: "biz-a",
        businessName: "Bean There Cafe",
        businessCategory: "Cafe",
        location: "India",
        isDemo: true,
      },
    };
  });

  it("blocks unauthenticated access with 401", async () => {
    mockAuthContext.current = null;
    const res = await getRecords();
    expect(res.status).toBe(401);

    const bizRes = await getBusiness();
    expect(bizRes.status).toBe(401);
  });

  it("creates a new monthly record and enforces duplicate period confirmation", async () => {
    mockPrisma.monthlyRecord.findUnique.mockResolvedValueOnce(null);
    mockPrisma.monthlyRecord.create.mockResolvedValueOnce({
      id: "rec-dec",
      businessId: "biz-a",
      reportingMonth: "2026-12",
      electricityKwh: 1400,
      waterLitres: 28000,
      wasteKg: 170,
      lpgKg: 145,
      customerCount: 2400,
      isDemoData: false,
    });

    const req1 = new NextRequest("http://localhost/api/records", {
      method: "POST",
      body: JSON.stringify({
        reportingMonth: "2026-12",
        electricityKwh: 1400,
        waterLitres: 28000,
        wasteKg: 170,
        lpgKg: 145,
        customerCount: 2400,
      }),
    });
    const res1 = await postRecord(req1);
    expect(res1.status).toBe(201);

    // Duplicate submission without overwriteExisting -> 409 Conflict
    mockPrisma.monthlyRecord.findUnique.mockResolvedValueOnce({
      id: "rec-dec",
      businessId: "biz-a",
      reportingMonth: "2026-12",
    });

    const reqDup = new NextRequest("http://localhost/api/records", {
      method: "POST",
      body: JSON.stringify({
        reportingMonth: "2026-12",
        electricityKwh: 1450,
      }),
    });
    const resDup = await postRecord(reqDup);
    expect(resDup.status).toBe(409);
    const dupBody = await resDup.json();
    expect(dupBody.code).toBe("DUPLICATE_REPORTING_MONTH");

    // Confirmed overwrite -> updates record
    mockPrisma.monthlyRecord.findUnique.mockResolvedValueOnce({
      id: "rec-dec",
      businessId: "biz-a",
      reportingMonth: "2026-12",
    });
    mockPrisma.monthlyRecord.update.mockResolvedValueOnce({
      id: "rec-dec",
      businessId: "biz-a",
      reportingMonth: "2026-12",
      electricityKwh: 1450,
    });

    const reqOverwrite = new NextRequest("http://localhost/api/records", {
      method: "POST",
      body: JSON.stringify({
        reportingMonth: "2026-12",
        electricityKwh: 1450,
        overwriteExisting: true,
      }),
    });
    const resOverwrite = await postRecord(reqOverwrite);
    expect(resOverwrite.status).toBe(200);
  });

  it("enforces restaurant-level data isolation on record updates and recommendation updates", async () => {
    // findFirst with { id, businessId: "biz-a" } returns null when record belongs to biz-b
    mockPrisma.monthlyRecord.findFirst.mockResolvedValueOnce(null);

    const reqPut = new NextRequest("http://localhost/api/records/rec-of-biz-b", {
      method: "PUT",
      body: JSON.stringify({ electricityKwh: 999 }),
    });
    const resPut = await putRecord(reqPut, {
      params: Promise.resolve({ id: "rec-of-biz-b" }),
    });
    expect(resPut.status).toBe(404);
    expect(mockPrisma.monthlyRecord.findFirst).toHaveBeenCalledWith({
      where: { id: "rec-of-biz-b", businessId: "biz-a" },
    });

    mockPrisma.recommendation.findFirst.mockResolvedValueOnce(null);
    const reqPatch = new NextRequest(
      "http://localhost/api/recommendations/action-of-biz-b",
      {
        method: "PATCH",
        body: JSON.stringify({ implementationStatus: "done" }),
      }
    );
    const resPatch = await patchRecommendation(reqPatch, {
      params: Promise.resolve({ id: "action-of-biz-b" }),
    });
    expect(resPatch.status).toBe(404);
  });

  it("marking a recommendation Done persists status & timestamp without touching monthly_records", async () => {
    mockPrisma.recommendation.findFirst.mockResolvedValueOnce({
      id: "act-1",
      businessId: "biz-a",
      implementationStatus: "pending",
      environmentalOutcomeStatus: "not_yet_measured",
    });
    mockPrisma.recommendation.update.mockResolvedValueOnce({
      id: "act-1",
      businessId: "biz-a",
      implementationStatus: "done",
      environmentalOutcomeStatus: "not_yet_measured",
      completedAt: new Date("2026-12-14T12:00:00.000Z"),
    });

    const req = new NextRequest("http://localhost/api/recommendations/act-1", {
      method: "PATCH",
      body: JSON.stringify({ implementationStatus: "done" }),
    });
    const res = await patchRecommendation(req, {
      params: Promise.resolve({ id: "act-1" }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.recommendation.implementationStatus).toBe("done");
    expect(body.recommendation.environmentalOutcomeStatus).toBe(
      "not_yet_measured"
    );
    expect(mockPrisma.monthlyRecord.update).not.toHaveBeenCalled();
  });
});
