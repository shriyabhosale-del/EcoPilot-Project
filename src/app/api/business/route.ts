import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";
import { getEmissionFactors } from "@/lib/emission-factors";

export async function GET() {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const factors = await getEmissionFactors();

  return NextResponse.json({
    business: context.business,
    user: context.user,
    emissionFactors: factors,
  });
}
