// تصدير PDF و Excel. تُرسم صفحات PDF على Canvas ليظهر تشكيل الحروف العربية واتجاهها كما في المتصفح تمامًا.
import { NAME, ar, pct, hijri, labelOf, minutesText } from "./content.js";
import { workbook } from "./xlsx.js";
import { BOX } from "./rig.js";

const W = 1240, H = 1754, M = 96, INK = "#173f3c", PLUM = "#17625a", GOLD = "#c07f12";
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

class Doc {
  static async open(title, sub, date) {
    await Promise.all(['800 60px Baloo', '700 40px Baloo', '400 30px Plex', '600 30px Plex'].map((f) => document.fonts.load(f, "اختبار ١٢")));
    const d = new Doc(); d.pages = []; d.lulu = {}; for (const n of ["arm", "body", "star", "head", "eyeL", "eyeR", "mouth"]) d.lulu[n] = await img(`assets/lulu/${n}.webp`);
    d.add(); const c = d.c;
    c.fillStyle = "#0b3f3d"; c.fillRect(0, 0, W, 330); c.fillStyle = "#ffc53d"; c.fillRect(0, 330, W, 10);
    d.drawLulu(70, 22, 285);
    d.y = 78; d.text(title, { size: 58, weight: 800, font: "Baloo", color: "#ffc53d", width: W - 2 * M - 270 }); d.text(sub, { size: 31, color: "#fff", width: W - 2 * M - 270 }); d.text(date, { size: 28, color: "#cfe7dc", width: W - 2 * M - 270 });
    d.y = 392; return d;
  }
  drawLulu(x, y, h) { const s = h / 1374; for (const n of Object.keys(this.lulu)) { const [a, b] = BOX[n]; const i = this.lulu[n]; this.c.drawImage(i, x + a * s, y + b * s, i.width * s, i.height * s); } }
  add() { const v = document.createElement("canvas"); v.width = W; v.height = H; this.c = v.getContext("2d"); this.c.direction = "rtl"; this.c.textAlign = "right"; this.c.textBaseline = "alphabetic"; this.c.fillStyle = "#fffdf7"; this.c.fillRect(0, 0, W, H); this.pages.push(v); this.y = M; }
  need(h) { if (this.y + h > H - 130) this.add(); }
  lines(t, width) { const out = []; let l = ""; for (const w of String(t).split(/\s+/)) { const n = l ? l + " " + w : w; if (l && this.c.measureText(n).width > width) { out.push(l); l = w; } else l = n; } out.push(l); return out; }
  text(t, { size = 28, weight = 400, font = "Plex", color = INK, x = W - M, width = W - 2 * M, gap = 10, lh = 1.65 } = {}) {
    this.c.font = `${weight} ${size}px ${font}`; const L = this.lines(t, width);
    for (const l of L) { this.need(size * lh); this.c.font = `${weight} ${size}px ${font}`; this.c.fillStyle = color; this.c.fillText(l, x, this.y + size * 1.15); this.y += size * lh; }
    this.y += gap;
  }
  h(t, keep = 150) { this.need(70 + keep); this.y += 18; this.text(t, { size: 38, weight: 700, font: "Baloo", color: PLUM, lh: 1.5, gap: 6 }); }
  bullet(t) { this.need(50); this.c.fillStyle = GOLD; this.c.beginPath(); this.c.arc(W - M - 8, this.y + 25, 6, 0, 7); this.c.fill(); this.text(t, { x: W - M - 30, width: W - 2 * M - 30, gap: 6 }); }
  /** جدول نتائج: الخيار، شريط يبدأ من اليمين، العدد، النسبة */
  table({ items, n, unseen }) {
    const c = this.c, right = W - M, X = { bar: right - 400, n: M + 210, p: M + 80 }, bw = X.bar - X.n - 70;
    const row = (cells, y, bold) => { c.fillStyle = bold ? "#fff" : INK; c.font = `${bold ? 600 : 400} 25px Plex`; c.fillText(cells[0], right - 18, y); c.fillText(cells[1], X.n, y); c.fillText(cells[2], X.p, y); };
    this.need(52 * (items.length + 1 + (unseen ? 1 : 0))); c.fillStyle = PLUM; c.beginPath(); c.roundRect(M, this.y, right - M, 48, [10, 10, 0, 0]); c.fill(); row(["الإجابة", "العدد", "النسبة"], this.y + 33, true); this.y += 48;
    for (const x of items) {
      row([x.label, ar(x.n), pct(x.pct)], this.y + 34);
      c.fillStyle = "#f0e6cd"; c.beginPath(); c.roundRect(X.bar - bw, this.y + 14, bw, 22, 4); c.fill();
      if (x.n) { const w = Math.max(8, (bw * x.pct) / 100); c.fillStyle = "#0b8572"; c.beginPath(); c.roundRect(X.bar - w, this.y + 14, w, 22, [4, 0, 0, 4]); c.fill(); }
      this.y += 50; c.fillStyle = "#dccfae"; c.fillRect(M, this.y - 1, right - M, 1);
    }
    if (unseen) { row(["لم أتمكن من الملاحظة", ar(unseen), "—"], this.y + 34); this.y += 50; }
    this.y += 8;
  }
  async blob(title) {
    this.pages.forEach((v, i) => { const c = v.getContext("2d"); c.fillStyle = "#dccfae"; c.fillRect(M, H - 104, W - 2 * M, 2); c.fillStyle = "#46635f"; c.font = "400 21px Plex"; c.textAlign = "right"; c.fillText(this.footer || NAME, W - M, H - 66); c.textAlign = "left"; c.fillText(`صفحة ${ar(i + 1)} من ${ar(this.pages.length)}`, M, H - 66); });
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0; const put = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, head, stream) => { offs[n] = len; put(`${n} 0 obj\n${head}\n`); if (stream) { put("stream\n"); put(stream); put("\nendstream\n"); } put("endobj\n"); };
    put("%PDF-1.4\n"); const N = this.pages.length, id = (i, k) => 4 + i * 3 + k;
    const hex = "FEFF" + [...title].map((c) => c.charCodeAt(0).toString(16).padStart(4, "0")).join("");
    obj(1, "<< /Type /Catalog /Pages 2 0 R /Lang (ar-SA) /ViewerPreferences << /Direction /R2L /DisplayDocTitle true >> >>"); obj(2, `<< /Type /Pages /Count ${N} /Kids [${this.pages.map((_, i) => id(i, 0) + " 0 R").join(" ")}] >>`); obj(3, `<< /Title <${hex}> >>`);
    for (const [i, v] of this.pages.entries()) {
      const j = new Uint8Array(await (await new Promise((ok) => v.toBlob(ok, "image/jpeg", 0.9))).arrayBuffer()), s = "q 595.28 0 0 841.89 0 0 cm /I Do Q";
      obj(id(i, 0), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents ${id(i, 1)} 0 R /Resources << /XObject << /I ${id(i, 2)} 0 R >> >> >>`);
      obj(id(i, 1), `<< /Length ${s.length} >>`, s); obj(id(i, 2), `<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.length} >>`, j);
    }
    const x = len, total = 4 + N * 3; put(`xref\n0 ${total}\n0000000000 65535 f \n${Array.from({ length: total - 1 }, (_, i) => String(offs[i + 1]).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${total} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x}\n%%EOF`);
    return new Blob(parts, { type: "application/pdf" });
  }
}

export async function reportPdf(rep) {
  const d = await Doc.open(rep.title, rep.subtitle, rep.date);
  if (rep.trial) d.text("تقرير تجريبي: مبني على ردود التجربة، ولا يمثل نتائج الأسر.", { weight: 600, color: "#a3223d" });
  d.footer = rep.school.school;
  for (const s of rep.sections) {
    d.h(s.h, s.table ? 60 + 52 * (s.table.items.length + 2) : 150);
    if (s.table) d.table(s.table);
    for (const t of s.p) d.text(t, s.table ? { size: 23, color: "#46635f" } : {});
    for (const t of s.list || []) d.bullet(t);
  }
  d.need(150); d.y += 34; const y = d.y; d.text(rep.school.teacher || "المعلمة: ……………………", { size: 25, weight: 600, width: 500 }); d.y = y; d.text(rep.school.principal || "مديرة المدرسة: ……………………", { size: 25, weight: 600, x: W / 2 - 20, width: 500 });
  return d.blob(rep.title);
}

export async function planPdf(p) {
  const d = await Doc.open(p.title, "خطة مذاكرة منزلية", hijri()); d.text(p.note, { weight: 600 });
  for (const x of p.days) { d.h(`${x.date}: ${x.skill}`, 260); for (const s of x.steps) d.bullet(`${minutesText(s.min)}: ${s.text}`); }
  return d.blob(p.title);
}

export function resultsXlsx(rows, rep) {
  const a = rep.stats, at = (t) => hijri(new Date(t), { day: "numeric", month: "long", year: "numeric" }), time = (t) => new Intl.DateTimeFormat("ar-SA", { timeZone: "Asia/Riyadh", hour: "numeric", minute: "2-digit" }).format(new Date(t));
  const lab = (r, k) => (r.answers[k] === undefined ? "" : labelOf(k, r.answers[k])), P = (x) => ({ v: x / 100, s: 3 });
  const summary = [[{ v: rep.title, s: 2 }], [rep.date + (rep.trial ? " (ردود تجريبية)" : "")], ...(rep.school.school ? [[rep.school.school]] : []), [], ["عدد الإجابات", a.total], ["شاهدوا الفيديو مع البنت", P(a.watchedPct)], ...a.change.filter((c) => c.n).map((c) => [`${c.k === "calm" ? "قلّ القلق" : "زادت الرغبة"} (ممن تمكنوا من الملاحظة)`, P(c.betterPct)]), ["راضون عن الفيديو", P(a.sat.pct)], [], ...rep.sections.filter((s) => !s.table).flatMap((s) => [[{ v: s.h, s: 1 }], ...s.p.map((t) => [t]), ...(s.list || []).map((t) => ["• " + t])])];
  const tables = Object.values(a.counts).flatMap((c) => [...c.items.map((x) => [c.title, x.label, x.n, c.n, c.n ? P(x.pct) : ""]), ...(c.unseen ? [[c.title, "لم أتمكن من الملاحظة", c.unseen, "", ""]] : [])]);
  return workbook([
    { name: "الملخص", widths: [90, 16], rows: summary },
    { name: "المؤشرات", widths: [60, 30, 12, 24, 12], header: 1, rows: [["السؤال", "الإجابة", "العدد", "عدد المجيبين المؤهلين", "النسبة"], ...tables] },
    { name: "الردود", widths: [22, 14, 22, 24, 28, 24, 24, 24, 16, 50, 16, 14, 14], header: 1, rows: [["التاريخ الهجري", "الوقت", "مشاهدة الفيديو", "سبب عدم المشاهدة", "بعد المشاهدة", "المادة", "القلق من الاختبارات", "الرغبة في المراجعة", "الرضا", "الاقتراح", "ما شوهد من الفيديو", "استخدم الخطة", "استخدم المحادثة"],
      ...rows.map((r) => [at(r.created_at), time(r.created_at), ...["watched", "missed", "action", "subject", "calm", "drive", "satisfaction"].map((k) => lab(r, k)), r.answers.suggestion || "", r.video_pct === null || r.video_pct === undefined ? "" : P(r.video_pct), r.used_plan ? "نعم" : "لا", r.used_chat ? "نعم" : "لا"])] },
  ]);
}
