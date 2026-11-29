import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY?.trim();

// TODO-VERIFY: confirm this model id is available to your key in Google AI Studio.
const modelId = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

export function isAIConfigured(): boolean {
  return Boolean(apiKey && modelId);
}

/**
 * Returns the Gemini model. Pass the system prompt as `systemInstruction` so it
 * is sent in the system role instead of being mixed into the user's turn.
 */
export function getAIModel(systemInstruction?: string) {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const client = new GoogleGenerativeAI(apiKey);

  return client.getGenerativeModel({
    model: modelId,
    ...(systemInstruction ? { systemInstruction } : {}),
  });
}

export function getAIModelId(): string {
  return modelId;
}
