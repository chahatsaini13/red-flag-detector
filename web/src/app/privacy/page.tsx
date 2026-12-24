const EMAIL = "chahatsaini1309@gmail.com";

export const metadata = { title: "Privacy Policy | Red Flag Detector" };

const sections = [
  {
    title: "What we collect",
    items: [
      "From Google sign-in: your name, email address, profile picture and sign-in records.",
      "The WhatsApp export you upload, the contact label you type and the questions you ask.",
      "A daily count of your analyses and questions, to enforce limits.",
    ],
  },
  {
    title: "How your chat is handled",
    items: [
      "Phone numbers, emails, links and the two chat participants' names are masked before any chat text goes to the AI provider. Masking is automatic and can miss things.",
      "Nicknames, names of other people, addresses and other personal details in messages are NOT masked.",
      "Your contact label is not masked. Names, nicknames and other details you type in a question are not masked either, and questions are sent to the AI provider.",
    ],
  },
  {
    title: "What we store",
    items: [
      "The masked text of the analysed part of your chat, statistics, findings with quotes and your contact label.",
      "The original uploaded file is not saved.",
    ],
  },
  {
    title: "Who processes your data",
    items: [
      "Vercel (website), Render (server), Neon (database), Google (sign-in) and Groq (AI analysis, with Zero Data Retention turned on).",
      "We do not sell your data or use it for advertising.",
    ],
  },
  {
    title: "Deleting your data",
    items: [
      "The Delete all my data button removes your analyses, stored chat text and findings.",
      "Your account details and usage counts remain. Email us to delete those too.",
    ],
  },
  {
    title: "Your responsibility",
    items: [
      "A chat includes another person's messages. Upload only chats you are part of, and think about their privacy before you do.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <div className="card p-6 space-y-6">
        <h1 className="text-3xl font-bold">Privacy Policy</h1>
        <p>Red Flag Detector is a student portfolio project. Last updated 24 December 2026.</p>
        {sections.map((s) => (
          <section key={s.title} className="space-y-2">
            <h2 className="text-xl font-semibold">{s.title}</h2>
            <ul className="list-disc space-y-1 pl-5">
              {s.items.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        ))}
        <p>
          Contact: <a className="underline" href={"mailto:" + EMAIL}>{EMAIL}</a>
        </p>
        <a className="underline" href="/">Back to home</a>
      </div>
    </main>
  );
}
