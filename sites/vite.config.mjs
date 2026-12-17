import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  root: path("./"),
  publicDir: false,
  resolve: {
    alias: {
      "@": path("../src"),
      "@santa/scene": path("../src/northPole/index.ts"),
    },
  },
  define: {
    "process.env.NEXT_PUBLIC_SHIPMAS_URL": "undefined",
  },
  esbuild: { jsx: "automatic" },
  css: { postcss: path("../") },
  build: {
    outDir: path("../sites-build/client"),
    emptyOutDir: true,
  },
});
