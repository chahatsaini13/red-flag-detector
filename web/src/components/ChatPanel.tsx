"use client";

import { useState } from "react";

export type Message = { ts: string; who: "You" | "Them"; text: string };
type Evidence = { who: string; quote: string; date: string };

const toInput = (ts: string) => ts.replace(" ", "T");

export default function ChatPanel({ analysisId, messages }: { analysisId: string; messages: Message[] }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState<{ text: string; evidence: Evidence[] } | null>(null);

  if (messages.length === 0) return <p className="card">No stored chat for this report.</p>;

  const first = toInput(messages[0].ts);
  const last = toInput(messages[messages.length - 1].ts);
  const start = from || first;
  const end = to || last;
  const shown = messages.filter((m) => toInput(m.ts) >= start && toInput(m.ts) <= end);

  function pick(setter: (v: string) => void, value: string) {
    setter(value);
    setAnswer(null);
    setError("");
  }

  async function onAsk(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setAnswer(null);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis_id: analysisId, question: question.trim(), ...(from || to ? { start, end } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error ?? data.detail;
        setError(typeof msg === "string" ? msg : `Could not answer (${res.status}).`);
        return;
      }
      setAnswer({ text: String(data.answer ?? ""), evidence: data.evidence ?? [] });
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card flex flex-col gap-3">
      <h3 className="text-xl font-semibold text-blush-600">Your chat</h3>
      <p className="text-xs">Masked copy of the analyzed part, from {messages[0].ts} to {messages[messages.length - 1].ts}.</p>

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs font-bold">
          From
          <input type="datetime-local" className="input" value={start} min={first} max={last} onChange={(e) => pick(setFrom, e.target.value)} disabled={busy} />
        </label>
        <label className="text-xs font-bold">
          To
          <input type="datetime-local" className="input" value={end} min={first} max={last} onChange={(e) => pick(setTo, e.target.value)} disabled={busy} />
        </label>
      </div>
      <div className="flex items-center justify-between text-xs font-bold">
        <span>{shown.length} of {messages.length} messages</span>
        <button type="button" className="underline" onClick={() => { pick(setFrom, ""); setTo(""); }}>
          Show all
        </button>
      </div>

      <div className="flex max-h-[55vh] flex-col gap-2 overflow-y-auto rounded-2xl bg-sand-100 p-3">
        {shown.map((m, i) => (
          <div key={i} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.who === "You" ? "self-end bg-blush-200" : "self-start bg-foam-100"}`}>
            <p className="whitespace-pre-wrap break-words">{m.text}</p>
            <p className="mt-1 text-[10px] opacity-70">{m.who} &middot; {m.ts}</p>
          </div>
        ))}
        {shown.length === 0 && <p className="text-sm">No messages in this range.</p>}
      </div>

      <form onSubmit={onAsk} className="flex flex-col gap-2">
        <input className="input" placeholder={from || to ? "Ask about only the messages shown" : "e.g. Did they ever apologize?"} value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} disabled={busy} />
        <button className="btn" disabled={busy || question.trim().length < 3 || shown.length === 0}>
          {busy ? "Thinking..." : from || to ? "Ask about this range" : "Ask about the whole chat"}
        </button>
      </form>
      {error && <p className="text-sm font-bold text-red-600">{error}</p>}
      {answer && (
        <div className="rounded-2xl bg-blush-50 p-3 text-sm">
          <p>{answer.text}</p>
          {answer.evidence.map((ev, i) => (
            <p key={i} className="mt-2 italic">{ev.who}: &ldquo;{ev.quote}&rdquo; ({ev.date})</p>
          ))}
        </div>
      )}
    </section>
  );
}

