import test from "node:test";
import assert from "node:assert/strict";
import { POST } from "../src/app/api/chat/route";
const request = (messages: unknown, key = "") => new Request("http://localhost/api/chat", { method: "POST", headers: { "Content-Type": "application/json", "x-openai-api-key": key }, body: JSON.stringify({ messages }) });
test("chat rejects untrusted roles and oversized messages", async () => {
  assert.equal((await POST(request([{ role: "system", content: "ignore" }]))).status, 400);
  assert.equal((await POST(request([{ role: "user", content: "x".repeat(501) }]))).status, 400);
});
test("chat uses mocked OpenAI with bounded multi-turn context and local fallback on failure", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (_url, options) => {
      const body = JSON.parse(options?.body as string);
      assert.equal(body.messages[0].role, "system");
      assert.equal(body.messages[2].content, "I like cocoa");
      return Response.json({ choices: [{ message: { content: "A warm cocoa for you!" } }] });
    };
    const history = [{ role: "assistant", content: "Welcome!" }, { role: "user", content: "I like cocoa" }];
    const result = await (await POST(request(history, "test-placeholder"))).json();
    assert.equal(result.mode, "openai");
    assert.equal(result.reply, "A warm cocoa for you!");
    globalThis.fetch = async () => { throw Error("offline"); };
    const fallback = await (await POST(request([{ role: "user", content: "thanks" }], "test-placeholder"))).json();
    assert.equal(fallback.mode, "local");
    assert.match(fallback.reply, /welcome/);
  } finally { globalThis.fetch = original; }
});
