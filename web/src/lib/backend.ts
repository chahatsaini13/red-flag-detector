import "server-only";
import { auth } from "@/auth";

const API_URL = process.env.API_URL;
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY;

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

/** user_id ONLY ever comes from the verified session, never from the request. */
export async function getUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function callBackend(
  path: string,
  userId: string,
  opts: { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number } = {},
): Promise<Response> {
  if (!API_URL || !INTERNAL_API_KEY) {
    return json({ error: "server misconfigured" }, 500);
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Key": INTERNAL_API_KEY,
        "X-User-Id": userId,
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      cache: "no-store",
      signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
    });
  } catch (e) {
    const timedOut = e instanceof Error && e.name === "TimeoutError";
    return json(
      {
        error: timedOut
          ? "backend timed out"
          : "backend unreachable (it may be waking up, try again in a minute)",
      },
      timedOut ? 504 : 502,
    );
  }

  const text = await res.text();
  return new Response(text, {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "application/json",
    },
  });
}
