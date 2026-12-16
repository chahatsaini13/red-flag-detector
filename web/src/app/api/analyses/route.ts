import { callBackend, getUserId, json } from "@/lib/backend";

export async function GET() {
  const userId = await getUserId();
  if (!userId) return json({ error: "unauthorized" }, 401);
  return callBackend("/analyses", userId);
}
