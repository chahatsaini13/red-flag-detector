import "server-only";
import { auth } from "@/auth";

const API_URL = process.env.API_URL;
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY;

const WAKE_LIMIT_MS = 90_000;
const AWAKE_FOR_MS = 10 * 60_000; // Render free sleeps after about 15 idle minutes
let lastAwake = 0;

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

/** user_id ONLY ever comes from the verified session, never from the request. */
export async function getUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

/** Waits for a sleeping backend. Only /health is retried, so real requests are never sent twice. */
async function wakeBackend(url: string, key: string): Promise<void> {
  if (Date.now() - lastAwake < AWAKE_FOR_MS) return;
  const deadline = Date.now() + WAKE_LIMIT_MS;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${url}/health`, {
        headers: { "X-Internal-Key": key },
        cache: "no-store",
        signal: AbortSignal.timeout(Math.max(1_000, deadline - Date.now())),
      });
      if (res.ok) {
        lastAwake = Date.now();
        return;
      }
      if (res.status < 500) return; // awake but refusing: let the real call report it
    } catch {
      // not reachable yet
    }
    await new Promise((resolve) => setTimeout(resolve, 3_000));
  }
}

export async function callBackend(
  path: string,
  userId: string,
  opts: { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number } = {},
): Promise<Response> {
  if (!API_URL || !INTERNAL_API_KEY) {
    return json({ error: "server misconfigured" }, 500);
  }

  await wakeBackend(API_URL, INTERNAL_API_KEY);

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

  lastAwake = Date.now();
  const text = await res.text();
  return new Response(text, {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "application/json",
    },
  });
}
