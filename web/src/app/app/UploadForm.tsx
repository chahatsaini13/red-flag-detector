"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const MAX_BYTES = 2 * 1024 * 1024;

// Android: 12/04/26, 5:18 pm - Name: msg   |   iOS: [04/12/26, 5:18:02 PM] Name: msg
const ANDROID_RE =
  /^\d{1,2}\/\d{1,2}\/\d{2,4},\s\d{1,2}:\d{2}(?:[\s\u202f]?[ap]\.?\s?m\.?)?\s-\s([^:]+?):\s/i;
const IOS_RE =
  /^\u200e?\[\d{1,2}\/\d{1,2}\/\d{2,4},\s\d{1,2}:\d{2}(?::\d{2})?(?:[\s\u202f]?[ap]\.?\s?m\.?)?\]\s([^:]+?):\s/i;

function findSenders(text: string): string[] {
  const counts = new Map<string, number>();
  for (const line of text.split(/\r?\n/)) {
    const m = ANDROID_RE.exec(line) ?? IOS_RE.exec(line);
    if (m) {
      const name = m[1].replace(/\u200e/g, "").trim();
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
}

export default function UploadForm() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [senders, setSenders] = useState<string[]>([]);
  const [youName, setYouName] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError("");
    setText("");
    setSenders([]);
    setYouName("");
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".txt")) {
      setError("Please upload the .txt file from WhatsApp's 'Export chat'.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("File is over 2 MB. Export a shorter chat (without media).");
      return;
    }

    const content = await file.text();
    const names = findSenders(content);
    if (names.length === 0) {
      setError("This doesn't look like a WhatsApp chat export.");
      return;
    }
    if (names.length > 2) {
      setError("Group chats aren't supported yet. Upload a one-to-one chat.");
      return;
    }
    if (names.length < 2) {
      setError("Only one person found in this chat. Need messages from both sides.");
      return;
    }
    setText(content);
    setSenders(names);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!text || !youName || !label.trim()) {
      setError("Pick the file, which name is you, and a label.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, you_name: youName, contact_label: label.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? data.detail ?? `Analysis failed (${res.status}).`);
        setBusy(false);
        return;
      }
      router.push(`/app/report/${data.analysis_id}`);
    } catch {
      setError("Network error. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card flex flex-col gap-4">
      <h2 className="text-2xl font-semibold text-blush-600">Analyze a chat</h2>

      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">WhatsApp export (.txt, max 2 MB)</span>
        <input type="file" accept=".txt,text/plain" onChange={onFile} disabled={busy} className="input file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-blush-200 file:px-4 file:py-1.5 file:font-bold file:text-blush-600" />
      </label>

      {senders.length === 2 && (
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Which name is you?</span>
          <select
            className="input"
            value={youName}
            onChange={(e) => setYouName(e.target.value)}
            disabled={busy}
          >
            <option value="">Select...</option>
            {senders.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium">Label for this chat (e.g. &quot;College friend&quot;)</span>
        <input
          className="input"
          value={label}
          maxLength={60}
          onChange={(e) => setLabel(e.target.value)}
          disabled={busy}
        />
      </label>

      <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-sm">
        <p className="font-semibold">Before you upload</p>
        <ul className="list-disc pl-5">
          <li>We try to mask phone numbers, emails, links and both names. Masking can miss things, such as nicknames, other people or places.</li>
          <li>The masked chat text is sent to Groq, and to Google Gemini as a backup. On its free tier, Google may use it to improve its products.</li>
          <li>The masked chat and your report are stored in our database until you delete them. Deleting does not recall text already sent to these AI services.</li>
          <li>Do not upload a chat that you are not comfortable sharing this way.</li>
        </ul>
      </div>

      <button
        type="submit"
        disabled={busy || !text}
        className="btn"
      >
        {busy ? "Analyzing... this can take a few minutes" : "Analyze"}
      </button>

      {busy && (
        <p className="text-sm text-gray-600">
          If the server was asleep, the first request takes longer. Keep this tab open.
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </form>
  );
}

