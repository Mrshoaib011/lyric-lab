import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const parsed = loginSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
    }

    const { email, password } = parsed.data;
    const user = await db.user.findUnique({ where: { email } });
    if (!user || !(await compare(password, user.passwordHash))) {
      return NextResponse.json({ error: "That email or password is not correct." }, { status: 401 });
    }

    await createSession(user.id, user.email);
    return NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name, credits: user.credits },
    });
  } catch (error) {
    console.error("Login failed", error);
    return NextResponse.json({ error: "Could not sign you in right now." }, { status: 500 });
  }
}
