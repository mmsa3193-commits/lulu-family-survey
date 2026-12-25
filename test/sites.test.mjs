// يشغّل الملف المبني كما في الاستضافة، على قاعدة فيها رد من النسخة القديمة. يتطلب: npm run build:sites
import test, { before, after } from "node:test"; import assert from "node:assert/strict"; import { spawn, execFileSync } from "node:child_process"; import { mkdtempSync, writeFileSync, rmSync, existsSync } from "node:fs"; import { randomUUID } from "node:crypto"; import { tmpdir } from "node:os"; import { resolve } from "node:path";
const PORT = 8795, B = `http://localhost:${PORT}`, dir = mkdtempSync(tmpdir() + "/lulu-s-"), skip = !existsSync("dist/server/index.js"); let srv;
const me = { "oai-authenticated-user-id": "u1", "oai-authenticated-user-email": "Owner@example.invalid" }, api = (m, p, b, h = {}) => fetch(B + "/api" + p, { method: m, headers: { origin: B, "content-type": "application/json", ...h }, ...(b ? { body: JSON.stringify(b) } : {}) });
const w = (...a) => execFileSync("npx", ["wrangler", ...a, "-c", dir + "/wrangler.json", "--local", "--persist-to", dir], { stdio: ["ignore", "pipe", "ignore"] });
before(async () => {
  if (skip) return; writeFileSync(dir + "/wrangler.json", JSON.stringify({ name: "s", main: resolve("dist/server/index.js"), compatibility_date: "2026-12-01", no_bundle: true, d1_databases: [{ binding: "DB", database_name: "DB", database_id: "x", migrations_dir: resolve("drizzle") }], vars: { ADMIN_EMAIL: "owner@example.invalid", ADMIN_PIN: "5678", TRUST_SITES_IDENTITY: "yes" } }));
  w("d1", "execute", "DB", "--file", "drizzle/0000_feedback.sql"); w("d1", "execute", "DB", "--command", `INSERT INTO feedback (id, answers, trial) VALUES ('${randomUUID()}', '{"0":0,"1":0,"2":0,"3":0,"4":0,"5":"رد قديم"}', 1)`); w("d1", "execute", "DB", "--file", "drizzle/0001_lulu.sql");
  srv = spawn("npx", ["wrangler", "dev", "-c", dir + "/wrangler.json", "--port", PORT, "--persist-to", dir], { stdio: "ignore", detached: true });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(B + "/api/config")).ok) return; } catch { /* لم يبدأ بعد */ } await new Promise((r) => setTimeout(r, 400)); } throw new Error("server");
});
after(() => { if (srv) process.kill(-srv.pid); rmSync(dir, { recursive: true, force: true }); });
test("الصفحة والفيديو من الملف الواحد", { skip }, async () => {
  const h = await fetch(B + "/"); assert.equal(h.status, 200); assert.match(h.headers.get("content-security-policy"), /default-src 'none'/); assert.match(await h.text(), /لولو/);
  const v = await fetch(B + "/assets/video/exam.mp4", { headers: { range: "bytes=0-1" } }); assert.equal(v.status, 206); assert.match(v.headers.get("content-range"), /^bytes 0-1\/\d+$/); assert.equal((await v.arrayBuffer()).byteLength, 2);
  assert.equal((await fetch(B + "/drizzle/0000_feedback.sql")).status, 404);
});
test("الهوية ثم الرمز، والردود القديمة والجديدة محفوظة", { skip }, async () => {
  const id = randomUUID(); for (let i = 0; i < 2; i++) assert.ok((await api("POST", "/responses", { id, answers: { watched: "no", missed: "time", satisfaction: 4, suggestion: "رد جديد" } })).ok);
  const a = await fetch(B + "/admin", { redirect: "manual" }); assert.equal(a.status, 302); assert.match(a.headers.get("location"), /signin-with-chatgpt\?returnTo=\/admin$/);
  assert.equal((await api("POST", "/admin/login", { password: "5678" })).status, 401); assert.equal((await api("POST", "/admin/login", { password: "5678" }, { ...me, "oai-authenticated-user-email": "x@example.invalid" })).status, 403); assert.equal((await api("POST", "/admin/login", { password: "0000" }, me)).status, 401);
  const l = await api("POST", "/admin/login", { password: "٥٦٧٨" }, me); assert.equal(l.status, 200); const cookie = l.headers.get("set-cookie").split(";")[0];
  assert.equal((await api("GET", "/admin/responses", null, { cookie })).status, 401); const rows = await (await api("GET", "/admin/responses", null, { ...me, cookie })).json(); assert.equal(rows.length, 2); assert.deepEqual(rows.map((r) => r.answers.suggestion).sort(), ["رد جديد", "رد قديم"].sort());
});
