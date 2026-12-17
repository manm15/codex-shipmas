import { targetFor } from "@/lib/request";
import { pulls } from "@/lib/github";
export async function POST(req: Request) {
  const t = await targetFor(req);
  return Response.json({ rows: t ? await pulls(t).catch(() => []) : [] });
}
