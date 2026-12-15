import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";

export async function GET() {
  const context = await getAuthenticatedContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(context);
}
