import { z } from "zod";

const text = z.string().trim().min(2).max(1000);

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(100),
});

export const generationSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("lyrics"),
    topic: text,
    genre: z.string().trim().min(2).max(40),
    mood: z.string().trim().min(2).max(40),
    language: z.string().trim().min(2).max(40),
  }),
  z.object({
    kind: z.literal("prompt"),
    idea: text,
    genre: z.string().trim().min(2).max(40),
    mood: z.string().trim().min(2).max(40),
    instruments: z.array(z.string().trim().min(1).max(40)).min(1).max(8),
    vocalStyle: z.string().trim().min(2).max(80),
    energy: z.string().trim().min(2).max(40),
  }),
]);
