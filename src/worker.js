import { validateAnswers, pack, unpack } from "../public/js/content.js";
import { checkPassword, sessionCookie, clearCookie, isAdmin, owner, configured, fingerprint } from "./auth.js";
import { reply, cleanMessages } from "./chat.js";

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** يزيد العدّاد ويعيد true ما دام ضمن الحد. */
async function allow(env, request, name, max, seconds) {
  const now = Math.floor(Date.now() / 1000);
  const key = await fingerprint(env, `${name}|${request.headers.get("cf-connecting-ip") || "local"}`);
  const row = await env.DB.prepare(
    `INSERT INTO rate (key, n, expires) VALUES (?1, 1, ?2)
     ON CONFLICT(key) DO UPDATE SET n = CASE WHEN expires < ?3 THEN 1 ELSE n + 1 END, expires = CASE WHEN expires < ?3 THEN ?2 ELSE expires END
     RETURNING n`).bind(key, now + seconds, now).first();
  return row.n <= max;
}
const resetRate = async (env, request, name) =>
  env.DB.prepare("DELETE FROM rate WHERE key = ?1 OR expires < ?2").bind(await fingerprint(env, `${name}|${request.headers.get("cf-connecting-ip") || "local"}`), Math.floor(Date.now() / 1000)).run();

async function body(request) {
  if (!(request.headers.get("content-type") || "").startsWith("application/json")) return null;
  const t = await request.text();
  if (t.length > 12000) return null;
  try { return JSON.parse(t); } catch { return null; }
}

export async function handle(request, env, who = owner) {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  // الطلبات المغيِّرة للبيانات تُقبل من الموقع نفسه فقط
  if (request.method !== "GET" && request.headers.get("origin") !== url.origin) return json({ error: "origin" }, 403);

  if (route === "GET /api/config") return json({ trial: env.TRIAL_MODE !== "0", smartChat: Boolean(env.ANTHROPIC_API_KEY), newVoice: env.NEW_VOICE === "1" });

  if (route === "POST /api/responses") {
    const b = await body(request), answers = validateAnswers(b?.answers);
    if (!answers || !UUID.test(b.id || "")) return json({ error: "invalid" }, 400);
    if (!(await allow(env, request, "submit", 400, 3600))) return json({ error: "busy" }, 429);
    const video = Number.isFinite(b.videoPct) ? Math.max(0, Math.min(100, Math.round(b.videoPct))) : null;
    await env.DB.prepare("INSERT INTO feedback (id, trial, answers, video_pct, used_plan, used_chat) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING")
      .bind(b.id, env.TRIAL_MODE !== "0" ? 1 : 0, JSON.stringify(pack(answers)), video, b.usedPlan ? 1 : 0, b.usedChat ? 1 : 0).run();
    return json({ saved: true });
  }

  if (route === "POST /api/chat") {
    const messages = cleanMessages((await body(request))?.messages);
    if (!messages) return json({ error: "invalid" }, 400);
    if (!env.ANTHROPIC_API_KEY) return json({ text: null });
    if (!(await allow(env, request, "chat", 25, 3600))) return json({ error: "busy" }, 429);
    return json({ text: await reply(env, messages) });
  }

  // الإدارة: هوية المالكة أولًا، ثم كلمة المرور
  if (url.pathname.startsWith("/api/admin/")) {
    const is = await who(env, request);
    if (is !== "ok") return json({ error: is }, { setup: 503, identity: 401, owner: 403 }[is]);
  }
  if (route === "POST /api/admin/login") {
    if (!configured(env)) return json({ error: "setup" }, 503);
    if (!(await allow(env, request, "login", 5, 900))) return json({ error: "locked" }, 429);
    const p = (await body(request))?.password;
    if (typeof p !== "string" || p.length > 200 || !(await checkPassword(env, p))) return json({ error: "wrong" }, 401);
    await resetRate(env, request, "login");
    return json({ ok: true }, 200, { "set-cookie": await sessionCookie(env, url.protocol === "https:") });
  }
  if (route === "POST /api/admin/logout") return json({ ok: true }, 200, { "set-cookie": clearCookie() });

  if (url.pathname.startsWith("/api/admin/")) {
    if (!(await isAdmin(env, request))) return json({ error: "auth" }, 401);
    if (route === "GET /api/admin/responses") {
      const { results } = await env.DB.prepare("SELECT * FROM feedback ORDER BY created").all();
      return json(results.map(({ created, ...r }) => ({ ...r, created_at: Date.parse(created.replace(" ", "T") + "Z"), answers: unpack(JSON.parse(r.answers)) })));
    }
    if (route === "GET /api/admin/settings") return json({ school: env.SCHOOL_NAME || "", teacher: env.TEACHER_NAME || "", principal: env.PRINCIPAL_NAME || "" });
    const m = url.pathname.match(/^\/api\/admin\/responses\/([0-9a-f-]{36})$/);
    if (m && request.method === "DELETE") {
      const r = await env.DB.prepare("DELETE FROM feedback WHERE id = ?").bind(m[1]).run();
      return json({ deleted: r.meta.changes });
    }
  }
  return json({ error: "not_found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/admin") return env.ASSETS.fetch(new Request(new URL("/", url), request));
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    try { return await handle(request, env); }
    catch (e) { console.error(url.pathname, e?.message); return json({ error: "server" }, 500); }
  },
};
