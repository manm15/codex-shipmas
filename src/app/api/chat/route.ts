import { input } from "@/lib/request";
import { keyFor, openAI } from "@/lib/openai";
export async function POST(req: Request) {
  const messages = await input(req, "messages");
  if (!Array.isArray(messages) || !messages.length || messages.length > 8 ||
    !messages.every(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string" && m.content.trim() && m.content.length <= 500) || messages.at(-1).role !== "user")
    return Response.json({ error: "Send a short message to Santa." }, { status: 400 });
  const latest = messages.at(-1).content as string;
  const fallback = /thank/i.test(latest) ? "Ho ho ho, you're very welcome! May your builds be green and your cocoa warm." : /sleep|tired|burnout/i.test(latest) ? "Even the elves take a cocoa break. Rest is part of good work, dear friend. What's one thing you can leave for tomorrow?" : /gift|christmas|holiday/i.test(latest) ? "A little rest, a kind code review, and a green build: splendid gifts! What's on your wish list this year?" : "Ho ho ho! I'm Santa, keeper of the commit list. Tell me what's on your mind, or share a GitHub handle or repository URL and we'll check the list together.";
  const key = keyFor(req);
  if (key) try {
    const response = await openAI("chat/completions", key, {
      model: process.env.OPENAI_CHAT_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini",
      max_tokens: 120,
      messages: [{ role: "system", content: "You are a warm, playful, family-friendly Santa in Shipmas. Converse naturally in one or two short sentences, at most 450 characters. Remember this conversation. Never claim to have inspected GitHub or decided a verdict: only the separate audit can do that. Invite a GitHub handle or repository URL when relevant. Do not ask for credentials. You are an AI Santa character." }, ...messages.map(m => ({ role: m.role, content: m.content }))],
    }, req.signal);
    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content;
    if (typeof reply === "string" && reply.trim()) return Response.json({ reply: reply.trim().slice(0, 500), mode: "openai" }, { headers: { "Cache-Control": "no-store" } });
  } catch { /* Local Santa keeps the conversation available. */ }
  return Response.json({ reply: fallback, mode: "local" }, { headers: { "Cache-Control": "no-store" } });
}
