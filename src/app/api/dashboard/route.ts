import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";
import { getDashboardDataForBusiness } from "@/lib/dashboard-service";

export async function GET() {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dashboard = await getDashboardDataForBusiness(context.business.id);
  if (!dashboard) {
    return NextResponse.json(
      { error: "Business profile not found." },
      { status: 404 }
    );
  }

  return NextResponse.json(dashboard);
}
