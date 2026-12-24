import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { Butterfly, Flower, Shell } from "@/components/Stickers";

const FEATURES = [
  { Icon: Shell, title: "Real stats", text: "Who starts conversations, who replies faster, and how it changes week by week." },
  { Icon: Flower, title: "Exact quotes", text: "Each red flag or healthy signal comes with the words from your chat." },
  { Icon: Butterfly, title: "Both sides", text: "Your messages are analyzed the same way as theirs." },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center gap-6 p-6">
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>

      <section className="relative overflow-hidden rounded-[2.5rem] border-4 border-white bg-gradient-to-b from-blush-200 to-blush-50 px-6 pb-24 pt-10 text-center shadow-xl shadow-blush-200">
        <Butterfly className="absolute left-6 top-6 w-14 -rotate-12" />
        <Butterfly className="absolute right-6 top-12 w-10 rotate-12" />
        <Flower className="absolute bottom-8 left-10 z-10 w-12" />
        <Shell className="absolute bottom-4 right-12 z-10 w-16" />
        <h1 className="font-display text-4xl font-semibold text-blush-600 sm:text-6xl">Red Flag Detector</h1>
        <p className="mx-auto mt-4 max-w-md">
          Import a WhatsApp chat export. See behavior patterns on both sides, each backed by exact quotes.
        </p>
        <p className="mt-2 text-sm font-bold">Patterns, not verdicts.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/app" });
            }}
          >
            <button className="btn">Sign in with Google</button>
          </form>
          <Link href="/demo" className="btn-soft">
            Try demo
          </Link>
        </div>
        <svg viewBox="0 0 1200 80" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-20 w-full">
          <path d="M0 35c150-40 300 40 600 5s450 25 600-10v50H0Z" fill="#9bdcd2" />
          <path d="M0 60c200 25 350-30 600-5s400 15 600-10v35H0Z" fill="#fdf0e4" />
        </svg>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        {FEATURES.map(({ Icon, title, text }) => (
          <div key={title} className="card flex flex-col items-center gap-2 text-center">
            <Icon className="h-12 w-12" />
            <h2 className="text-lg font-semibold text-blush-600">{title}</h2>
            <p className="text-sm">{text}</p>
          </div>
        ))}
      </div>
    <p className="py-4 text-center text-sm"><a className="underline" href="/privacy">Privacy Policy</a></p>
</main>
  );
}

async function RedirectIfSignedIn() {
  const session = await auth();
  if (session?.user) redirect("/app");
  return null;
}
