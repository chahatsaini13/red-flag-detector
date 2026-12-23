import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { callBackend, getUserId } from "@/lib/backend";
import UploadForm from "./UploadForm";
import DeleteAllButton from "@/components/DeleteAllButton";
import { Butterfly, Flower, Shell } from "@/components/Stickers";

export default function AppHome() {
  return (
    <main className="quiet-bg mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 sm:p-6">
      <Suspense fallback={<p className="card">Loading...</p>}>
        <Header />
      </Suspense>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <UploadForm />
        <section className="card flex flex-col gap-4">
          <h2 className="flex items-center gap-2 text-2xl font-semibold text-blush-600">
            <Shell className="h-8 w-8" />
            Your analyses
          </h2>
          <Suspense fallback={<p className="text-sm">Loading history...</p>}>
            <History />
          </Suspense>
          <div className="border-t-2 border-blush-100 pt-4">
            <DeleteAllButton />
          </div>
        </section>
      </div>
    </main>
  );
}

async function Header() {
  const session = await auth();
  if (!session?.user) redirect("/");

  return (
    <header className="relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-[2rem] border-4 border-white bg-gradient-to-r from-blush-200 to-blush-50 px-6 py-4 shadow-lg shadow-blush-200">
      <Butterfly className="absolute right-4 top-1 w-10 rotate-12 opacity-80" />
      <Flower className="absolute right-20 bottom-1 w-8 opacity-80" />
      <span className="font-display text-2xl font-semibold text-blush-600">Red Flag Detector</span>
      <div className="relative z-10 flex items-center gap-3 text-sm">
        <span className="hidden font-bold sm:inline">{session.user.email}</span>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button className="btn-soft">Sign out</button>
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
    return <p className="text-sm font-bold text-red-600">Could not load history ({res.status}).</p>;
  }
  const { analyses } = (await res.json()) as { analyses: AnalysisRow[] };

  if (analyses.length === 0) {
    return <p className="text-sm">No analyses yet. Upload a chat to get your first dashboard.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {analyses.map((a) => (
        <li key={a.id} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-blush-100 bg-white p-3 text-sm">
          <div className="min-w-0">
            <p className="truncate font-bold">{a.contact_label}</p>
            <p className="text-xs">{a.created_at.slice(0, 10)}</p>
          </div>
          {a.status === "done" ? (
            <Link href={`/app/report/${a.id}`} className="btn-soft shrink-0">
              View report
            </Link>
          ) : (
            <span className="shrink-0 rounded-full bg-sand-100 px-3 py-1 text-xs font-bold">{a.status}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
