import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { signupSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const parsed = signupSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Please check your name, email, and password." }, { status: 400 });
    }

    const { name, email, password } = parsed.data;
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "An account with that email already exists." }, { status: 409 });
    }

    const passwordHash = await hash(password, 12);
    const user = await db.user.create({
      data: { name, email, passwordHash },
      select: { id: true, email: true, name: true, credits: true },
    });

    await createSession(user.id, user.email);
    return NextResponse.json({ user });
  } catch (error) {
    console.error("Signup failed", error);
    return NextResponse.json({ error: "Could not create your account right now." }, { status: 500 });
  }
}
