import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const localGithubStub = "\0shipmas-local-github";

export default defineConfig({
  root: path("./"),
  publicDir: false,
  plugins: [{
    name: "shipmas-browser-github",
    enforce: "pre",
    resolveId(source, importer) {
      if (source === "./localGithub" && importer === path("../src/lib/github.ts")) {
        return localGithubStub;
      }
    },
    load(id) {
      if (id === localGithubStub) {
        return `
          export const localGithubEnabled = () => false;
          export const localGithub = async () => null;
        `;
      }
    },
  }],
  resolve: {
    alias: {
      "@": path("../src"),
      "@santa/scene": path("../src/northPole/index.ts"),
    },
  },
  define: {
    "process.env.GITHUB_TOKEN": "undefined",
    "process.env.NEXT_PUBLIC_SHIPMAS_SITES_BROWSER": JSON.stringify("1"),
    "process.env.NEXT_PUBLIC_SHIPMAS_URL": "undefined",
  },
  esbuild: { jsx: "automatic" },
  css: { postcss: path("../") },
  build: {
    outDir: path("../sites-build/client"),
    emptyOutDir: true,
  },
});
