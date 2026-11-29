"use client";
import { useState } from "react";
import { Send, Copy } from "lucide-react";
import { useAppLocation } from "@/components/location-context";

export default function AssistantPage() {
  const { location } = useAppLocation();
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<
    { role: "user" | "assistant"; content: string }[]
  >([
    {
      role: "assistant",
      content:
        "I’m AERIS. Ask me about today’s pollution, commuting, children, exercise, masks, windows, indoor air, or how to reduce exposure.",
    },
  ]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    if (!text.trim() || busy || !location) return;
    const user = text.trim();
    setText("");
    setError("");
    const next = [...messages, { role: "user" as const, content: user }];
    setMessages(next);
    setBusy(true);
    try {
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          messages: next.slice(-10),
          lat: location.lat,
          lon: location.lon,
          locationName: location.name,
          preferences: {},
          standard: "us-epa",
        }),
      });
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.error || "Assistant unavailable");
      }
      const reader = r.body?.getReader();
      if (!reader) throw new Error("No stream");
      const dec = new TextDecoder();
      let out = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        out += dec.decode(value, { stream: true });
        setMessages([...next, { role: "assistant", content: out }]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Assistant unavailable");
      /* Put the question back so it can be sent again. */
      setMessages(messages);
      setText(user);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="content">
      <div className="max-w-4xl mx-auto">
        <div className="card p-5">
          <div className="flex justify-between gap-3">
            <div>
              <div className="label">AI Assistant</div>
              <h1 className="text-2xl font-bold mt-1">Ask AERIS</h1>
            </div>
            <div className="pill">
              {location?.name} · US AQI · live context on server
            </div>
          </div>
          <div
            role="log"
            aria-label="Conversation"
            aria-busy={busy}
            className="mt-5 space-y-4 min-h-[420px]"
          >
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  m.role === "user"
                    ? "ml-auto max-w-[80%] rounded-2xl bg-emerald-500/15 p-4"
                    : "max-w-[85%] rounded-2xl border border-[var(--border)] p-4"
                }
              >
                <div className="text-xs muted mb-1">
                  {m.role === "user" ? "You" : "AERIS"}
                </div>
                <div className="whitespace-pre-wrap leading-7">
                  {m.content}
                  {busy && i === messages.length - 1 && m.role === "assistant"
                    ? " ▍"
                    : ""}
                </div>
                {m.role === "assistant" && i > 0 && (
                  <div className="mt-3 flex gap-2">
                    <button
                      className="btn"
                      onClick={() => navigator.clipboard?.writeText(m.content)}
                    >
                      <Copy size={15} />
                      Copy
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
          {error && (
            <div className="assistant-error" role="alert">
              {error}
            </div>
          )}
          <div className="mt-4 flex gap-2">
            <textarea
              aria-label="Message to AERIS"
              className="input"
              value={text}
              maxLength={1000}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="e.g. Is it okay to jog right now?"
            />
            <button
              aria-label="Send message"
              className="btn btn-primary"
              onClick={send}
              disabled={busy}
            >
              <Send size={17} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
