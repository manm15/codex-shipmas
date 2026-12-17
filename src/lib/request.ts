import { parseTarget } from "./target";

const limit = 4096;
export async function input(req: Request, field: string): Promise<unknown> {
  if (!req.body || Number(req.headers.get("content-length")) > limit)
    return null;
  // Bound the actual body as well as the declared length (chunked requests).
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let json = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        void reader.cancel().catch(() => {});
        return null;
      }
      json += decoder.decode(value, { stream: true });
    }
    return JSON.parse(json + decoder.decode())?.[field] ?? null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
export async function targetFor(req: Request) {
  return parseTarget(await input(req, "username"));
}
