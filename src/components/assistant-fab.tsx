"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Bot,
  Copy,
  Send,
  X,
  RefreshCw,
} from "lucide-react";

import { useAppLocation } from "./location-context";
import type { ChatMessage } from "@/lib/types";

const suggestions = [
  "Is it okay to jog right now?",
  "What should I do if AQI is 250?",
  "Should I keep my windows closed?",
  "How can I reduce PM2.5 indoors?",
];

export function AssistantFab() {
  const { location } =
    useAppLocation();

  const [
    open,
    setOpen,
  ] = useState(false);

  const [
    messages,
    setMessages,
  ] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "I’m AERIS. I can explain your current air quality, reduce exposure, improve indoor air, and build lower-emission routines for your location.",
    },
  ]);

  const [
    text,
    setText,
  ] = useState("");

  const [
    busy,
    setBusy,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const endRef =
    useRef<HTMLDivElement>(
      null,
    );

  const locationName =
    location?.name ??
    "Current location";

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({
        behavior: "smooth",
      });
    }
  }, [
    messages,
    open,
  ]);

  useEffect(() => {
    function onKeyDown(
      event: KeyboardEvent,
    ) {
      if (
        event.key ===
        "Escape"
      ) {
        setOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      onKeyDown,
    );

    return () => {
      window.removeEventListener(
        "keydown",
        onKeyDown,
      );
    };
  }, []);

  async function sendMessage(
    raw: string,
  ) {
    const user =
      raw.trim();

    /*
     * Location is mandatory for
     * AERIS live-context requests.
     */
    if (
      !user ||
      busy ||
      !location
    ) {
      return;
    }

    setError("");
    setText("");

    const next: ChatMessage[] = [
      ...messages,
      {
        role: "user",
        content: user,
      },
    ];

    setMessages(next);
    setBusy(true);

    try {
      const response =
        await fetch(
          "/api/chat",
          {
            method: "POST",

            headers: {
              "content-type":
                "application/json",
            },

            body:
              JSON.stringify({
                messages:
                  next.slice(-10),

                lat:
                  location.lat,

                lon:
                  location.lon,

                locationName:
                  location.name,

                preferences: {},

                standard:
                  "us-epa",
              }),
          },
        );

      if (!response.ok) {
        const data =
          await response
            .json()
            .catch(
              () => ({}),
            );

        throw new Error(
          data.error ||
            "Assistant unavailable",
        );
      }

      const reader =
        response.body?.getReader();

      if (!reader) {
        throw new Error(
          "Assistant stream unavailable",
        );
      }

      const decoder =
        new TextDecoder();

      let output = "";

      setMessages([
        ...next,
        {
          role: "assistant",
          content: "",
        },
      ]);

      while (true) {
        const {
          done,
          value,
        } =
          await reader.read();

        if (done) {
          break;
        }

        output +=
          decoder.decode(
            value,
            {
              stream: true,
            },
          );

        setMessages([
          ...next,
          {
            role: "assistant",
            content:
              output,
          },
        ]);
      }

      /*
       * Flush any remaining decoder
       * bytes.
       */
      output +=
        decoder.decode();

      if (output) {
        setMessages([
          ...next,
          {
            role: "assistant",
            content:
              output,
          },
        ]);
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Assistant unavailable",
      );
    } finally {
      setBusy(false);
    }
  }

  async function retry() {
    const lastUserMessage =
      [...messages]
        .reverse()
        .find(
          (message) =>
            message.role ===
            "user",
        );

    if (
      lastUserMessage
    ) {
      await sendMessage(
        lastUserMessage.content,
      );
    }
  }

  return (
    <>
      <button
        className="assistant-fab"
        onClick={() =>
          setOpen(true)
        }
        aria-label="Open AERIS AI assistant"
      >
        <Bot size={22} />

        <span className="fab-label">
          Ask AERIS
        </span>
      </button>

      {open && (
        <div
          className="assistant-backdrop"
          onMouseDown={(
            event,
          ) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              setOpen(false);
            }
          }}
        >
          <section
            className="assistant-panel"
            role="dialog"
            aria-modal="true"
            aria-label="AERIS AI assistant"
          >
            <header className="assistant-head">
              <div>
                <div className="flex items-center gap-2">
                  <div className="assistant-icon">
                    <Bot size={18} />
                  </div>

                  <div className="font-semibold">
                    AERIS Assistant
                  </div>
                </div>

                <div className="text-xs muted mt-1">
                  {locationName}
                  {" · "}
                  live context
                  checked on server
                </div>
              </div>

              <button
                className="icon-btn"
                onClick={() =>
                  setOpen(false)
                }
                aria-label="Close assistant"
              >
                <X size={19} />
              </button>
            </header>

            {!location && (
              <div className="assistant-error">
                <div>
                  AERIS needs your
                  current browser
                  location before
                  it can answer
                  live air-quality
                  questions.
                </div>
              </div>
            )}

            <div className="assistant-messages">
              {messages.length ===
                1 && (
                <div className="suggestions">
                  {suggestions.map(
                    (
                      suggestion,
                    ) => (
                      <button
                        key={
                          suggestion
                        }
                        className="suggestion"
                        onClick={() =>
                          void sendMessage(
                            suggestion,
                          )
                        }
                        disabled={
                          !location ||
                          busy
                        }
                      >
                        {
                          suggestion
                        }
                      </button>
                    ),
                  )}
                </div>
              )}

              {messages.map(
                (
                  message,
                  index,
                ) => (
                  <div
                    key={`${index}-${message.role}`}
                    className={`chat-bubble ${message.role}`}
                  >
                    {message.role ===
                      "assistant" && (
                      <div className="text-[11px] muted mb-1">
                        AERIS
                      </div>
                    )}

                    <div className="whitespace-pre-wrap leading-6">
                      {
                        message.content
                      }

                      {busy &&
                        index ===
                          messages.length -
                            1 &&
                        message.role ===
                          "assistant" &&
                        " ▍"}
                    </div>

                    {message.role ===
                      "assistant" &&
                      message.content && (
                        <button
                          className="copy-btn"
                          onClick={() =>
                            navigator.clipboard?.writeText(
                              message.content,
                            )
                          }
                        >
                          <Copy
                            size={
                              13
                            }
                          />

                          Copy
                        </button>
                      )}
                  </div>
                ),
              )}

              {error && (
                <div className="assistant-error">
                  <div>
                    {error}
                  </div>

                  <button
                    className="btn"
                    onClick={() =>
                      void retry()
                    }
                  >
                    <RefreshCw
                      size={
                        14
                      }
                    />

                    Retry
                  </button>
                </div>
              )}

              <div ref={endRef} />
            </div>

            <div className="assistant-context">
              <span className="status-dot" />

              AERIS re-checks AQI
              before answering.
              Live data is never
              invented.
            </div>

            <div className="assistant-input">
              <textarea
                value={text}
                maxLength={1000}
                rows={2}
                className="input"
                placeholder="Ask about pollution, exercise, masks, windows…"
                disabled={
                  !location ||
                  busy
                }
                onChange={(
                  event,
                ) =>
                  setText(
                    event.target
                      .value,
                  )
                }
                onKeyDown={(
                  event,
                ) => {
                  if (
                    event.key ===
                      "Enter" &&
                    !event.shiftKey
                  ) {
                    event.preventDefault();

                    void sendMessage(
                      text,
                    );
                  }
                }}
              />

              <button
                className="btn btn-primary send-btn"
                onClick={() =>
                  void sendMessage(
                    text,
                  )
                }
                disabled={
                  busy ||
                  !location ||
                  !text.trim()
                }
                aria-label="Send message"
              >
                <Send
                  size={17}
                />
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}