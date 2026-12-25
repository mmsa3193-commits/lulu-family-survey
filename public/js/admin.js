import { backend } from "./backend.js";
import { ar, pct, hijri, labelOf } from "./content.js";
import { analyze, buildReport, baseText } from "./stats.js";
import { el } from "./app.js";

export async function mount(host, leave) {
  let rows = [], school = {}, trial = true, first = true;
  const load = async () => { [rows, school] = await Promise.all([backend.responses(), backend.settings()]); if (first) { trial = !rows.some((r) => !r.trial); first = false; } draw(); };
  const fail = (e) => { if (e.status === 401) { leave(); document.getElementById("openAdmin").click(); return true; } return false; };
  const bar = (label, val, frac, title, cls = "") => { const i = el("i"); i.style.width = `${frac * 100}%`; return el("div", { className: "hb " + cls, title }, el("span", { textContent: label }), el("span", {}, i), el("b", { textContent: val })); };

  function draw() {
    const set = rows.filter((r) => Boolean(r.trial) === trial), a = analyze(set), rep = buildReport(set, { trial, school });
    const msg = el("p", { role: "status" });
    const save = (name, make) => async (e) => { const b = e.currentTarget; b.disabled = true; msg.textContent = "جارٍ التجهيز…"; try { await backend.save(name, await make()); msg.textContent = "اكتمل تجهيز الملف."; } catch (x) { console.error(x); msg.textContent = "لم يكتمل التصدير. حاولوا مجددًا."; } b.disabled = false; };
    const stamp = hijri(new Date(), { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/[^\d٠-٩/]/g, "").replaceAll("/", "-");
    const tool = (t, cls, fn, off) => el("button", { type: "button", className: "btn " + cls, textContent: t, onclick: fn, disabled: !!off });
    const sw = (v, t) => { const id = "tr" + v, i = el("input", { type: "radio", name: "tr", id, checked: trial === v, onchange: () => { trial = v; draw(); document.getElementById(id).focus(); } }); return el("span", {}, i, el("label", { htmlFor: id, textContent: `${t} (${ar(rows.filter((r) => Boolean(r.trial) === v).length)})` })); };
    const top = el("div", { className: "adm-top" }, el("div", {}, el("h1", { textContent: "لوحة قياس الأثر" }), el("p", { textContent: rep.date + (backend.preview ? "، بيانات توضيحية غير حقيقية" : "") })), el("button", { type: "button", className: "link", textContent: backend.preview ? "العودة إلى الموقع" : "تسجيل الخروج", onclick: async () => { await backend.logout().catch(() => {}); leave(); } }));
    const tools = el("div", { className: "adm-tools" }, el("fieldset", { className: "seg", ariaLabel: "نوع الردود" }, el("div", {}, sw(false, "ردود الأسر"), sw(true, "ردود التجربة"))),
      tool("تنزيل PDF", "plum", save(`تقرير-قياس-الأثر-${stamp}.pdf`, async () => (await import("./report.js")).reportPdf(rep)), !a.total),
      tool("تنزيل Excel", "plum", save(`نتائج-الاستبانة-${stamp}.xlsx`, async () => (await import("./report.js")).resultsXlsx(set, rep)), !a.total),
      tool("تحديث", "line", () => load().catch((e) => fail(e) || (msg.textContent = "تعذّر التحديث."))), msg);
    if (!a.total) return host.replaceChildren(el("div", { className: "wrap" }, top, tools, el("p", { className: "empty", textContent: trial ? "لا توجد ردود تجريبية." : "لم تصل ردود من الأسر بعد. تظهر النتائج والتقرير هنا تلقائيًا عند وصول أول رد." })));

    const kpi = (v, t) => el("div", {}, el("b", { textContent: v }), t);
    const kpis = el("div", { className: "kpis" }, kpi(ar(a.total), "عدد الإجابات"), ...a.change.map((c) => kpi(c.n ? pct(c.betterPct) : "—", `${c.k === "calm" ? "قلّ القلق" : "زادت الرغبة"} (من ${ar(c.n)})`)), kpi(a.sat.n ? pct(a.sat.pct) : "—", `راضون عن الفيديو (من ${ar(a.sat.n)})`));
    const dist = ["calm", "drive", "watched", "action", "subject", "satisfaction", "missed"].map((k) => a.counts[k]).filter((c) => c.n || c.unseen).map((c) => el("section", { className: "dist" }, el("h2", { textContent: c.title }), ...c.items.map((x) => bar(x.label, `${ar(x.n)} (${pct(x.pct)})`, x.pct / 100, `${x.label}: ${ar(x.n)} من ${ar(c.n)}`)), el("p", { className: "fine", textContent: baseText(c) })));
    const report = el("section", { className: "wide" }, el("h2", { textContent: "التقرير التلقائي" }), el("div", { className: "report" }, ...rep.sections.filter((s) => !s.table).flatMap((s) => [el("h3", { textContent: s.h }), ...s.p.map((t) => el("p", { textContent: t })), ...(s.list ? [el("ul", {}, ...s.list.map((t) => el("li", { textContent: t })))] : [])])));
    const body = el("tbody", {}, ...set.slice(-50).reverse().map((r) => {
      const del = el("button", { type: "button", className: "link del", textContent: "حذف" });
      del.onclick = async () => { if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = "تأكيد الحذف النهائي"; setTimeout(() => { delete del.dataset.sure; del.textContent = "حذف"; }, 5000); return; } try { await backend.remove(r.id); rows = rows.filter((x) => x !== r); draw(); } catch (e) { if (!fail(e)) del.textContent = "تعذّر الحذف"; } };
      return el("tr", {}, ...[hijri(new Date(r.created_at), { day: "numeric", month: "long" }), labelOf("watched", r.answers.watched), ...["calm", "drive", "satisfaction"].map((k) => (r.answers[k] ? labelOf(k, r.answers[k]) : "—")), r.answers.suggestion || "—"].map((t) => el("td", { textContent: t })), el("td", {}, del));
    }));
    const table = el("section", { className: "wide" }, el("h2", { textContent: "أحدث الردود" }), el("div", { className: "scroll", tabIndex: 0, role: "region", ariaLabel: "جدول أحدث الردود" }, el("table", {}, el("thead", {}, el("tr", {}, ...["التاريخ", "المشاهدة", "القلق", "الرغبة", "الرضا", "الاقتراح", ""].map((t) => el("th", { textContent: t })))), body)));
    host.replaceChildren(el("div", { className: "wrap" }, top, tools, kpis, el("div", { className: "adm-grid" }, ...dist, report, table)));
  }
  try { await load(); } catch (e) { if (!fail(e)) host.replaceChildren(el("div", { className: "wrap" }, el("p", { textContent: "تعذّر تحميل النتائج." }), el("button", { className: "btn plum", textContent: "العودة", onclick: leave }))); }
}
