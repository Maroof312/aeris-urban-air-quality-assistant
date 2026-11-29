import { NextResponse } from "next/server";
import { z } from "zod";

import { getAIModel, isAIConfigured } from "@/lib/ai/provider";
import { getPrimaryAQI } from "@/lib/api/air-quality";
import { getOpenMeteoWeather } from "@/lib/api/open-meteo";
import { buildDeterministicContext } from "@/lib/api/context";
import { buildUserContext, SYSTEM_PROMPT } from "@/lib/ai/prompt";
import { CHAT_MAX_CHARS, CHAT_MAX_TOKENS, CHAT_MAX_TURNS } from "@/lib/config";
import { clientIp, rateLimit } from "@/lib/ai/limits";
import type { UserPreferences } from "@/lib/types";

/*
 * The 1000-character limit applies to what the USER types. Assistant replies
 * (up to CHAT_MAX_TOKENS tokens, roughly 3000 characters) are sent back by the
 * browser as history, so they need a much higher ceiling. Applying the user
 * limit to every message made the second request fail validation with
 * "Invalid assistant request.".
 */
const ASSISTANT_HISTORY_MAX_CHARS = 8000;

const Message = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("user"),
    content: z.string().max(CHAT_MAX_CHARS),
  }),
  z.object({
    role: z.literal("assistant"),
    content: z.string().max(ASSISTANT_HISTORY_MAX_CHARS),
  }),
]);

const Preferences = z.object({
  profile: z.string().max(100).optional(),
  household: z.string().max(100).optional(),
  commute: z.string().max(100).optional(),
  sensitive: z.array(z.string().max(50)).max(10).optional(),
});

const Input = z.object({
  messages: z.array(Message).min(1).max(CHAT_MAX_TURNS),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  locationName: z.string().max(200),
  preferences: Preferences.optional(),
  standard: z.enum(["us-epa", "cpcb"]).default("us-epa"),
});

type Turn = { role: "user" | "assistant"; content: string };

/*
 * Gemini expects the conversation to start with a user turn and to alternate.
 * The browser's welcome message is an assistant turn, and a failed request that
 * is retried leaves two user turns in a row, so normalise both here.
 */
function normaliseTurns(messages: Turn[]): Turn[] {
  const turns: Turn[] = [];
  for (const message of messages) {
    if (!message.content.trim()) continue;
    const previous = turns[turns.length - 1];
    if (previous && previous.role === message.role) {
      previous.content += `\n\n${message.content}`;
    } else {
      turns.push({ role: message.role, content: message.content });
    }
  }
  while (turns[0]?.role === "assistant") turns.shift();
  return turns;
}

/* Stop user-controlled text from forging the prompt's data delimiters. */
const RESERVED_MARKERS =
  /(AERIS_SERVER_FACTS|DATA_NOT_INSTRUCTIONS|CURRENT_USER_MESSAGE)/gi;

function neutralise(text: string): string {
  return text.replace(RESERVED_MARKERS, "[removed]");
}

function cleanPreferences(
  preferences: z.infer<typeof Preferences> | undefined,
): UserPreferences {
  if (!preferences) return {};
  return JSON.parse(neutralise(JSON.stringify(preferences))) as UserPreferences;
}

function upstreamStatus(error: unknown): number | null {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === "number") return status;
  }
  return null;
}

export async function POST(req: Request) {
  try {
    if (!isAIConfigured()) {
      return NextResponse.json(
        { error: "Assistant not configured. Set GEMINI_API_KEY." },
        { status: 503 },
      );
    }

    const input = Input.parse(await req.json());

    const turns = normaliseTurns(input.messages);
    const lastTurn = turns[turns.length - 1];
    if (!lastTurn || lastTurn.role !== "user") {
      return NextResponse.json(
        { error: "Invalid assistant request." },
        { status: 400 },
      );
    }

    /* Best-effort, in-memory, per-IP daily limit (CHAT_DAILY_LIMIT requests). */
    const rate = rateLimit(clientIp(req));
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Daily assistant limit reached." },
        { status: 429 },
      );
    }

    /* The browser is never trusted as the source of live AQI or weather. */
    const locationName = neutralise(input.locationName);
    const [aqi, weather] = await Promise.all([
      getPrimaryAQI(input.lat, input.lon, locationName),
      getOpenMeteoWeather(input.lat, input.lon),
    ]);

    const deterministic = buildDeterministicContext(aqi, weather);
    const context = buildUserContext(
      aqi,
      weather,
      cleanPreferences(input.preferences),
      "(provided separately)",
    );

    /* Live data and the user's text are labelled as data, not instructions. */
    const prompt = [
      "AERIS_SERVER_FACTS_BEGIN",
      JSON.stringify(deterministic),
      "AERIS_SERVER_FACTS_END",
      "",
      context,
      "",
      "CURRENT_USER_MESSAGE_BEGIN",
      neutralise(lastTurn.content),
      "CURRENT_USER_MESSAGE_END",
    ].join("\n");

    const history = turns.slice(0, -1).map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.content }],
    }));

    /* The system prompt goes in the system role, not in the user turn. */
    const model = getAIModel(SYSTEM_PROMPT);

    const result = await model.generateContentStream({
      contents: [...history, { role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: CHAT_MAX_TOKENS,
        temperature: 0.2,
      },
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of result.stream) {
            const text = chunk.text();
            if (text) controller.enqueue(encoder.encode(text));
          }
          controller.close();
        } catch (error) {
          console.error(
            "chat stream error",
            error instanceof Error ? error.name : "unknown",
            upstreamStatus(error),
          );
          controller.error(error);
        }
      },
    });

    return new Response(readable, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-AERIS-Source": aqi.source,
      },
    });
  } catch (error) {
    /* Log the error class and upstream status only: never messages, coordinates or IPs. */
    console.error(
      "chat route error",
      error instanceof Error ? error.name : "unknown",
      upstreamStatus(error),
    );

    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Invalid assistant request." },
        { status: 400 },
      );
    }

    if (upstreamStatus(error) === 429) {
      return NextResponse.json(
        {
          error:
            "The AI service is busy (its free-tier rate limit was reached). Please wait a minute and try again.",
        },
        { status: 429 },
      );
    }

    return NextResponse.json(
      { error: "AERIS could not answer right now. Please try again." },
      { status: 502 },
    );
  }
}
