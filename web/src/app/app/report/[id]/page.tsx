import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { callBackend, getUserId } from "@/lib/backend";
import ReportView, { type Report } from "@/components/ReportView";

import ChatPanel, { type Message } from "@/components/ChatPanel";

export default function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="quiet-bg mx-auto flex w-full max-w-[1800px] flex-col gap-5 p-4 sm:p-6">
      <Link href="/app" className="btn-soft self-start">
        &larr; Back
      </Link>
      <Suspense fallback={<p className="card">Loading report...</p>}>
        <ReportLoader params={params} />
      </Suspense>
    </main>
  );
}

async function ReportLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getUserId();
  if (!userId) redirect("/");
  if (!/^[\w-]{1,64}$/.test(id)) notFound();

  // Server-side calls: user_id comes from the session.
  const path = `/analyses/${encodeURIComponent(id)}`;
  const res = await callBackend(path, userId);
  if (res.status === 404) notFound();
  if (!res.ok) {
    return <p className="card">Could not load the report ({res.status}). Try again.</p>;
  }

  const data = (await res.json()) as {
    status: string;
    contact_label: string;
    report_json: Report | null;
  };
  if (data.status !== "done" || !data.report_json) {
    return <p className="card">This analysis is {data.status}. No report to show.</p>;
  }

  const chatRes = await callBackend(`${path}/chat`, userId);
  const messages = chatRes.ok ? ((await chatRes.json()) as { messages: Message[] }).messages : null;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <aside className="order-2 min-w-0 xl:order-1 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:overflow-y-auto">
        {messages ? (
          <ChatPanel analysisId={id} messages={messages} />
        ) : (
          <p className="card">Could not load the chat ({chatRes.status}).</p>
        )}
      </aside>
      <div className="order-1 flex min-w-0 flex-col gap-5 xl:order-2">
        <ReportView report={data.report_json} label={data.contact_label} />
        
      </div>
    </div>
  );
}


