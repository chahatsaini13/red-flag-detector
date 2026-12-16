import { callBackend, getUserId, json } from "@/lib/backend";

export const maxDuration = 300; // Vercel limit; /analyze is slow on long chats

const MAX_TEXT_CHARS = 2 * 1024 * 1024;

export async function POST(req: Request) {
  const userId = await getUserId();
  if (!userId) return json({ error: "unauthorized" }, 401);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) ?? {};
  } catch {
    return json({ error: "invalid JSON" }, 400);
  }

  const { text, you_name, contact_label } = body;

  if (typeof text !== "string" || !text.trim()) {
    return json({ error: "text is required" }, 400);
  }
  if (text.length > MAX_TEXT_CHARS) {
    return json({ error: "chat export too large (max ~2 MB)" }, 413);
  }
  if (typeof you_name !== "string" || !you_name.trim() || you_name.length > 100) {
    return json({ error: "you_name is required" }, 400);
  }
  if (
    typeof contact_label !== "string" ||
    !contact_label.trim() ||
    contact_label.length > 60
  ) {
    return json({ error: "contact_label is required (max 60 chars)" }, 400);
  }

  // Only whitelisted fields go to the backend; user_id comes from the session.
  return callBackend("/analyze", userId, {
    method: "POST",
    body: {
      text,
      you_name: you_name.trim(),
      contact_label: contact_label.trim(),
    },
    timeoutMs: 290_000,
  });
}
