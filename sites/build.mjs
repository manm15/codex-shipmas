import { readdir, readFile, cp, mkdir, writeFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { build as bundle } from "esbuild";
import { build as client } from "vite";

await client({ configFile: "sites/vite.config.mjs" });
const mime = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".woff2": "font/woff2", ".woff": "font/woff", ".jpg": "image/jpeg", ".mp3": "audio/mpeg" };
const files = {};
async function register(url, path) {
  files[url] = { type: mime[extname(path)] ?? "application/octet-stream", data: (await readFile(path)).toString("base64") };
}
for (const file of await readdir("sites-build/client", { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue;
  const root = resolve("sites-build/client");
  const path = resolve(file.parentPath, file.name);
  await register(path.slice(root.length), path);
}
await register("/share-cover.jpg", "sites/share-cover.jpg");
for (const name of await readdir("sites/voice")) {
  if (/^[a-z-]+\.mp3$/.test(name)) await register("/voice/" + name, "sites/voice/" + name);
}

const worker = await bundle({
  entryPoints: ["sites/worker.mjs"],
  bundle: true,
  format: "esm",
  platform: "neutral",
  minify: true,
  write: false,
  target: "es2022",
  inject: ["sites/runtime-env.mjs"],
  plugins: [{
    name: "shipmas-sites",
    setup(b) {
      b.onResolve({ filter: /^shipmas:assets$/ }, () => ({ path: "assets", namespace: "shipmas" }));
      b.onResolve({ filter: /^\.\/localGithub$/ }, () => ({ path: "disabled-github-cli", namespace: "shipmas" }));
      b.onLoad({ filter: /^assets$/, namespace: "shipmas" }, () => ({ contents: "export default " + JSON.stringify(files) }));
      b.onLoad({ filter: /^disabled-github-cli$/, namespace: "shipmas" }, () => ({
        contents: "export const localGithubEnabled = () => false; export const localGithub = async () => null;",
      }));
    },
  }],
});
await mkdir("sites-build/dist/server", { recursive: true });
await mkdir("sites-build/dist/.openai", { recursive: true });
await writeFile("sites-build/dist/server/index.js", worker.outputFiles[0].contents);
await cp(".openai/hosting.json", "sites-build/dist/.openai/hosting.json");
const imported = await import(new URL("../sites-build/dist/server/index.js", import.meta.url));
const site = imported.default;
const home = await site.fetch(new Request("https://example.com/"));
const audit = await site.fetch(new Request("https://example.com/api/audit", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({username:"chaos-elf"}),
}), {});
if (!home.ok || !(await home.text()).includes("/assets/") || (await audit.json()).score !== 12) {
  throw Error("Sites Worker smoke check failed");
}
const demoVoice = await site.fetch(new Request("https://example.com/api/tts", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({text:"Ho, ho, ho!"}),
}), {});
if (demoVoice.headers.get("content-type") !== "audio/mpeg" || (await demoVoice.arrayBuffer()).byteLength < 1000) {
  throw Error("Sites Worker demo audio check failed");
}
