import { build } from "esbuild";
import { cp, rm, copyFile } from "node:fs/promises";
await rm("dist", { recursive: true, force: true });
await cp("public", "dist", { recursive: true });
await copyFile("index.html", "dist/index.html");
await build({
  entryPoints: { main: "app/main.tsx", style: "app/globals.css" },
  outdir: "dist",
  bundle: true,
  minify: true,
  format: "esm",
  jsx: "automatic",
  external: ["/*.woff2", "/*.webp"],
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "info",
});
