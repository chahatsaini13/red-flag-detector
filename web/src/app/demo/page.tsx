import Link from "next/link";
import ReportView, { type Report } from "@/components/ReportView";
import demo from "./demo-report.json";

// Pre-computed report from the fake sample chat. Zero API or LLM calls.
export default function DemoPage() {
  return (
    <main className="quiet-bg w-full mx-auto flex w-full max-w-[1700px] flex-col gap-5 p-6">
      <div className="flex items-center justify-between">
        <Link href="/" className="btn-soft">
          &larr; Home
        </Link>
        <span className="rounded-full bg-foam-100 px-4 py-1 text-xs font-bold text-foam-700">
          Demo: fake sample chat
        </span>
      </div>

      <ReportView report={demo.report_json as unknown as Report} label="Demo chat" />

      <section className="card text-center">
        <h3 className="text-xl font-semibold text-blush-600">Ask about your own chat</h3>
        <p className="my-3 text-sm">
          Sign in to analyze a chat and ask things like &quot;did they ever apologize?&quot;, answered with exact quotes.
        </p>
        <Link href="/" className="btn">
          Sign in to start
        </Link>
      </section>
    </main>
  );
}


