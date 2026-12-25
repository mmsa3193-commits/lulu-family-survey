// يبني dist/server/index.js: ملف واحد لاستضافة ChatGPT Sites. يحتاج الوسائط الخاصة في public/assets.
import { build } from "esbuild"; import { readFileSync, readdirSync, mkdirSync, statSync } from "node:fs"; import { extname } from "node:path";
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webp": "image/webp", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
const files = {}; for (const f of readdirSync("public", { recursive: true })) { const p = "public/" + f; if (!statSync(p).isFile() || f === "_headers" || (f.endsWith(".mp3") && !f.endsWith("/welcome.mp3"))) continue; files["/" + f] = { t: T[extname(f)], b: readFileSync(p).toString("base64") }; }
for (const need of ["/assets/lulu/head.webp", "/assets/video/exam.mp4", "/assets/audio/welcome.mp3"]) if (!files[need]) throw new Error("وسائط ناقصة: " + need);
const headers = Object.fromEntries(readFileSync("public/_headers", "utf8").split("/assets/*")[0].split("\n").filter((l) => l.startsWith("  ")).map((l) => { const i = l.indexOf(":"); return [l.slice(2, i).toLowerCase(), l.slice(i + 1).trim()]; }));
const virtual = { name: "virtual", setup(b) {
  b.onResolve({ filter: /^virtual:/ }, (a) => ({ path: a.path, namespace: "v" })); b.onLoad({ filter: /.*/, namespace: "v" }, (a) => ({ contents: JSON.stringify(a.path === "virtual:files" ? files : headers), loader: "json" }));
  b.onResolve({ filter: /^@anthropic-ai\/sdk$/ }, () => ({ path: "sdk", namespace: "none" })); b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "export default class {}" })); // المحادثة هنا بالردود الجاهزة
} };
mkdirSync("dist/server", { recursive: true }); await build({ entryPoints: ["src/sites.js"], outfile: "dist/server/index.js", bundle: true, format: "esm", platform: "neutral", target: "es2022", charset: "utf8", plugins: [virtual], logLevel: "warning" });
console.log("dist/server/index.js", (statSync("dist/server/index.js").size / 1e6).toFixed(1) + " MB");
