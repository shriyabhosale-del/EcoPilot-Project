import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { signupSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = signupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid signup details.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const { name, email, password, businessName, businessCategory, location } =
      parsed.data;

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: {
          id: true,
          name: true,
          email: true,
        },
      });

      const business = await tx.businessProfile.create({
        data: {
          userId: user.id,
          businessName,
          businessCategory,
          location,
          isDemo: false,
        },
        select: {
          id: true,
          businessName: true,
          businessCategory: true,
          location: true,
          isDemo: true,
        },
      });

      return { user, business };
    });

    const token = await createSessionToken({
      userId: created.user.id,
      email: created.user.email,
    });
    await setSessionCookie(token);

    return NextResponse.json(
      {
        user: created.user,
        business: created.business,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Failed to create account. Please try again." },
      { status: 500 }
    );
  }
}
