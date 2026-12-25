// تحليل الردود وبناء التقرير التلقائي. دوال صِرفة تُختبر دون متصفح.
import { QUESTIONS, CHANGE, ar, pct, families, hijri } from "./content.js";
const share = (n, d) => (d ? (n / d) * 100 : 0);
export const MIN_SAMPLE = 10;

/** لكل سؤال: n عدد من أجابوا وتمكنوا من الملاحظة، وعليه تُحسب النسب. unseen منفصل عن النسب. */
export function analyze(rows) {
  const count = (k) => {
    const v = rows.map((r) => r.answers[k]).filter((x) => x !== undefined && x !== null), seen = v.filter((x) => x !== "unseen");
    return { k, title: QUESTIONS[k].title, n: seen.length, unseen: v.length - seen.length, items: QUESTIONS[k].options.filter((x) => x.v !== "unseen").map((x) => ({ v: x.v, label: x.t, n: seen.filter((y) => y === x.v).length, pct: share(seen.filter((y) => y === x.v).length, seen.length) })) };
  };
  const counts = Object.fromEntries(["watched", "missed", "action", "subject", "calm", "drive", "satisfaction"].map((k) => [k, count(k)]));
  const at = (k, v) => counts[k].items.find((x) => x.v === v).n;
  const watched = at("watched", "full") + at("watched", "part"), happy = at("satisfaction", 5) + at("satisfaction", 4);
  return {
    total: rows.length, watched, watchedPct: share(watched, rows.length), counts,
    change: CHANGE.map((k) => ({ ...counts[k], label: QUESTIONS[k].short, better: at(k, QUESTIONS[k].good), betterPct: share(at(k, QUESTIONS[k].good), counts[k].n) })),
    sat: { n: counts.satisfaction.n, happy, pct: share(happy, counts.satisfaction.n) },
    comments: rows.filter((r) => r.answers.suggestion).map((r) => ({ text: r.answers.suggestion, at: r.created_at })),
    from: rows.length ? Math.min(...rows.map((r) => r.created_at)) : null, to: rows.length ? Math.max(...rows.map((r) => r.created_at)) : null,
  };
}
export const baseText = (c) => `النسب من ${families(c.n, true)}${CHANGE.includes(c.k) ? " تمكنت من الملاحظة" : ""}.${c.unseen ? ` لم تتمكن ${families(c.unseen)} من الملاحظة، ولا تدخل في النسب.` : ""}`;

/** تقرير جاهز للعرض والطباعة: أقسام من فقرات وقوائم وجداول نتائج. */
export function buildReport(rows, { now = new Date(), trial = false, school = {} } = {}) {
  const a = analyze(rows), S = [], rep = { title: "تقرير قياس أثر الشراكة الأسرية", subtitle: "الاستعداد للاختبارات في لغتي والرياضيات", date: hijri(now), school, trial, stats: a, sections: S };
  if (!a.total) { S.push({ h: "حالة البيانات", p: ["لا توجد ردود حتى الآن. يتكوّن التقرير تلقائيًا عند وصول أول رد."] }); return rep; }
  const day = (t) => hijri(new Date(t), { day: "numeric", month: "long", year: "numeric" }), [calm, drive] = a.change, small = Math.max(calm.n, drive.n) < MIN_SAMPLE;
  const from = day(a.from), to = day(a.to), lead = [`أجابت ${families(a.total)} ${from === to ? `في ${from}` : `بين ${from} و${to}`}. وذكرت ${families(a.watched)} (${pct(a.watchedPct)}) أنها شاهدت الفيديو مع البنت، كاملًا أو جزءًا منه.`];
  if (calm.n) lead.push(`قلّ القلق من الاختبارات لدى ${pct(calm.betterPct)} ممن تمكنوا من الملاحظة (${ar(calm.better)} من ${ar(calm.n)}).`);
  if (drive.n) lead.push(`زادت الرغبة في المراجعة لدى ${pct(drive.betterPct)} ممن تمكنوا من الملاحظة (${ar(drive.better)} من ${ar(drive.n)}).`);
  if (a.sat.n) lead.push(`بلغ الرضا عن الفيديو ${pct(a.sat.pct)} (راضٍ أو راضٍ جدًا، ${ar(a.sat.happy)} من ${ar(a.sat.n)}).`);
  S.push({ h: "الخلاصة", p: lead });
  for (const k of ["watched", "calm", "drive", "action", "subject", "satisfaction", "missed"]) { const c = a.counts[k]; if (c.n || c.unseen) S.push({ h: c.title, table: c, p: [baseText(c)] }); }
  if (a.comments.length) S.push({ h: "من اقتراحات الأسر", p: [], list: [...new Set(a.comments.map((c) => c.text))].slice(-6) });

  const rec = [], top = [...a.counts.missed.items].sort((x, y) => y.n - x.n)[0], act = a.counts.action;
  if (top?.n) rec.push({ link: "إرسال رابط بديل يعمل على الجوال مع الرسالة نفسها.", time: "إرسال الفيديو في وقت مناسب للأسر، مع التذكير بأن مدته أقل من دقيقتين.", notsent: "التحقق من وصول الرسالة إلى أولياء الأمور في منصة مدرستي.", other: "سؤال الأسر التي لم تشاهد الفيديو عن السبب بالتفصيل." }[top.v]);
  if (calm.n && calm.betterPct < 60) rec.push("إضافة تمرين تهدئة قصير في بداية المراجعة القادمة، لأن القلق لم يقلّ لدى نسبة كافية.");
  if (drive.n && drive.betterPct < 60) rec.push("إضافة نشاط لعب أو تحدٍّ قصير يرفع الرغبة في المراجعة.");
  if (act.n && share(act.items[1].n + act.items[2].n, act.n) > 30) rec.push("إرسال خطة مذاكرة جاهزة للأسر التي لم تبدأ المراجعة بعد.");
  if (small) rec.push(`زيادة عدد الإجابات عن سؤالي القلق والرغبة إلى ${ar(MIN_SAMPLE)} على الأقل قبل تعميم النتائج.`);
  if (!rec.length) rec.push("الاستمرار على الطريقة نفسها، مع متابعة النتائج في المراجعة القادمة.");
  S.push({ h: "توصيات للمراجعة القادمة", p: [], list: rec });
  S.push({ h: "حدود القياس", p: ["عدد الإجابات لا يساوي عدد من وصلهم الفيديو ولا عدد مشاهداته. والنتائج ملاحظات الأسر بعد المشاهدة دون مجموعة مقارنة، فتدل على تغيّر ملحوظ ولا تثبت أن الفيديو سببه الوحيد." + (small ? " العدد قليل، فتُقرأ النتائج على أنها مؤشرات أولية." : "")] });
  return rep;
}
