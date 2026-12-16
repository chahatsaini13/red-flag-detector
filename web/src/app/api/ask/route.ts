import { callBackend, getUserId, json } from "@/lib/backend";

export const maxDuration = 60;

export async function POST(req: Request) {
  const userId = await getUserId();
  if (!userId) return json({ error: "unauthorized" }, 401);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) ?? {};
  } catch {
    return json({ error: "invalid JSON" }, 400);
  }

  const { analysis_id, question } = body;

  if (
    (typeof analysis_id !== "string" && typeof analysis_id !== "number") ||
    String(analysis_id).length === 0 ||
    String(analysis_id).length > 64
  ) {
    return json({ error: "analysis_id is required" }, 400);
  }
  if (typeof question !== "string" || !question.trim() || question.length > 500) {
    return json({ error: "question is required (max 500 chars)" }, 400);
  }

  // Only whitelisted fields go to the backend; user_id comes from the session.
  return callBackend("/ask", userId, {
    method: "POST",
    body: { analysis_id, question: question.trim() },
    timeoutMs: 55_000,
  });
}
