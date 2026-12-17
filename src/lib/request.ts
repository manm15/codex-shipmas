import { parseTarget } from "./target";
export async function input(req: Request, field: string) {
  if (Number(req.headers.get("content-length")) > 4096) return null;
  try {
    const data = await req.json();
    return data?.[field] ?? null;
  } catch {
    return null;
  }
}
export async function targetFor(req: Request) {
  return parseTarget(await input(req, "username"));
}
