import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const pushMock = vi.fn();
const refreshMock = vi.fn();
let currentPathname = "/dashboard";

vi.mock("next/navigation", () => ({
  usePathname: () => currentPathname,
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Mock Recharts ResponsiveContainer for jsdom
vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 240 }}>{children}</div>
    ),
  };
});

import { Sidebar } from "@/components/Sidebar";
import DashboardPage from "@/app/(app)/dashboard/page";
import DataManagementPage from "@/app/(app)/data-management/page";
import IntelligencePage from "@/app/(app)/intelligence/page";
import ActionsPage from "@/app/(app)/actions/page";
import LoginPage from "@/app/login/page";

describe("Frontend Components & User Flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPathname = "/dashboard";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders persistent sidebar with 5 sections, business name, and working logout", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true }),
    } as Response);

    render(
      <Sidebar
        business={{
          id: "biz-1",
          businessName: "Bean There Cafe",
          businessCategory: "Cafe",
          location: "India",
          isDemo: true,
        }}
        user={{
          id: "u-1",
          name: "Aarav Mehta",
          email: "owner@beantherecafe.in",
        }}
      />
    );

    expect(screen.getAllByText("Bean There Cafe").length).toBeGreaterThan(0);
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Intelligence")).toBeInTheDocument();
    expect(screen.getByText("Actions")).toBeInTheDocument();
    expect(screen.getByText("Data Management")).toBeInTheDocument();
    expect(screen.getByText("Settings")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /log out/i }));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith("/api/auth/logout", {
        method: "POST",
      });
      expect(pushMock).toHaveBeenCalledWith("/login");
    });
  });

  it("renders Dashboard metrics, 3 groups, partial carbon disclaimer, and efficiency ratios", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        business: {
          id: "biz-1",
          businessName: "Bean There Cafe",
          businessCategory: "Cafe",
          location: "India",
          isDemo: true,
        },
        latestRecord: {
          id: "rec-nov",
          reportingMonth: "2026-11",
          label: "Nov 2026",
          electricityKwh: 1325,
          waterLitres: 27900,
          wasteKg: 176,
          lpgKg: 140,
          customerCount: 2360,
          isDemoData: true,
        },
        previousRecord: {
          id: "rec-oct",
          reportingMonth: "2026-10",
          label: "Oct 2026",
          electricityKwh: 1210,
          waterLitres: 26400,
          wasteKg: 168,
          lpgKg: 132,
          customerCount: 2290,
          isDemoData: true,
        },
        comparisons: {
          electricity: {
            currentValue: 1325,
            previousValue: 1210,
            percentageChange: 9.5,
            direction: "increased",
            comparable: true,
            unavailableReason: null,
          },
          water: {
            currentValue: 27900,
            previousValue: 26400,
            percentageChange: 5.7,
            direction: "increased",
            comparable: true,
            unavailableReason: null,
          },
          waste: {
            currentValue: 176,
            previousValue: 168,
            percentageChange: 4.8,
            direction: "increased",
            comparable: true,
            unavailableReason: null,
          },
          lpg: {
            currentValue: 140,
            previousValue: 132,
            percentageChange: 6.1,
            direction: "increased",
            comparable: true,
            unavailableReason: null,
          },
          carbon: {
            currentValue: 1380.48,
            previousValue: 1273.03,
            percentageChange: 8.4,
            direction: "increased",
            comparable: true,
            unavailableReason: null,
          },
        },
        carbon: {
          available: true,
          isPartialFootprint: true,
          scopeDescription:
            "Partial operational footprint covering electricity (Scope 2) and LPG (Scope 1) only.",
          electricityEmissionsKg: 963.28,
          lpgEmissionsKg: 417.2,
          totalKgCo2e: 1380.48,
          unavailableReason: null,
          factorsUsed: { electricity: null, lpg: null },
        },
        efficiency: {
          electricityPerCustomerKwh: 0.561,
          waterPerCustomerLitres: 11.822,
          wastePerCustomerKg: 0.075,
          unavailableReason: null,
        },
        electricityTrend: {
          points: [
            { reportingMonth: "2026-09", label: "Sep 2026", electricityKwh: 1290, isDemoData: true },
            { reportingMonth: "2026-10", label: "Oct 2026", electricityKwh: 1210, isDemoData: true },
            { reportingMonth: "2026-11", label: "Nov 2026", electricityKwh: 1325, isDemoData: true },
          ],
          hasSufficientData: true,
          emptyReason: null,
        },
        totalRecordsCount: 4,
        hasDemoRecords: true,
      }),
    } as Response);

    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText("Sustainability Dashboard")).toBeInTheDocument();
    });

    expect(screen.getByText("Energy & Fuel")).toBeInTheDocument();
    expect(screen.getByText("Water & Waste")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Partial operational footprint covering electricity and LPG only"
      )
    ).toBeInTheDocument();
    expect(screen.getByText("1,325")).toBeInTheDocument();
    expect(screen.getByText("0.561 kWh")).toBeInTheDocument();
  });

  it("validates and submits Data Management entries and loads records for editing", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          records: [
            {
              id: "rec-nov",
              reportingMonth: "2026-11",
              electricityKwh: 1325,
              waterLitres: 27900,
              wasteKg: 176,
              lpgKg: 140,
              customerCount: 2360,
              isDemoData: true,
              updatedAt: "2026-12-01T00:00:00.000Z",
            },
          ],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          record: { id: "rec-dec", reportingMonth: "2026-12" },
          overwritten: false,
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ records: [] }),
      } as Response);

    render(<DataManagementPage />);

    await waitFor(() => {
      expect(screen.getByText("2026-11")).toBeInTheDocument();
    });

    // Click Edit on existing row and verify form populates
    await userEvent.click(screen.getByRole("button", { name: /edit/i }));
    expect(
      (screen.getByLabelText(/electricity consumption/i) as HTMLInputElement)
        .value
    ).toBe("1325");

    // Cancel edit, enter valid new data, submit
    await userEvent.click(screen.getByRole("button", { name: /cancel edit/i }));
    await userEvent.type(
      screen.getByLabelText(/electricity consumption/i),
      "1390"
    );
    await userEvent.click(
      screen.getByRole("button", { name: /save monthly record/i })
    );

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/records",
        expect.objectContaining({ method: "POST" })
      );
    });
  });

  it("handles Ask EcoPilot chat submission and displays response", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ conversationId: null, messages: [] }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          conversationId: "conv-1",
          userMessage: {
            id: "m-1",
            role: "user",
            content: "How much electricity did my restaurant consume last month?",
            createdAt: "2026-12-14T10:00:00.000Z",
          },
          assistantMessage: {
            id: "m-2",
            role: "assistant",
            content: "Bean There Cafe consumed 1,325 kWh in 2026-11.",
            metadata: {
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
              recommendation_id: "act-1",
            },
            createdAt: "2026-12-14T10:00:01.000Z",
          },
          persistedRecommendation: {
            id: "act-1",
            actionTitle: "Optimize AC setpoints",
          },
        }),
      } as Response);

    render(<IntelligencePage />);

    await waitFor(() => {
      expect(
        screen.getByText("How much electricity did my restaurant consume last month?")
      ).toBeInTheDocument();
    });

    await userEvent.click(
      screen.getByText("How much electricity did my restaurant consume last month?")
    );

    await waitFor(() => {
      expect(
        screen.getByText("Bean There Cafe consumed 1,325 kWh in 2026-11.")
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText("Recommendation saved to Actions")
    ).toBeInTheDocument();
  });

  it("displays recommendations in Actions and persists Done status while keeping item visible", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          recommendations: [
            {
              id: "act-1",
              actionTitle: "Install LED kitchen lighting",
              category: "electricity",
              description: "Replace fluorescent tubes with LED battens.",
              reason: "Electricity rose 9.5% in 2026-11.",
              supportingRecordIds: ["rec-nov"],
              supportingRecords: [{ id: "rec-nov", reportingMonth: "2026-11" }],
              estimatedCostInr: 4500,
              estimatedAnnualSavingsInr: 14000,
              confidence: "high",
              implementationStatus: "pending",
              environmentalOutcomeStatus: "not_yet_measured",
              createdAt: "2026-12-14T00:00:00.000Z",
              completedAt: null,
            },
          ],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          recommendation: {
            id: "act-1",
            implementationStatus: "done",
            environmentalOutcomeStatus: "not_yet_measured",
            completedAt: "2026-12-14T12:00:00.000Z",
          },
        }),
      } as Response);

    render(<ActionsPage />);

    await waitFor(() => {
      expect(
        screen.getByText("Install LED kitchen lighting")
      ).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole("button", { name: /^done$/i }));

    await waitFor(() => {
      expect(screen.getByText("Implemented")).toBeInTheDocument();
    });
    expect(screen.getByText("Install LED kitchen lighting")).toBeInTheDocument();
  });

  it("fills Bean There Cafe demo credentials on Login page", async () => {
    render(<LoginPage />);

    await userEvent.click(
      screen.getByRole("button", {
        name: /fill bean there cafe demo credentials/i,
      })
    );

    expect((screen.getByLabelText(/email address/i) as HTMLInputElement).value).toBe(
      "owner@beantherecafe.in"
    );
  });
});
