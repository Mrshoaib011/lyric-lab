export const GENERATION_COSTS = {
  lyrics: 5,
  prompt: 2,
} as const;

export type GenerationKind = keyof typeof GENERATION_COSTS;

export function displayType(type: "LYRICS" | "PROMPT") {
  return type === "LYRICS" ? "Lyrics" : "Music prompt";
}
