import { callBackend, getUserId, json } from "@/lib/backend";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const userId = await getUserId();
  if (!userId) return json({ error: "unauthorized" }, 401);

  const { id } = await params;
  if (!/^[\w-]{1,64}$/.test(id)) return json({ error: "not found" }, 404);

  return callBackend(`/analyses/${encodeURIComponent(id)}`, userId);
}
