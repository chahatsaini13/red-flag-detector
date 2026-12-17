import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { callBackend, getUserId } from "@/lib/backend";
import ReportView, { type Report } from "@/components/ReportView";
import AskBox from "@/components/AskBox";

export default function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="quiet-bg w-full mx-auto flex max-w-[1700px] flex-col gap-6 p-6">
      <Link href="/app" className="text-sm underline">
        &larr; Back
      </Link>
      <Suspense fallback={<p>Loading report...</p>}>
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

  // Server-side call: same backend helper, user_id from the session.
  const res = await callBackend(`/analyses/${encodeURIComponent(id)}`, userId);
  if (res.status === 404) notFound();
  if (!res.ok) {
    return <p className="text-red-600">Could not load the report ({res.status}). Try again.</p>;
  }

  const data = (await res.json()) as {
    status: string;
    contact_label: string;
    report_json: Report | null;
  };

  if (data.status !== "done" || !data.report_json) {
    return <p>This analysis is {data.status}. No report to show.</p>;
  }

  return (
    <>
      <ReportView report={data.report_json} label={data.contact_label} />
      <AskBox analysisId={id} />
    </>
  );
}



