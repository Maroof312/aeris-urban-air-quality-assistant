import { NextResponse } from "next/server";
import { z } from "zod";

import {
  getAIModel,
  isAIConfigured,
} from "@/lib/ai/provider";

import { getPrimaryAQI } from "@/lib/api/air-quality";
import { getOpenMeteoWeather } from "@/lib/api/open-meteo";
import { buildDeterministicContext } from "@/lib/api/context";
import {
  buildUserContext,
  SYSTEM_PROMPT,
} from "@/lib/ai/prompt";

import {
  CHAT_MAX_CHARS,
  CHAT_MAX_TURNS,
} from "@/lib/config";

import { rateLimit } from "@/lib/ai/limits";

const Input = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum([
          "user",
          "assistant",
        ]),
        content: z
          .string()
          .max(
            CHAT_MAX_CHARS,
          ),
      }),
    )
    .min(1)
    .max(
      CHAT_MAX_TURNS,
    ),

  lat: z
    .number()
    .min(-90)
    .max(90),

  lon: z
    .number()
    .min(-180)
    .max(180),

  locationName:
    z.string().max(100),

  preferences:
    z.record(
      z.string(),
      z.any(),
    ).optional(),

  standard: z
    .enum([
      "us-epa",
      "cpcb",
    ])
    .default(
      "us-epa",
    ),
});

export async function POST(
  req: Request,
) {
  try {
    /*
     * Make sure Gemini is configured
     * before doing upstream work.
     */
    if (
      !isAIConfigured()
    ) {
      return NextResponse.json(
        {
          error:
            "Assistant not configured. Set GEMINI_API_KEY.",
        },
        {
          status: 503,
        },
      );
    }

    const input =
      Input.parse(
        await req.json(),
      );

    /*
     * Simple server-side rate limit.
     */
    const ip =
      req.headers
        .get(
          "x-forwarded-for",
        )
        ?.split(",")[0]
        ?.trim() ||
      "unknown";

    const rate =
      rateLimit(ip);

    if (
      !rate.allowed
    ) {
      return NextResponse.json(
        {
          error:
            "Daily assistant limit reached.",
        },
        {
          status: 429,
        },
      );
    }

    /*
     * Re-fetch live context on the server.
     *
     * The browser is never trusted as
     * the source of live AQI/weather.
     */
    const [
      aqi,
      weather,
    ] =
      await Promise.all([
        getPrimaryAQI(
          input.lat,
          input.lon,
          input.locationName,
        ),

        getOpenMeteoWeather(
          input.lat,
          input.lon,
        ),
      ]);

    /*
     * Deterministic facts are calculated
     * by AERIS before Gemini is called.
     */
    const deterministic =
      buildDeterministicContext(
        aqi,
        weather,
      );

    const lastMessage =
      input.messages.at(
        -1,
      )?.content ??
      "";

    const context =
      buildUserContext(
        aqi,
        weather,
        input.preferences ??
          {},
        lastMessage,
      );

    /*
     * Keep live data clearly separated
     * from instructions.
     */
    const prompt = `
${SYSTEM_PROMPT}

AERIS_SERVER_FACTS_BEGIN
${JSON.stringify(
  deterministic,
)}
AERIS_SERVER_FACTS_END

${context}

CURRENT_USER_MESSAGE_BEGIN
${lastMessage}
CURRENT_USER_MESSAGE_END
`;

    /*
     * IMPORTANT:
     *
     * getAIModel() returns the
     * GenerativeModel from
     * @google/generative-ai.
     *
     * Therefore the correct API is:
     *
     * model.generateContentStream(...)
     */
    const model =
      getAIModel();

    const history =
      input.messages
        .slice(0, -1)
        .map(
          (
            message,
          ) => ({
            role:
              message.role ===
              "assistant"
                ? "model"
                : "user",

            parts: [
              {
                text:
                  message.content,
              },
            ],
          }),
        );

    const contents = [
      ...history,

      {
        role: "user" as const,

        parts: [
          {
            text: prompt,
          },
        ],
      },
    ];

    const result =
      await model.generateContentStream(
        {
          contents,

          generationConfig: {
            maxOutputTokens: 700,
            temperature: 0.2,
          },
        },
      );

    const encoder =
      new TextEncoder();

    const readable =
      new ReadableStream<Uint8Array>(
        {
          async start(
            controller,
          ) {
            try {
              for await (
                const chunk of result.stream
              ) {
                const text =
                  chunk.text();

                if (
                  text
                ) {
                  controller.enqueue(
                    encoder.encode(
                      text,
                    ),
                  );
                }
              }

              controller.close();
            } catch (
              error
            ) {
              console.error(
                "gemini stream error",
                error instanceof
                  Error
                  ? error.name
                  : "unknown",
              );

              controller.error(
                error,
              );
            }
          },
        },
      );

    return new Response(
      readable,
      {
        status: 200,

        headers: {
          "Content-Type":
            "text/plain; charset=utf-8",

          "Cache-Control":
            "no-store",

          "X-AERIS-Source":
            aqi.source,
        },
      },
    );
  } catch (
    error
  ) {
    /*
     * IMPORTANT:
     *
     * This is a server failure, not
     * a bad request from the browser.
     *
     * Returning 400 here was hiding
     * the actual problem.
     */
    console.error(
  "chat route error:",
  error instanceof Error
    ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      }
    : error,
);

    if (
      error instanceof
      z.ZodError
    ) {
      return NextResponse.json(
        {
          error:
            "Invalid assistant request.",
        },
        {
          status: 400,
        },
      );
    }

    return NextResponse.json(
      {
        error:
          "AERIS could not answer right now. Please try again.",
      },
      {
        status: 502,
      },
    );
  }
}