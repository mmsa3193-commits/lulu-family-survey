// كلمة المرور خارج المستودع دائمًا: بصمة PBKDF2 أو سرّ مشفّر في Cloudflare. الجلسة كوكي موقّع HttpOnly.
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (s) => new Uint8Array((s.match(/../g) || []).map((x) => parseInt(x, 16)));
const COOKIE = "lulu_admin", TTL = 2 * 3600;

function same(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function hmac(secret, text) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(text)));
}
export const fingerprint = async (env, text) => (await hmac(env.SESSION_SECRET || "unset", text)).slice(0, 32);
const hashed = (env) => /^pbkdf2:\d+:[0-9a-f]{32}:[0-9a-f]{64}$/.test(env.ADMIN_PASSWORD_HASH || "");
// البديل عن البصمة: سرّ مشفّر باسم ADMIN_PASSWORD يُضاف من لوحة Cloudflare.
// يُقبل رمز من ٤ خانات لأن الخادم يتحقق من حساب المالكة قبله ويقيّد المحاولات. لا يُستخدم رمز قصير دون ذلك.
export const configured = (env) => (hashed(env) || (env.ADMIN_PASSWORD || "").length >= 4) && (env.SESSION_SECRET || "").length >= 32;

// ١٢ و12 سواء: تُوحَّد الأرقام العربية قبل المقارنة
export const plain = (s) => s.normalize("NFKC").replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632);
export async function checkPassword(env, password) {
  if (!hashed(env)) return same(await hmac(env.SESSION_SECRET, plain(password)), await hmac(env.SESSION_SECRET, plain(env.ADMIN_PASSWORD)));
  const [, iterations, salt, hash] = env.ADMIN_PASSWORD_HASH.split(":");
  const k = await crypto.subtle.importKey("raw", enc.encode(plain(password)), "PBKDF2", false, ["deriveBits"]);
  return same(hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unhex(salt), iterations: +iterations }, k, 256)), hash);
}
// مفتاح التوقيع يشمل بصمة كلمة المرور، فتغييرها يُنهي الجلسات المفتوحة كلها.
const sign = (env, body) => hmac(env.SESSION_SECRET + (hashed(env) ? env.ADMIN_PASSWORD_HASH : env.ADMIN_PASSWORD), body);
export async function sessionCookie(env, secure) {
  const body = `${Math.floor(Date.now() / 1000) + TTL}.${crypto.randomUUID()}`;
  return `${COOKIE}=${body}.${await sign(env, body)}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${TTL}${secure ? "; Secure" : ""}`;
}
export const clearCookie = () => `${COOKIE}=; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=0`;
// ————— هوية المالكة: يتحقق منها Cloudflare Access، ونتحقق نحن من توقيعه وبريد الحساب —————
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
let keys = { at: 0 };
/** يعيد "ok" أو "setup" (لم تُضبط) أو "identity" (لا توجد هوية) أو "owner" (حساب آخر). */
export async function owner(env, request, load = fetch) {
  const host = new URL(request.url).hostname;
  if (env.LOCAL_OWNER === "yes" && (host === "localhost" || host === "127.0.0.1")) return "ok"; // للتجربة على الجهاز نفسه فقط
  const team = env.ACCESS_TEAM_DOMAIN, mail = (env.ADMIN_EMAIL || "").toLowerCase();
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team || "") || !env.ACCESS_AUD || !mail) return "setup";
  const jwt = request.headers.get("cf-access-jwt-assertion") || (request.headers.get("cookie") || "").match(/(?:^|; )CF_Authorization=([\w.-]+)/)?.[1];
  try {
    const [h, p, s] = jwt.split("."), head = JSON.parse(new TextDecoder().decode(b64(h))), c = JSON.parse(new TextDecoder().decode(b64(p)));
    if (keys.team !== team || Date.now() - keys.at > 36e5 || !keys.list.some((k) => k.kid === head.kid)) keys = { team, at: Date.now(), list: (await (await load(`https://${team}/cdn-cgi/access/certs`)).json()).keys };
    const jwk = keys.list.find((k) => k.kid === head.kid);
    if (head.alg !== "RS256" || !jwk) return "identity";
    const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const now = Date.now() / 1000;
    if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64(s), enc.encode(`${h}.${p}`))) || c.iss !== `https://${team}` || ![].concat(c.aud).includes(env.ACCESS_AUD) || !(c.exp > now) || (c.nbf || 0) > now + 60) return "identity";
    return (c.email || "").toLowerCase() === mail ? "ok" : "owner";
  } catch { return "identity"; }
}
export async function isAdmin(env, request) {
  const m = (request.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${COOKIE}=(\\d+)\\.([0-9a-f-]+)\\.([0-9a-f]+)`));
  if (!configured(env) || !m || +m[1] < Date.now() / 1000) return false;
  return same(await sign(env, `${m[1]}.${m[2]}`), m[3]);
}
