// خلفية نسخة المعاينة: بيانات توضيحية في الذاكرة، دون خادم ودون كلمة مرور.
(() => {
  const pick = (a, i) => a[i % a.length], now = Date.now();
  const notes = ["الفيديو قصير وواضح، شكرًا لكم.", "نتمنى فيديو مماثلًا لمهارات الطرح.", "", "بنتي صارت تراجع قبل النوم دون ما أذكّرها.", "", "نحتاج نماذج أسئلة للتدريب.", "", ""];
  const rows = Array.from({ length: 24 }, (_, i) => {
    const watched = pick(["full", "full", "part", "full", "no", "full"], i);
    const base = { watched, satisfaction: pick([5, 4, 5, 3, 4, 5, 4], i), suggestion: pick(notes, i) };
    const a = watched === "no" ? { ...base, missed: pick(["time", "link"], i) } : { ...base, action: pick(["done", "chosen", "done"], i), subject: pick(["math", "arabic", "both"], i), calm: pick(["less", "less", "same", "less", "unseen", "less", "more"], i), drive: pick(["up", "same", "up", "up", "unseen"], i) };
    return { id: "demo-" + i, created_at: now - (24 - i) * 5.3 * 36e5, trial: 1, answers: a, video_pct: watched === "no" ? 0 : watched === "part" ? 55 : 100, used_plan: i % 3 === 0 ? 1 : 0, used_chat: i % 4 === 0 ? 1 : 0 };
  });
  const use = (n) => (window.claude?.use ? window.claude.use(n) : Promise.reject(new Error("unavailable")));
  const pageSave = async (filename, blob) => { const d = await use("downloads"); if (!d) throw new Error("unavailable"); await d.save({ filename, data: blob }); };
  // المحادثة الذكية في المعاينة تعمل عبر حساب من يفتحها، وإلا فالردود الجاهزة
  const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
  const chat = async (messages) => {
    const sample = await soon(use("sample"), 6000); if (!sample) return { text: null };
    const talk = messages.map((m) => (m.role === "user" ? "ولي الأمر: " : "لولو: ") + m.content).join("\n");
    const r = await soon(sample(`${window.LULU_SYSTEM}\n\nالمحادثة حتى الآن:\n${talk}\n\nاكتبي رد لولو التالي فقط، دون أي مقدمة.`, { cache: false }), 60000);
    return { text: r.truncated ? null : r.text.trim() || null };
  };
  let open = false, tries = 0;
  window.LULU_BACKEND = {
    preview: true, config: async () => ({ trial: true, newVoice: false, smartChat: !!(await soon(use("sample"), 4000).catch(() => null)) }),
    settings: async () => ({ school: "", teacher: "", principal: "" }), chat,
    // رمز المعاينة يأتي وقت البناء من PREVIEW_PIN ولا يُكتب هنا. البيانات خلفه توضيحية.
    locked: () => !!window.LULU_PIN && !open, logout: async () => { open = false; },
    login: async (p) => { if (tries >= 5) throw { code: "locked" }; if (p.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632) !== window.LULU_PIN) { tries++; throw { code: "wrong" }; } tries = 0; open = true; },
    submit: async (d) => { if (!rows.some((r) => r.id === d.id)) rows.push({ id: d.id, created_at: Date.now(), trial: 1, answers: d.answers, video_pct: Math.round(d.videoPct), used_plan: +d.usedPlan, used_chat: +d.usedChat }); return { saved: true }; },
    responses: async () => rows.slice(), remove: async (id) => { rows.splice(rows.findIndex((r) => r.id === id), 1); }, save: pageSave,
  };
  // مراجعة الصوت: مقارنة التسجيل الحالي بالعينة الجديدة قبل الاعتماد
  addEventListener("DOMContentLoaded", async () => {
    const { voice } = await import("./lulu.js"), box = document.createElement("fieldset"); box.className = "seg review";
    box.innerHTML = '<legend>للمراجعة: أي صوت نعتمد؟</legend><div><span><input type="radio" name="vo" id="vo0" checked><label for="vo0">الصوت الحالي</label></span><span><input type="radio" name="vo" id="vo1"><label for="vo1">العينة الجديدة</label></span></div>';
    document.querySelector(".cta").after(box);
    box.onchange = () => { voice.stop(); voice.fresh = document.getElementById("vo1").checked; voice.play("welcome"); };
  });
})();
