import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { validateAnswers, pack, unpack, flow, hijri, makePlan, localReply, SUBJECTS, STAGES, LEVELS, skillsFor } from "../public/js/content.js";
import { analyze, buildReport } from "../public/js/stats.js"; import { cleanMessages } from "../src/chat.js";
const ok = { watched: "full", action: "done", subject: "math", calm: "less", drive: "same", satisfaction: 5, suggestion: "" };
const row = (answers, i = 0) => ({ id: String(i), created_at: Date.UTC(2026, 11, 24) + i, trial: 0, answers: { ...ok, ...answers }, video_pct: 80, used_plan: 1, used_chat: 0 });
export { ok };
test("التحقق من الإجابات يرفض القيم الدخيلة", () => {
  assert.ok(validateAnswers(ok)); for (const bad of [null, [], {}, { ...ok, watched: "x" }, { ...ok, calm: "up" }, { ...ok, calm: [1, 2] }, { ...ok, satisfaction: 9 }]) assert.equal(validateAnswers(bad), null, JSON.stringify(bad));
  assert.equal(validateAnswers({ ...ok, suggestion: "ا".repeat(400) }).suggestion.length, 300);
  assert.ok(!("evil" in validateAnswers({ ...ok, evil: 1 })));
});
test("مسار من لم يشاهد لا يسأل عن المقارنة", () => { const f = flow({ watched: "no" }); assert.ok(f.includes("missed") && !f.includes("calm")); });
test("التاريخ الهجري بتقويم أم القرى", () => assert.match(hijri(new Date("2026-12-24T09:00:00Z")), /١٥ رجب ١٤٤٨/));
test("كل خطة ممكنة تساوي الوقت المختار وتخص المادة", () => { let n = 0;
  for (const subject in SUBJECTS) for (const stage in STAGES) for (const level in LEVELS) for (const { id: skill } of skillsFor(subject, stage)) for (const minutes of [10, 15, 30]) for (const days of [1, 3, 5, 7]) { const p = makePlan({ subject, stage, level, skill, minutes, days }, new Date()); assert.equal(p.days.length, days); for (const d of p.days) assert.equal(d.steps.reduce((s, x) => s + x.min, 0), minutes); n++; }
  assert.ok(n > 300); assert.deepEqual(Object.keys(SUBJECTS), ["arabic", "math"]); });
test("النسب من المؤهلين فقط، و«لم أتمكن» منفصلة", () => { const a = analyze([row({}), row({ calm: "unseen" }, 1), row({ calm: "more", drive: "up" }, 2)]); const [c, d] = a.change; assert.equal(c.n, 2); assert.equal(c.unseen, 1); assert.equal(c.better, 1); assert.equal(c.betterPct, 50); assert.equal(d.n, 3); assert.equal(d.better, 1); });
test("صيغة الحفظ مطابقة للمشروع الأصلي", () => { assert.deepEqual(pack({ watched: "no", missed: "time", suggestion: "" }), { 0: 2, 5: "", 6: 1 }); assert.deepEqual(pack(ok), { 0: 0, 1: 0, 2: 0, 3: 1, 4: 0, 5: "", 7: 1 }); assert.deepEqual(unpack(pack(ok)), ok); assert.equal(unpack({ 0: 1, 1: 0, 2: 1, 3: 1, 4: 0 }).calm, "same"); });
test("الخطة الغامضة تسأل عن المادة", () => { assert.ok(localReply("أبغى خطة مذاكرة").ask); assert.equal(localReply("خطة رياضيات ربع ساعة ثاني").plan.minutes, 15); assert.equal(localReply("بنتي أول ابتدائي وتغلط بالإملاء").plan.stage, "g1"); });
test("لا بيانات للمدرسة في الكود العام", () => { for (const f of ["public/index.html", "public/js/content.js", "public/js/report.js", "README.md", "wrangler.jsonc"]) assert.doesNotMatch(readFileSync(f, "utf8"), /الأستاذة/, f); });
test("التقرير يحذّر من العينة الصغيرة ويعمل دون بيانات", () => { const t = JSON.stringify(buildReport([row({})], {})); assert.match(t, /هـ/); assert.doesNotMatch(t, /NaN|undefined/); assert.doesNotMatch(JSON.stringify(buildReport([], {})), /NaN|undefined/); });
test("المحادثة: الردود الجاهزة وحذف الأرقام الشخصية", () => { assert.ok(localReply("بنتي قلقة من الاختبار")?.text); const m = cleanMessages([{ role: "user", content: "رقمي 0555555555 وبريدي a@b.co" }]); assert.doesNotMatch(m[0].content, /0555|a@b/); assert.equal(cleanMessages([{ role: "assistant", content: "x" }]), null); assert.equal(cleanMessages([{ role: "system", content: "x" }])[0].role, "user"); });
test("مسارات الفم بطول الصوت", () => { const v = JSON.parse(readFileSync("public/assets/audio/voice.json")); for (const k in v) { assert.match(v[k].m, /^([0-9][0-4])+$/); assert.ok(v[k].w.length && v[k].m.length / 60 >= v[k].w.at(-1)[1], k); } });
