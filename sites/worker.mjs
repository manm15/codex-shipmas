import assets from "shipmas:assets";
import { configureRuntime } from "./runtime-env.mjs";
import { POST as audit } from "../src/app/api/audit/route";
import { POST as chat } from "../src/app/api/chat/route";
import { POST as pulls } from "../src/app/api/pulls/route";
import { POST as tts } from "../src/app/api/tts/route";
import { GET as badge } from "../src/app/api/badge/route";
import { GET as health } from "../src/app/api/health/route";
import { input } from "../src/lib/request";
import { parseTarget } from "../src/lib/target";

const cueClips = new Map([
  ["Ho, ho, ho! Now, let’s see who made the nice list.", "preview"],
  ["Ho, ho, ho!", "laugh"],
  ["“wip”", "chaos-reading"],
  ["“Clarify the Shipmas sample submission…”", "andytyler-reading"],
  ["“Import the RoBots source snapshot”", "analysttom-reading"],
  ["“Add tests for sleigh brakes”", "nice-reading"],
  ["@chaos-elf is naughty! No presents this year!", "chaos-verdict"],
  ["@kind-elf is on the nice list! Hop in. This one’s for you!", "nice-verdict"],
]);

async function speech(request) {
  const phrase = await input(request.clone(), "text");
  const clip = typeof phrase === "string" ? cueClips.get(phrase.trim()) : null;
  if (clip && !request.headers.has("x-openai-api-key")) {
    const audio = asset("/voice/" + clip + ".mp3", "GET");
    audio.headers.set("X-Shipmas-Audio", "recorded-openai");
    return audio;
  }
  const live = await tts(request);
  if (!request.headers.has("x-openai-api-key") && !live.headers.get("content-type")?.startsWith("audio/") &&
      request.headers.get("x-santa-cue") === "verdict" && typeof phrase === "string") {
    const name = /^(?:Nice!|@[^ ]+ is on the nice list!)/i.test(phrase) ? "generic-nice"
      : /^(?:Naughty!|@[^ ]+ is naughty!)/i.test(phrase) ? "generic-naughty" : null;
    if (name) {
      const audio = asset("/voice/" + name + ".mp3", "GET");
      audio.headers.set("X-Shipmas-Audio", "recorded-openai");
      return audio;
    }
  }
  return live;
}

const posts = new Map([["/api/audit", audit], ["/api/chat", chat], ["/api/pulls", pulls], ["/api/tts", speech]]);
const gets = new Map([["/api/badge", badge], ["/api/health", health]]);
const escape = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const decodeBase64 = (value) => Uint8Array.from(atob(value), (byte) => byte.charCodeAt(0));

function asset(path, method) {
  const file = assets[path];
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(method === "HEAD" ? null : decodeBase64(file.data), {
    headers: {
      "Content-Type": file.type,
      "Cache-Control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function previewAudio(request) {
  const path = "/voice/preview.mp3";
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("Range") ?? "");
  if (!range || request.method !== "GET") return asset(path, request.method);
  const bytes = decodeBase64(assets[path].data);
  const first = Number(range[1]);
  const last = range[2] ? Math.min(bytes.length - 1, Number(range[2])) : bytes.length - 1;
  if (first > last) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${bytes.length}` } });
  return new Response(bytes.subarray(first, last + 1), {
    status: 206, headers: {
      "Content-Type": "audio/mpeg",
      "Accept-Ranges": "bytes",
      "Content-Range": `bytes ${first}-${last}/${bytes.length}`,
      "Content-Length": String(last - first + 1),
    },
  });
}

function profilePage(url, method) {
  const found = /^\/u\/([^/]+)\/?$/.exec(url.pathname);
  const title = "Git Naughty or Nice";
  let label = title;
  if (found) {
    let handle;
    try { handle = decodeURIComponent(found[1]); } catch { return new Response("Not found", {status:404}); }
    const repo = url.searchParams.get("repo");
    const target = parseTarget(repo ? `${handle}/${repo}` : handle);
    if (!target) return new Response("Invalid GitHub target", { status: 400 });
    label = `${target.slug} · ${title}`;
  }
  const image = escape(new URL("/api/social-card", url).href);
  const tags = `<meta property="og:title" content="${escape(label)}"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${image}">`;
  const html = new TextDecoder().decode(decodeBase64(assets["/index.html"].data));
  const body = html.replace("</head>", tags + "</head>").replace(`<title>${title}</title>`, `<title>${escape(label)}</title>`);
  return new Response(method === "HEAD" ? null : body, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" } });
}

export default {
  async fetch(req, env) {
    configureRuntime(env);
    const url = new URL(req.url);
    const path = url.pathname;
    const method = req.method;
    const read = method === "GET" || method === "HEAD";
    if (read && path === "/api/voice-preview") return previewAudio(req);
    if (posts.has(path)) return method === "POST" ? posts.get(path)(req)
      : new Response(null, { status: 405, headers: { Allow: "POST" } });
    if (gets.has(path)) {
      if (!read) return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
      const answer = await gets.get(path)(req);
      return method === "HEAD" ? new Response(null, { status: answer.status, headers: answer.headers }) : answer;
    }
    if (!read) return new Response("Not found", { status: 404 });
    if (path === "/api/social-card") return asset("/share-cover.jpg", method);
    if (path.startsWith("/assets/")) return asset(path, method);
    if (path === "/" || path.startsWith("/u/")) return profilePage(url, method);
    return new Response("Not found", { status: 404 });
  },
};
