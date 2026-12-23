"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DeleteAllButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function onClick() {
    const ok = window.confirm(
      "Delete ALL your analyses, chat sessions and findings? This cannot be undone.",
    );
    if (!ok) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/delete-all", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(data.error ?? data.detail ?? `Delete failed (${res.status}).`);
        return;
      }
      setMsg(`Deleted ${data.deleted?.analyses ?? 0} analyses.`);
      router.refresh();
    } catch {
      setMsg("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={onClick}
        disabled={busy}
        className="self-start cursor-pointer rounded-full border-2 border-red-300 bg-white px-5 py-2 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
      >
        {busy ? "Deleting..." : "Delete all my data"}
      </button>
      {msg && <p className="text-sm text-gray-600">{msg}</p>}
    </div>
  );
}

