// مدخل استضافة ChatGPT Sites: ملف واحد يحمل الصفحة والوسائط، وهوية المالكة من رؤوس الاستضافة.
// TRUST_SITES_IDENTITY=yes لا يُضبط إلا داخل استضافة تتحقق من الهوية وتمنع انتحال هذه الرؤوس.
import { handle } from "./worker.js"; import files from "virtual:files"; import headers from "virtual:headers";
const bytes = new Map();
const asset = (path) => { if (!bytes.has(path)) bytes.set(path, Uint8Array.from(atob(files[path].b), (c) => c.charCodeAt(0))); return bytes.get(path); };
export function serve(request, path = new URL(request.url).pathname) {
  if (path === "/" || path === "/admin") path = "/index.html";
  if (!Object.hasOwn(files, path)) return new Response("not found", { status: 404 });
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
  const all = asset(path), h = new Headers({ ...headers, "content-type": files[path].t, "accept-ranges": "bytes", "cache-control": path.startsWith("/assets/") ? "public, max-age=86400" : "no-cache" });
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || ""); let a = 0, b = all.length - 1;
  if (m && (m[1] || m[2])) { // Safari لا يشغّل الفيديو دون طلبات الأجزاء
    if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, all.length - m[2]);
    if (a > b) return new Response(null, { status: 416, headers: { "content-range": `bytes */${all.length}` } });
    h.set("content-range", `bytes ${a}-${b}/${all.length}`);
  }
  h.set("content-length", b - a + 1);
  return new Response(request.method === "HEAD" ? null : all.subarray(a, b + 1), { status: h.has("content-range") ? 206 : 200, headers: h });
}
export function sitesOwner(env, request) {
  if (env.TRUST_SITES_IDENTITY !== "yes" || !env.ADMIN_EMAIL) return "setup";
  if (!request.headers.get("oai-authenticated-user-id")) return "identity";
  return (request.headers.get("oai-authenticated-user-email") || "").toLowerCase() === env.ADMIN_EMAIL.toLowerCase() ? "ok" : "owner";
}
let secret;
async function sessionSecret(env) {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  if (!secret) { await env.DB.prepare("INSERT INTO setting (key, value) VALUES ('session', ?1) ON CONFLICT(key) DO NOTHING").bind(crypto.randomUUID() + crypto.randomUUID()).run(); secret = (await env.DB.prepare("SELECT value FROM setting WHERE key = 'session'").first()).value; }
  return secret;
}
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/admin" && sitesOwner(env, request) === "identity") return Response.redirect(new URL("/signin-with-chatgpt?returnTo=/admin", request.url), 302);
    if (!path.startsWith("/api/")) return serve(request);
    try { return await handle(request, { ...env, ADMIN_PASSWORD: env.ADMIN_PASSWORD || env.ADMIN_PIN, SESSION_SECRET: await sessionSecret(env) }, sitesOwner); }
    catch (e) { console.error(path, e?.message); return Response.json({ error: "server" }, { status: 500, headers: { "cache-control": "no-store" } }); }
  },
};
