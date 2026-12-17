import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const [user, generations] = await Promise.all([
    db.user.findUnique({ where: { id: session.userId }, select: { credits: true } }),
    db.generation.findMany({
      where: { userId: session.userId, status: "COMPLETED" },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, type: true, input: true, result: true, cost: true, createdAt: true },
    }),
  ]);

  return NextResponse.json({ credits: user?.credits ?? 0, generations });
}
