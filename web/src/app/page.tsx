import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 p-6">
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>

      <h1 className="text-3xl font-bold">Red Flag Detector</h1>
      <p className="text-gray-600">
        Import a WhatsApp chat export. See behavior patterns on both sides, each
        backed by exact quotes. Patterns, not verdicts.
      </p>

      <div className="flex gap-3">
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/app" });
          }}
        >
          <button className="rounded bg-black px-4 py-2 text-white">
            Sign in with Google
          </button>
        </form>
        <Link href="/demo" className="rounded border px-4 py-2">
          Try demo
        </Link>
      </div>
    </main>
  );
}

async function RedirectIfSignedIn() {
  const session = await auth();
  if (session?.user) redirect("/app");
  return null;
}
