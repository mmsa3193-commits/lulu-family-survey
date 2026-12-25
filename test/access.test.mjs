// خادم فعلي بإعدادات الإنتاج (دون تجاوز محلي): كل مسارات الإدارة مغلقة، والردود تبقى بعد إعادة التشغيل.
import test, { after } from "node:test"; import assert from "node:assert/strict"; import { spawn, execFileSync } from "node:child_process"; import { mkdtempSync, writeFileSync, rmSync } from "node:fs"; import { tmpdir } from "node:os"; import { randomUUID, randomBytes, generateKeyPairSync, createSign } from "node:crypto";
const PORT = 8793, B = `http://localhost:${PORT}`, dir = mkdtempSync(tmpdir() + "/lulu-a-"), pass = randomBytes(9).toString("hex"); let srv;
const sql = (q) => JSON.parse(execFileSync("npx", ["wrangler", "d1", "execute", "DB", "--local", "--persist-to", dir, "--json", "--command", q], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))[0].results;
const stop = async () => { if (!srv) return; const done = new Promise((r) => srv.once("exit", r)); process.kill(-srv.pid); await done; srv = null; };
const start = async (extra) => {
  writeFileSync(dir + "/env", `ADMIN_PASSWORD=${pass}\nSESSION_SECRET=${"k".repeat(40)}\n${extra}`);
  srv = spawn("npx", ["wrangler", "dev", "--port", PORT, "--persist-to", dir, "--env-file", dir + "/env"], { stdio: "ignore", detached: true });
  for (let i = 0; i < 80; i++) { try { if ((await fetch(B + "/api/config")).ok) return; } catch { /* لم يبدأ بعد */ } await new Promise((r) => setTimeout(r, 400)); } throw new Error("server");
};
const every = async (headers, status) => { for (const [m, p] of [["POST", "login"], ["GET", "responses"], ["GET", "settings"], ["POST", "logout"], ["DELETE", "responses/" + randomUUID()]]) { const r = await fetch(`${B}/api/admin/${p}`, { method: m, headers: { origin: B, "content-type": "application/json", ...headers }, ...(m === "POST" ? { body: JSON.stringify({ password: pass }) } : {}) }); assert.equal(r.status, status, `${m} ${p}`); assert.doesNotMatch(await r.text(), /answers|suggestion/); assert.equal(r.headers.get("set-cookie"), null); } };
const forged = () => { const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 }), u = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), m = `${u({ alg: "RS256", kid: "x" })}.${u({ iss: "https://demo.cloudflareaccess.com", aud: ["a"], exp: 4e9, email: "owner@example.invalid" })}`; return `${m}.${createSign("RSA-SHA256").update(m).sign(privateKey, "base64url")}`; };
after(async () => { await stop(); rmSync(dir, { recursive: true, force: true }); });
test("اللوحة مغلقة قبل ضبط هوية المالكة، والرد محفوظ في القاعدة", async () => {
  execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", dir], { stdio: "ignore" }); await start("");
  await every({}, 503);
  const id = randomUUID(), r = await fetch(B + "/api/responses", { method: "POST", headers: { origin: B, "content-type": "application/json" }, body: JSON.stringify({ id, answers: { watched: "no", missed: "time", satisfaction: 4, suggestion: "رد يبقى" } }) }); assert.ok(r.ok, await r.text());
  await stop(); await start("ADMIN_EMAIL=owner@example.invalid\nACCESS_TEAM_DOMAIN=demo.cloudflareaccess.com\nACCESS_AUD=a\n");
  await every({}, 401); await every({ "cf-access-jwt-assertion": forged() }, 401); await every({ "cf-access-authenticated-user-email": "owner@example.invalid" }, 401);
  await stop(); const rows = sql("SELECT id, answers, trial FROM feedback"); assert.equal(rows.length, 1); assert.equal(rows[0].id, id); assert.equal(rows[0].trial, 1); assert.equal(JSON.parse(rows[0].answers)[5], "رد يبقى");
});
