/** Wakes the sleeping backend. Public on purpose: it returns nothing and reads no user data. */
export async function POST(): Promise<Response> {
  const url = process.env.API_URL;
  const key = process.env.INTERNAL_API_KEY;
  if (url && key) {
    try {
      await fetch(`${url}/health`, {
        headers: { "X-Internal-Key": key },
        cache: "no-store",
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      // still waking up: the request itself has already started the wake
    }
  }
  return new Response(null, { status: 204 });
}
