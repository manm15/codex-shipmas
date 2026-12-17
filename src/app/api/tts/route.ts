import { input } from "@/lib/request";
import { keyFor, openAI } from "@/lib/openai";
export async function POST(req: Request) {
  const key = keyFor(req);
  const text = await input(req, "text");
  if (typeof text !== "string" || !text.trim() || text.length > 500)
    return Response.json({ fallback: true }, { status: 400 });
  if (key) {
    try {
      const r = await openAI(
        "audio/speech",
        key,
        {
          model: "tts-1",
          voice: process.env.OPENAI_TTS_VOICE || "onyx",
          input: text,
        },
        req.signal,
      );
      if (r.headers.get("content-type")?.startsWith("audio/")) {
        const bytes = await r.arrayBuffer();
        if (bytes.byteLength)
          return new Response(bytes, {
            headers: {
              "Content-Type": "audio/mpeg",
              "Cache-Control": "no-store",
            },
          });
      }
    } catch {
      /* Browser speech is available without a server key. */
    }
  }
  return Response.json({ fallback: true });
}
