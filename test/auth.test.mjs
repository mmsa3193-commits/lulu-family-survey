import test from "node:test"; import assert from "node:assert/strict";
import { configured, checkPassword, sessionCookie, isAdmin, owner } from "../src/auth.js";
test("كلمة المرور من سرّ Cloudflare", async () => {
  const env = { SESSION_SECRET: "s".repeat(40), ADMIN_PASSWORD: "كلمة-مرور-طويلة" };
  assert.ok(configured(env)); assert.ok(!configured({ ...env, ADMIN_PASSWORD: "567" })); const pin = { ...env, ADMIN_PASSWORD: "5678" }; assert.ok(configured(pin)); assert.ok(await checkPassword(pin, "٥٦٧٨")); assert.ok(await checkPassword(pin, "5678")); assert.ok(!(await checkPassword(pin, "8765"))); assert.ok(!configured({ SESSION_SECRET: env.SESSION_SECRET }));
  assert.ok(await checkPassword(env, env.ADMIN_PASSWORD)); assert.ok(!(await checkPassword(env, "غيرها"))); assert.ok(!(await checkPassword(env, "")));
  const req = async (e) => new Request("https://x/", { headers: { cookie: (await sessionCookie(e, true)).split(";")[0] } });
  assert.ok(await isAdmin(env, await req(env))); assert.ok(!(await isAdmin({ ...env, ADMIN_PASSWORD: "كلمة-مرور-أخرى" }, await req(env))));
});
test("هوية المالكة عبر Cloudflare Access", async () => {
  const pair = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" }, load = async () => Response.json({ keys: [jwk] });
  const env = { ACCESS_TEAM_DOMAIN: "demo.cloudflareaccess.com", ACCESS_AUD: "aud1", ADMIN_EMAIL: "Owner@example.invalid" }, now = Math.floor(Date.now() / 1000);
  const good = { iss: "https://demo.cloudflareaccess.com", aud: ["aud1"], exp: now + 600, email: "owner@example.invalid" }, u = (b) => Buffer.from(b).toString("base64url");
  const ask = async (claims, { alg = "RS256", e = env, host = "lulu.example", spoil } = {}) => { const m = `${u(JSON.stringify({ alg, kid: "k1" }))}.${u(JSON.stringify(claims))}`; let s = u(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, Buffer.from(m)))); if (spoil) s = "A" + s.slice(1, -4) + "AAAA"; return owner(e, new Request(`https://${host}/api/admin/login`, { headers: claims ? { "cf-access-jwt-assertion": `${m}.${s}` } : {} }), load); };
  assert.equal(await ask(good), "ok"); assert.equal(await ask({ ...good, email: "other@example.invalid" }), "owner");
  for (const [c, o] of [[{ ...good, aud: ["x"] }], [{ ...good, exp: now - 5 }], [{ ...good, iss: "https://evil.cloudflareaccess.com" }], [good, { alg: "none" }], [good, { spoil: true }], [null]]) assert.equal(await ask(c, o), "identity");
  assert.equal(await ask(good, { e: {} }), "setup"); assert.equal(await ask(null, { e: { ...env, LOCAL_OWNER: "yes" } }), "identity"); assert.equal(await ask(null, { e: { LOCAL_OWNER: "yes" }, host: "localhost" }), "ok");
});
