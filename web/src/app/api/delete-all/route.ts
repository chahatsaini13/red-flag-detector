import { callBackend, getUserId, json } from "@/lib/backend";

export async function POST() {
  const userId = await getUserId();
  if (!userId) return json({ error: "unauthorized" }, 401);
  return callBackend("/delete-all", userId, { method: "POST" });
}
