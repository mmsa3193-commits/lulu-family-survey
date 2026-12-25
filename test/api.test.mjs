// يشغّل خادمًا محليًا بقاعدة بيانات مؤقتة ويختبر الحفظ والحماية.
import test, { before, after } from "node:test"; import assert from "node:assert/strict"; import { spawn, execFileSync } from "node:child_process"; import { mkdtempSync, writeFileSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { randomUUID, pbkdf2Sync, randomBytes } from "node:crypto";
const PORT = 8791, B = `http://localhost:${PORT}`, dir = mkdtempSync(tmpdir() + "/lulu-"), pass = randomBytes(9).toString("hex"); let srv;
const answers = { watched: "full", action: "done", subject: "math", calm: "less", drive: "unseen", satisfaction: 5, suggestion: "=1+1 'x'); DROP TABLE responses;--" };
const post = (p, b, h = {}) => fetch(B + "/api" + p, { method: "POST", headers: { "content-type": "application/json", origin: B, ...h }, body: JSON.stringify(b) });
before(async () => {
  const salt = randomBytes(16); writeFileSync(dir + "/env", `ADMIN_PASSWORD_HASH=pbkdf2:100000:${salt.toString("hex")}:${pbkdf2Sync(pass, salt, 100000, 32, "sha256").toString("hex")}\nSESSION_SECRET=${randomBytes(32).toString("hex")}\n`);
  execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", dir], { stdio: "ignore" });
  srv = spawn("npx", ["wrangler", "dev", "--port", PORT, "--persist-to", dir, "--env-file", dir + "/env", "--var", "CLAUDE_MODEL:claude-opus-5-6", "--var", "LOCAL_OWNER:yes"], { stdio: "ignore", detached: true });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(B + "/api/config")).ok) return; } catch { /* لم يبدأ بعد */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error("server");
});
after(() => { process.kill(-srv.pid); rmSync(dir, { recursive: true, force: true }); });
test("الحفظ والحماية من البداية للنهاية", async (t) => {
  const id = randomUUID(); let cookie;
  await t.test("يرفض مصدرًا آخر أو دون مصدر", async () => { assert.equal((await post("/responses", { id, answers }, { origin: "https://evil.example" })).status, 403); assert.equal((await fetch(B + "/api/responses", { method: "POST", body: "{}" })).status, 403); });
  await t.test("يرفض الإجابات غير الصالحة", async () => { assert.equal((await post("/responses", { id, answers: {} })).status, 400); assert.equal((await post("/responses", { id: "1", answers })).status, 400); });
  await t.test("يحفظ مرة واحدة عند تكرار الإرسال", async () => { for (let i = 0; i < 2; i++) assert.deepEqual(await (await post("/responses", { id, answers, videoPct: 250 })).json(), { saved: true }); });
  await t.test("اللوحة مغلقة دون دخول أو بكوكي مزوّر", async () => { for (const c of ["", "lulu_admin=9999999999.abc.def"]) assert.equal((await fetch(B + "/api/admin/responses", { headers: { cookie: c } })).status, 401); assert.equal((await fetch(B + "/api/admin/responses/" + id, { method: "DELETE", headers: { origin: B } })).status, 401); });
  await t.test("الدخول بكلمة المرور الصحيحة", async () => { assert.equal((await post("/admin/login", { password: "wrong" })).status, 401); const r = await post("/admin/login", { password: pass }); assert.equal(r.status, 200); const c = r.headers.get("set-cookie"); assert.match(c, /HttpOnly; SameSite=Strict/); cookie = c.split(";")[0]; });
  await t.test("تعديل الكوكي يبطله", async () => assert.equal((await fetch(B + "/api/admin/responses", { headers: { cookie: cookie.replace(/=\d/, "=9") } })).status, 401));
  await t.test("يقرأ الردود ثم يحذف", async () => { const l = await (await fetch(B + "/api/admin/responses", { headers: { cookie } })).json(); assert.equal(l.length, 1); assert.equal(l[0].answers.suggestion, answers.suggestion); assert.equal(l[0].video_pct, 100); assert.equal(l[0].trial, 1); assert.equal(l[0].answers.drive, "unseen"); assert.ok(Math.abs(l[0].created_at - Date.now()) < 6e4); assert.deepEqual(await (await fetch(B + "/api/admin/responses/" + id, { method: "DELETE", headers: { cookie, origin: B } })).json(), { deleted: 1 }); });
  await t.test("المحادثة دون مفتاح ترجع للردود الجاهزة", async () => assert.deepEqual(await (await post("/chat", { messages: [{ role: "user", content: "مرحبا" }] })).json(), { text: null }));
  await t.test("يقفل الدخول بعد المحاولات الكثيرة", async () => { const s = []; for (let i = 0; i < 6; i++) s.push((await post("/admin/login", { password: "x" })).status); assert.deepEqual(s, [401, 401, 401, 401, 401, 429]); assert.equal((await post("/admin/login", { password: pass })).status, 429); });
  await t.test("ملفات الخادم غير منشورة", async () => { for (const p of ["/.dev.vars", "/src/worker.js", "/wrangler.jsonc"]) assert.notEqual((await fetch(B + p)).status, 200, p); });
});
