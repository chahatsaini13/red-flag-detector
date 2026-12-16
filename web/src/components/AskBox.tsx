"use client";

import { useState } from "react";

type QA = { question: string; answer: string; evidence: string[] };

function evidenceLines(e: unknown): string[] {
  if (!Array.isArray(e)) return [];
  const out: string[] = [];
  for (const item of e) {
    if (typeof item === "string") {
      out.push(item);
    } else if (item && typeof item === "object") {
      const o = item as Record<string, unknown>;
      const who = o.who ? `${String(o.who)}: ` : "";
      const date = o.date ? ` (${String(o.date).slice(0, 10)})` : "";
      const quotes = Array.isArray(o.quotes)
        ? o.quotes.map(String)
        : [String(o.quote ?? o.text ?? JSON.stringify(o))];
      for (const q of quotes) out.push(`${who}"${q}"${date}`);
    }
  }
  return out;
}

export default function AskBox({ analysisId }: { analysisId: string }) {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<QA[]>([]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis_id: analysisId, question: q }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? data.detail ?? `Could not answer (${res.status}).`);
        return;
      }
      setHistory((h) => [
        {
          question: q,
          answer: String(data.answer ?? ""),
          evidence: evidenceLines(data.evidence ?? data.quotes),
        },
        ...h,
      ]);
      setQuestion("");
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-4 border-t pt-6">
      <h3 className="text-lg font-semibold">Ask about this chat</h3>
      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          className="flex-1 rounded border p-2 text-sm"
          placeholder='e.g. "Did they ever apologize?"'
          value={question}
          maxLength={500}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={busy}
        />
        <button
          type="submit"
          disabled={busy || !question.trim()}
          className="rounded bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {busy ? "Thinking..." : "Ask"}
        </button>
      </form>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {history.map((qa, i) => (
        <div key={i} className="rounded border p-3 text-sm">
          <p className="font-medium">Q: {qa.question}</p>
          <p className="mt-1">{qa.answer}</p>
          {qa.evidence.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1">
              {qa.evidence.map((ev, j) => (
                <li key={j} className="border-l-4 border-gray-300 pl-3 italic">
                  {ev}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </section>
  );
}
