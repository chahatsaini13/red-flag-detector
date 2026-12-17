import Link from "next/link";
import ReportView, { type Report } from "@/components/ReportView";
import demo from "./demo-report.json";

// Pre-computed report from the fake sample chat. Zero API or LLM calls.
export default function DemoPage() {
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm underline">
          &larr; Home
        </Link>
        <span className="rounded bg-amber-100 px-2 py-1 text-xs text-amber-800">
          Demo: fake sample chat
        </span>
      </div>

      <ReportView
        report={demo.report_json as unknown as Report}
        label="Demo chat"
      />

      <section className="border-t pt-6">
        <h3 className="text-lg font-semibold">Ask about this chat</h3>
        <p className="mt-2 text-sm text-gray-600">
          Sign in to analyze your own chat and ask questions like &quot;did they ever
          apologize?&quot;, answered with exact quotes.
        </p>
        <Link
          href="/"
          className="mt-3 inline-block rounded bg-black px-4 py-2 text-sm text-white"
        >
          Sign in with Google
        </Link>
      </section>
    </main>
  );
}

