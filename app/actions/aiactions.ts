"use server";
import { GoogleGenAI } from "@google/genai";

export async function generateContent(prompt: string) {
  const ai = new GoogleGenAI({
    apiKey: process.env.GOOGLE_GENAI_API_KEY,
  });

  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
  });

  return interaction.output_text || "No output generated";
}
