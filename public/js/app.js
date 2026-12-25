import { NAME, QUESTIONS, flow, validateAnswers, ar, CHIPS, NO_ANSWER, localReply, planReply, SUBJECTS, STAGES, LEVELS, skillsFor, makePlan, minutesText } from "./content.js";
import { Lulu, voice } from "./lulu.js";
import { backend } from "./backend.js";
import { drawScene } from "./scene.js";

const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== "style" ? (e[k] = v) : e.setAttribute(k, v); e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
const store = { get(k) { try { return JSON.parse(localStorage.getItem("lulu:" + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem("lulu:" + k, JSON.stringify(v)); } catch { /* التخزين غير متاح */ } } };
const used = { plan: false, chat: false };
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

// ————— المشهد ولولو —————
drawScene($("scene"));
new Lulu($("heroLulu")); new Lulu($("fabLulu"));
$("school").textContent = NAME;
document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
// على الشاشات الضيقة يختفي زر لولو العائم حين يمر فوق أزرار الاستبانة أو نموذج الخطة
const under = new Set(); const clear = new IntersectionObserver((es) => { for (const e of es) under[e.isIntersecting ? "add" : "delete"](e.target); $("openChat").classList.toggle("aside", under.size > 0); }, { rootMargin: "-85% 0px 0px" });
clear.observe($("quiz")); clear.observe($("planForm"));
new IntersectionObserver(([e]) => $("openChat").classList.toggle("show", !e.isIntersecting), { rootMargin: "-45% 0px 0px" }).observe($("home"));
backend.config().then((c) => {
  $("trial").hidden = !c.trial; if (c.newVoice) voice.fresh = true;
  $("chatNote").textContent = (c.smartChat ? "ردود لولو من نموذج ذكاء اصطناعي وقد تخطئ." : "ردود لولو جاهزة ومحددة مسبقًا.") + " نرجو ألا تكتبوا أسماء أو بيانات شخصية.";
}).catch(() => {});

const isHello = () => /^welcome/.test(voice.clip || "");
const hear = $("hearLulu"), cap = $("caption");
hear.onclick = $("chatHear").onclick = async () => { if (isHello() && !voice.audio.paused) return voice.stop(); if (!(await voice.play("welcome"))) hear.textContent = "تعذّر تشغيل الصوت، حاولوا مجددًا"; };
let capKey = "", capTimer = 0;
function captions() {
  const live = !voice.audio.paused && !voice.audio.ended, c = live && voice.caption();
  hear.textContent = live && isHello() ? "إيقاف لولو" : isHello() ? "اسمعوا لولو مرة أخرى" : "اسمعوا لولو";
  cap.hidden = !c || $("chat").open;
  if (c) {
    if (c.key !== capKey) { capKey = c.key; cap.replaceChildren(...c.words.flatMap((w) => [el("span", { textContent: w }), " "])); }
    cap.querySelectorAll("span").forEach((s, i) => s.classList.toggle("on", i <= c.at));
  }
  $("chatHear").textContent = live && isHello() ? "إيقاف لولو" : "اسمعوا لولو";
  clearTimeout(capTimer); if (live) capTimer = setTimeout(captions, 90);
}
voice.listeners.add(captions);

// ————— الفيديو: نسبة ما شوهد فعلًا —————
const movie = $("movie");
movie.onplay = () => voice.stop();
function videoPct() { let s = 0; for (let i = 0; i < movie.played.length; i++) s += movie.played.end(i) - movie.played.start(i); return movie.duration ? Math.min(100, (s / movie.duration) * 100) : 0; }

// ————— الاستبانة —————
const quiz = $("quiz"), uuid = () => crypto.randomUUID();
let draft = store.get("draft2") || { id: uuid(), a: {}, i: 0 }, busy = false;
const saveDraft = () => store.set("draft2", draft);
function step(n, focus = true) {
  const seq = flow(draft.a); draft.i = Math.max(0, Math.min(n, seq.length - 1)); saveDraft(); drawQuiz(focus);
}
function drawQuiz(focus) {
  const seq = flow(draft.a), k = seq[draft.i], q = QUESTIONS[k], a = draft.a;
  const title = el("h3", { textContent: q.title, tabIndex: -1, id: "qTitle" });
  const track = el("div", { className: "track", role: "progressbar", ariaLabel: "تقدّم الاستبانة", ariaValueNow: draft.i + 1, ariaValueMin: 1, ariaValueMax: seq.length }, ...seq.map((_, j) => el("i", { className: j <= draft.i ? "on" : "" })));
  const kids = [track, el("p", { className: "fine", textContent: draft.i === 0 ? "اضغطوا على إجابة للانتقال تلقائيًا" : k === "suggestion" ? "آخر خطوة. يمكنكم الإرسال دون كتابة." : `السؤال ${ar(draft.i + 1)} من ${ar(seq.length)}` }), title];
  const nav = el("div", { className: "row nav" });
  if (draft.i) nav.append(el("button", { type: "button", className: "link", textContent: "السابق", onclick: () => !busy && step(draft.i - 1) }));

  if (q.type === "choice") {
    kids.push(el("div", { className: "choices", role: "group", ariaLabel: q.title }, ...q.options.map((x) => {
      const b = el("button", { type: "button", className: "choice", ariaPressed: String(a[k] === x.v) }, el("i"), x.t);
      b.onclick = () => {
        if (busy) return; busy = true; a[k] = x.v;
        const valid = flow(a); for (const key in a) if (!valid.includes(key)) delete a[key];
        quiz.querySelectorAll(".choice").forEach((c) => (c.ariaPressed = String(c === b)));
        setTimeout(() => { busy = false; step(draft.i + 1); }, reduce.matches ? 60 : 320);
      };
      return b;
    })));
  } else {
    const t = el("textarea", { id: "suggestion", rows: 4, maxLength: q.max, value: a[k] || "", placeholder: "اختياري. نرجو عدم ذكر أسماء.", oninput: () => { a[k] = t.value; saveDraft(); } });
    t.setAttribute("aria-labelledby", "qTitle");
    const msg = el("p", { role: "alert", className: "err" });
    const send = el("button", { type: "button", className: "btn plum", textContent: "إرسال الإجابات" });
    send.onclick = async () => {
      if (busy) return;
      const clean = validateAnswers(a);
      if (!clean) { const s = flow(a), miss = s.findIndex((x) => a[x] === undefined && x !== "suggestion"); return step(miss < 0 ? 0 : miss); }
      busy = send.disabled = t.disabled = true; send.textContent = "جارٍ الإرسال…"; msg.textContent = "";
      try {
        const r = await backend.submit({ id: draft.id, answers: clean, videoPct: videoPct(), usedPlan: used.plan, usedChat: used.chat });
        if (!r.saved) throw new Error();
        store.set("done", true); draft = { id: uuid(), a: {}, i: 0 }; saveDraft(); busy = false; thanks(true);
      } catch (e) {
        busy = send.disabled = t.disabled = false; send.textContent = "إعادة الإرسال";
        msg.textContent = e.code === "busy" ? "وصلت طلبات كثيرة من شبكتكم. حاولوا بعد قليل، وإجاباتكم محفوظة في هذا الجهاز." : "تعذّر تأكيد الحفظ. تحققوا من الاتصال ثم أعيدوا الإرسال، وإجاباتكم محفوظة في هذا الجهاز.";
      }
    };
    kids.push(t, msg); nav.append(send);
  }
  quiz.replaceChildren(...kids, nav);
  if (focus) { title.focus({ preventScroll: true }); const r = quiz.getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * 0.6) quiz.scrollIntoView({ block: "start" }); }
}
function thanks(speak) {
  const h = el("h3", { textContent: speak ? "وصلت إجاباتكم، شكرًا لكم" : "سبق أن أرسلتم إجاباتكم", tabIndex: -1 });
  quiz.replaceChildren(el("div", { className: "thanks" }, h, el("p", { textContent: speak ? "حُفظت إجاباتكم. رأيكم يساعدنا في تحسين المراجعة القادمة لبناتنا." : "شكرًا لمشاركتكم. تكفي إجابة واحدة لكل أسرة." }),
    el("div", { className: "row" }, el("a", { className: "btn plum", href: "#plan", textContent: "جهّزوا خطة مذاكرة" }), el("button", { type: "button", className: "link", textContent: "إرسال إجابة جديدة", onclick: () => { store.set("done", false); step(0); } }))));
  if (speak) { h.focus({ preventScroll: true }); if (voice.on) voice.play("thanks"); if (!reduce.matches) confetti(); }
}
function confetti() {
  const c = el("div", { className: "confetti", ariaHidden: "true" });
  for (let i = 0; i < 36; i++) { const s = el("i"); s.style.cssText = `left:${(i * 37) % 100}%;background:${["#ffc53d", "#c7a4e0", "#a9dcc4", "#f3b7c1"][i % 4]};animation-delay:${(i % 9) * 0.09}s;--x:${((i * 53) % 120) - 60}px`; c.append(s); }
  quiz.append(c); setTimeout(() => c.remove(), 3600);
}
if (store.get("done")) thanks(false); else drawQuiz(false);

// ————— خطة المذاكرة —————
const form = $("planForm");
const seg = (name, legend, opts, val) => el("fieldset", { className: "seg" }, el("legend", { textContent: legend }), el("div", {}, ...Object.entries(opts).map(([v, t]) => { const id = `p-${name}-${v}`; return el("span", {}, el("input", { type: "radio", name, id, value: v, checked: String(val) === v }), el("label", { htmlFor: id, textContent: t })); })));
const skillBox = el("div");
form.append(
  seg("subject", "المادة", SUBJECTS, "arabic"), seg("stage", "الصف", STAGES, "g1"),
  seg("level", "مستوى بنتكم في المادة", LEVELS, "mid"), skillBox,
  seg("minutes", "الوقت المتاح يوميًا", { 10: "١٠ دقائق", 15: "١٥ دقيقة", 30: "٣٠ دقيقة" }, 10),
  seg("days", "الأيام المتبقية على الاختبار", { 1: "يوم", 3: "٣ أيام", 5: "٥ أيام", 7: "٧ أيام" }, 3),
  el("button", { className: "btn plum", textContent: "اعرضوا الخطة" }));
const val = (n) => form.elements[n]?.value;
const drawSkills = (pick) => { const l = skillsFor(val("subject"), val("stage")); skillBox.replaceChildren(seg("skill", "المهارة التي نبدأ بها", Object.fromEntries(l.map((s) => [s.id, s.name])), l.some((s) => s.id === pick) ? pick : l[0].id)); };
drawSkills();
form.addEventListener("change", (e) => { if (["subject", "stage"].includes(e.target.name)) drawSkills(val("skill")); });
function showPlan(p, from, scroll = true) {
  const done = store.get("planDone") || {};
  const days = p.days.map((d, i) => {
    const c = el("input", { type: "checkbox", id: `day${i}`, checked: !!done[i] }); const li = el("li", { className: "day" + (done[i] ? " done" : "") });
    c.onchange = () => { done[i] = c.checked; store.set("planDone", done); li.classList.toggle("done", c.checked); };
    li.append(el("div", { className: "day-h" }, el("b", { textContent: d.skill }), el("span", { textContent: d.date })),
      el("ol", {}, ...d.steps.map((s) => el("li", {}, el("span", { className: "min", textContent: minutesText(s.min) }), el("span", { textContent: s.text })))),
      el("label", { className: "check", htmlFor: c.id }, c, "أنجزنا هذا اليوم"));
    return li;
  });
  const pdf = el("button", { type: "button", className: "btn line", textContent: "تنزيل الخطة PDF" }), msg = el("p", { role: "status", className: "fine" });
  pdf.onclick = async () => { pdf.disabled = true; try { const { planPdf } = await import("./report.js"); await backend.save("خطة-مذاكرة.pdf", await planPdf(p)); } catch { msg.textContent = "لم يكتمل التنزيل. حاولوا مجددًا."; } pdf.disabled = false; };
  $("planOut").replaceChildren(el("div", { className: "plan-h" }, el("div", {}, el("h3", { textContent: p.title, tabIndex: -1 }), el("p", { textContent: p.note })), pdf), msg, el("ul", { className: "days" }, ...days));
  if (scroll) $("planOut").scrollIntoView({ block: "start" });
}
form.onsubmit = (e) => {
  e.preventDefault(); used.plan = true;
  const o = { subject: val("subject"), stage: val("stage"), level: val("level"), skill: val("skill"), minutes: +val("minutes"), days: +val("days") };
  store.set("planDone", {}); store.set("plan", { o, at: Date.now() });
  showPlan(makePlan(o)); if (voice.on) voice.play(o.subject === "math" ? "plan-math" : "plan-arabic");
};
{ const s = store.get("plan"); if (s?.o && Date.now() - s.at < 9 * 864e5) try { if (s.o.stage in STAGES) showPlan(makePlan(s.o, new Date(s.at)), 0, false); } catch { /* خطة قديمة */ } }

// ————— المحادثة —————
const chat = $("chat"), log = $("log"), talk = [];
let chatRig;
function bubble(role, text, clip) {
  const b = el("div", { className: "msg " + role }, el("p", { textContent: text }));
  if (clip && voice.has(clip)) b.append(el("button", { type: "button", className: "link", textContent: "اسمعوا الرد", onclick: () => voice.play(clip) }));
  log.append(b); log.scrollTop = log.scrollHeight; return b;
}
$("openChat").onclick = $("heroOpen").onclick = $("askHere").onclick = () => { chat.showModal(); chatRig ??= new Lulu($("chatLulu")); captions(); if (!log.children.length && voice.on) voice.play("welcome"); if (!log.children.length) bubble("lulu", "هلا والله! اسألوني عن مذاكرة لغتي أو الرياضيات، أو عن الفيديو والاستبانة."); if (matchMedia("(pointer: fine)").matches) $("askText").focus(); };
chat.onclose = () => voice.stop();
$("sound").onclick = (e) => { voice.on = !voice.on; e.target.ariaPressed = String(voice.on); e.target.textContent = voice.on ? "صوت لولو مفعّل" : "صوت لولو متوقف"; if (!voice.on) voice.stop(); };
function answer(text, r) {
  if (r?.plan) { const f = form.elements; f.subject.value = r.plan.subject; f.minutes.value = String(r.plan.minutes); if (r.plan.stage) f.stage.value = r.plan.stage; drawSkills(); }
  const b = bubble("lulu", text, r?.clip);
  if (r?.plan) b.append(el("button", { type: "button", className: "link", textContent: "افتحوا قسم الخطة", onclick: () => { chat.close(); $("plan").scrollIntoView(); } }));
  if (r?.ask) { const row = el("div", { className: "row" }); for (const [k, t] of Object.entries(SUBJECTS)) row.append(el("button", { type: "button", className: "btn line", textContent: t, onclick: () => { row.remove(); bubble("me", t); talk.push({ role: "user", content: t }); const p = planReply(k, r.ask); answer(p.text, p); if (voice.on && p.clip) voice.play(p.clip); } })); b.append(row); }
  talk.push({ role: "assistant", content: text }); log.scrollTop = log.scrollHeight;
}
$("chips").append(...CHIPS.map(([t, key]) => el("button", { type: "button", textContent: t, onclick: () => { if (busyChat) return; used.chat = true; bubble("me", t); talk.push({ role: "user", content: t }); const r = localReply(key); answer(r.text, r); if (voice.on && r.clip) voice.play(r.clip); } })));
let busyChat = false;
$("ask").onsubmit = async (e) => {
  e.preventDefault(); const i = $("askText"), t = i.value.trim(); if (!t || busyChat) return;
  used.chat = busyChat = true; voice.stop(); i.value = ""; bubble("me", t); talk.push({ role: "user", content: t });
  const wait = el("div", { className: "msg lulu wait", ariaLabel: "لولو تفكر" }, el("i"), el("i"), el("i")); log.append(wait); log.scrollTop = log.scrollHeight;
  let text = null; try { text = (await backend.chat(talk.slice(-7))).text; } catch { /* نستعمل الردود الجاهزة */ }
  wait.remove(); busyChat = false;
  const local = localReply(t);
  if (text) answer(text, local?.plan ? { plan: local.plan } : null);
  else { answer(local?.text || NO_ANSWER, local); if (voice.on && local?.clip) voice.play(local.clip); }
};

// ————— الإدارة —————
const gate = $("gate"), gmsg = $("gateMsg");
async function openAdmin() { const m = await import("./admin.js"); $("site").hidden = true; $("admin").hidden = false; voice.stop(); movie.pause(); await m.mount($("admin"), () => { $("admin").hidden = true; $("admin").replaceChildren(); $("site").hidden = false; if (onAdmin) location.href = "/"; scrollTo(0, 0); }); scrollTo(0, 0); }
const onAdmin = !backend.preview && location.pathname === "/admin"; // العنوان الذي يحميه Cloudflare Access
$("openAdmin").onclick = async () => { if (backend.preview && !backend.locked?.()) return openAdmin(); if (!backend.preview && !onAdmin) return (location.href = "/admin"); gmsg.textContent = ""; $("password").value = ""; gate.showModal(); };
$("gateForm").onsubmit = async (e) => {
  e.preventDefault(); const p = $("password").value; $("password").value = ""; gmsg.textContent = "جارٍ التحقق…";
  try { await backend.login(p); gate.close(); await openAdmin(); }
  catch (x) { gmsg.textContent = { wrong: "الرمز غير صحيح.", locked: "محاولات كثيرة. حاولوا بعد ١٥ دقيقة.", setup: "لم تُضبط إعدادات الإدارة في الخادم بعد.", identity: "سجّلوا الدخول بحساب المالكة أولًا، ثم حدّثوا الصفحة.", owner: "هذه الصفحة خاصة بحساب المالكة." }[x.code] || "تعذّر الاتصال. حاولوا مجددًا."; if (gate.open) $("password").focus(); }
};
if (onAdmin) $("openAdmin").click();
