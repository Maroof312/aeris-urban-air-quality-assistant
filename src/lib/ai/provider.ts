import {
  GoogleGenerativeAI,
} from "@google/generative-ai";

const apiKey =
  process.env.GEMINI_API_KEY?.trim();

const modelId =
  process.env.GEMINI_MODEL?.trim() ||
  "gemini-3.5-flash-lite";

export function isAIConfigured(): boolean {
  return Boolean(
    apiKey &&
      modelId,
  );
}

export function getAIModel() {
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured",
    );
  }

  const client =
    new GoogleGenerativeAI(
      apiKey,
    );

  return client.getGenerativeModel({
    model: modelId,
  });
}

export function getAIModelId(): string {
  return modelId;
}