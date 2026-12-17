import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { AI_MODEL, getOpenAI } from "@/lib/openai";
import { GENERATION_COSTS } from "@/lib/generation";
import { generationSchema } from "@/lib/validation";

function buildPrompt(input: Record<string, unknown>) {
  if (input.kind === "lyrics") {
    return [
      "Write original song lyrics for a songwriter.",
      "Topic or idea: " + input.topic,
      "Genre: " + input.genre,
      "Mood: " + input.mood,
      "Language: " + input.language,
      "Use clear section labels like [Verse 1], [Pre-Chorus], [Chorus], [Verse 2], [Bridge], and [Outro].",
      "Keep the lyrics singable, vivid, and original. Do not imitate a living artist or quote any existing song.",
      "Return only the lyrics, with no preamble or explanation.",
    ].join("\n");
  }

  return [
    "Create one detailed, production-ready prompt for an AI music generator.",
    "Music idea: " + input.idea,
    "Genre: " + input.genre,
    "Mood: " + input.mood,
    "Instruments: " + (Array.isArray(input.instruments) ? input.instruments.join(", ") : input.instruments),
    "Vocal style: " + input.vocalStyle,
    "Tempo / energy: " + input.energy,
    "Describe the sound palette, rhythm, arrangement arc, vocal performance, dynamics, and mix direction.",
    "Include an approximate BPM range when useful. Do not imitate a living artist or mention copyrighted lyrics.",
    "Return only the final prompt as one polished paragraph.",
  ].join("\n");
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in to start creating." }, { status: 401 });

  const parsed = generationSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please complete the required fields." }, { status: 400 });
  }

  const input = parsed.data;
  const cost = GENERATION_COSTS[input.kind];
  let generationId: string | undefined;

  try {
    const reserved = await db.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: { id: session.userId, credits: { gte: cost } },
        data: { credits: { decrement: cost } },
      });

      if (updated.count !== 1) throw new Error("INSUFFICIENT_CREDITS");

      return tx.generation.create({
        data: {
          userId: session.userId,
          type: input.kind === "lyrics" ? "LYRICS" : "PROMPT",
          status: "PENDING",
          input,
          cost,
        },
      });
    });
    generationId = reserved.id;
  } catch (error) {
    if (error instanceof Error && error.message === "INSUFFICIENT_CREDITS") {
      return NextResponse.json({ error: "You need " + cost + " credits for this generation." }, { status: 402 });
    }
    console.error("Credit reservation failed", error);
    return NextResponse.json({ error: "Could not reserve credits. Please try again." }, { status: 500 });
  }

  try {
    const response = await getOpenAI().responses.create({
      model: AI_MODEL,
      input: buildPrompt(input),
      max_output_tokens: input.kind === "lyrics" ? 1400 : 900,
    });
    const result = response.output_text?.trim();
    if (!result) throw new Error("The model returned an empty response.");

    await db.generation.update({
      where: { id: generationId },
      data: { status: "COMPLETED", result },
    });
    const user = await db.user.findUnique({ where: { id: session.userId }, select: { credits: true } });

    return NextResponse.json({
      result,
      kind: input.kind,
      credits: user?.credits ?? 0,
      model: AI_MODEL,
    });
  } catch (error) {
    console.error("Generation failed", error);
    if (generationId) {
      await db.$transaction([
        db.generation.update({ where: { id: generationId }, data: { status: "FAILED" } }),
        db.user.update({ where: { id: session.userId }, data: { credits: { increment: cost } } }),
      ]);
    }
    return NextResponse.json({ error: "The AI request failed, so your credits were returned." }, { status: 502 });
  }
}
