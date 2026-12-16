import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { callBackend, getUserId } from "@/lib/backend";
import UploadForm from "./UploadForm";
import DeleteAllButton from "@/components/DeleteAllButton";

export default function AppHome() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-10 p-6">
      <Suspense fallback={<p>Loading...</p>}>
        <Header />
      </Suspense>
      <UploadForm />
      <section className="flex flex-col gap-4 border-t pt-6">
        <h2 className="text-xl font-semibold">Your analyses</h2>
        <Suspense fallback={<p className="text-sm text-gray-500">Loading history...</p>}>
          <History />
        </Suspense>
        <DeleteAllButton />
      </section>
    </main>
  );
}

async function Header() {
  const session = await auth();
  if (!session?.user) redirect("/");

  return (
    <header className="flex items-center justify-between">
      <span className="font-semibold">Red Flag Detector</span>
      <div className="flex items-center gap-3 text-sm">
        <span className="text-gray-600">{session.user.email}</span>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button className="underline">Sign out</button>
        </form>
      </div>
    </header>
  );
}

type AnalysisRow = {
  id: string;
  contact_label: string;
  status: string;
  created_at: string;
};

async function History() {
  const userId = await getUserId();
  if (!userId) redirect("/");

  const res = await callBackend("/analyses", userId);
  if (!res.ok) {
    return <p className="text-sm text-red-600">Could not load history ({res.status}).</p>;
  }
  const { analyses } = (await res.json()) as { analyses: AnalysisRow[] };

  if (analyses.length === 0) {
    return <p className="text-sm text-gray-500">No analyses yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {analyses.map((a) => (
        <li key={a.id} className="flex items-center justify-between rounded border p-3 text-sm">
          <div>
            <p className="font-medium">{a.contact_label}</p>
            <p className="text-gray-500">{a.created_at.slice(0, 10)}</p>
          </div>
          {a.status === "done" ? (
            <Link href={`/app/report/${a.id}`} className="underline">
              View report
            </Link>
          ) : (
            <span className="text-gray-500">{a.status}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
