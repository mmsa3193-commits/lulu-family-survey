// تحريك لولو من طبقات صورتها الأصلية، وتشغيل صوتها مع مزامنة الفم والكلمات.
import { BOX } from "./rig.js";
const A = "assets/lulu/", V = "assets/audio/";
const W = 1145, H = 1374, calm = matchMedia("(prefers-reduced-motion: reduce)");
const NS = "http://www.w3.org/2000/svg";
// أشكال الفم: نصف العرض، تقوس الشفة العليا، العمق، امتلاء الزوايا
const SHAPES = [
  { w: 34, t: 11, b: 16, k: 0.6 },  // مضموم: م ب
  { w: 19, t: -20, b: 46, k: 1.25 }, // مدوّر: و
  { w: 40, t: 6, b: 58, k: 0.8 },   // متوسط
  { w: 48, t: 7, b: 50, k: 0.75 },  // عريض: ي س
  { w: 44, t: 2, b: 92, k: 0.85 },  // مفتوح: ا ع ح
];
const rigs = new Set();

export class Lulu {
  constructor(host) {
    host.classList.add("lulu"); host.setAttribute("role", "img"); host.setAttribute("aria-label", "لولو، روبوت لطيفة تحمل كتابًا");
    const layer = (n, parent) => {
      const i = new Image(), [x, y, w, h] = BOX[n];
      i.src = `${A}${n}.webp`; i.alt = ""; i.draggable = false; i.decoding = "async";
      i.style.cssText = `left:${(x / W) * 100}%;top:${(y / H) * 100}%;width:${(w / W) * 100}%`;
      parent.append(i); return i;
    };
    const group = (parent, ox, oy) => { const d = document.createElement("div"); d.className = "lulu-g"; d.style.transformOrigin = `${(ox / W) * 100}% ${(oy / H) * 100}%`; parent.append(d); return d; };
    this.host = host;
    this.all = group(host, 545, 1340);
    this.armG = group(this.all, 742, 745); layer("arm", this.armG);
    layer("body", this.all);
    this.headG = group(this.all, 545, 662);
    this.starG = group(this.headG, 535, 186); layer("star", this.starG);
    layer("head", this.headG);
    this.eyes = [layer("eyeL", this.headG), layer("eyeR", this.headG)];
    this.smile = layer("mouth", this.headG);
    const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", `0 0 ${W} ${H}`);
    s.innerHTML = '<defs><clipPath><path/></clipPath></defs><g transform="translate(592 521) rotate(-5.5)"><path class="m-in"/><g><ellipse class="m-tongue"/></g><path class="m-line"/></g>';
    const id = "m" + Math.random().toString(36).slice(2); s.querySelector("clipPath").id = id;
    s.querySelector("g g").setAttribute("clip-path", `url(#${id})`);
    this.svg = s; this.paths = s.querySelectorAll("path"); this.tongue = s.querySelector("ellipse"); this.headG.append(s);
    this.m = { ...SHAPES[2] }; this.env = 0; this.blinkAt = performance.now() + 1800; this.wave = 0; this.seed = Math.random() * 9;
    this.visible = true; new IntersectionObserver(([e]) => (this.visible = e.isIntersecting)).observe(host);
    rigs.add(this); start();
  }
  hello() { this.wave = performance.now(); }
  frame(now, talk) {
    const t = now / 1000 + this.seed, still = calm.matches;
    this.act = (this.act || 0) + ((talk ? 1 : 0) - (this.act || 0)) * 0.07; const k = this.act < 0.004 && !talk ? 0 : this.act; // لا حركة إلا أثناء الكلام
    this.env += ((talk ? talk.open : 0) - this.env) * 0.25;
    if (!still && (k || this.moved)) {
      this.moved = k > 0;
      const w = (now - this.wave) / 1700, waving = w >= 0 && w < 1 ? Math.sin(w * Math.PI * 6) * Math.sin(w * Math.PI) * 13 * k : 0;
      this.all.style.transform = `translateY(${Math.sin(t * 1.7) * 0.35 * k}%) scale(${1 - Math.sin(t * 1.7) * 0.004 * k},${1 + Math.sin(t * 1.7) * 0.007 * k})`;
      this.headG.style.transform = `rotate(${(Math.sin(t * 0.8) * 1.5 + Math.sin(t * 2.9) * 1.3) * k}deg) translateY(${-this.env * 0.7 * k}%)`;
      this.starG.style.transform = `rotate(${(Math.sin(t * 2.3) * 4 + this.env * Math.sin(t * 13) * 5) * k}deg)`;
      this.armG.style.transform = `rotate(${waving + (Math.sin(t * 1.2) * 1.6 - this.env * 5 - Math.sin(t * 2.1) * 2.5) * k}deg)`;
    }
    if (!talk || still) this.blinkAt = Math.max(this.blinkAt, now + 700);
    const b = (now - this.blinkAt) / 170;
    const lid = b < 0 ? 1 : b < 1 ? Math.max(0.1, Math.abs(1 - 2 * b)) : 1;
    if (b >= 1) this.blinkAt = now + (Math.random() < 0.18 ? 120 : 2200 + Math.random() * 3200);
    for (const e of this.eyes) e.style.transform = `scaleY(${lid})`;
    this.smile.style.opacity = talk ? 0 : 1; this.svg.style.opacity = talk ? 1 : 0;
    if (!talk) return;
    const g = SHAPES[talk.shape], o = talk.open, m = this.m;
    const goal = { w: g.w * (0.86 + 0.14 * o), t: g.t + (1 - o) * 8 * (g.t > 0), b: Math.max(g.t + 6, g.b * (0.2 + 0.95 * o)), k: g.k };
    for (const k in goal) m[k] += (goal[k] - m[k]) * 0.5;
    const n = (x) => x.toFixed(1), d = `M${n(-m.w)} 0C${n(-m.w * 0.5)} ${n(m.t)} ${n(m.w * 0.5)} ${n(m.t)} ${n(m.w)} 0C${n(m.w * m.k)} ${n(m.b)} ${n(-m.w * m.k)} ${n(m.b)} ${n(-m.w)} 0Z`;
    for (const p of this.paths) p.setAttribute("d", d);
    this.tongue.setAttribute("cy", n(m.b * 0.75 + 4)); this.tongue.setAttribute("rx", n(m.w * 0.72)); this.tongue.setAttribute("ry", n(Math.max(2, m.b * 0.36)));
  }
}

let running = false;
function start() {
  if (running) return; running = true;
  const loop = (now) => {
    const talk = voice.sample();
    for (const r of rigs) if (r.visible && r.host.isConnected) r.frame(now, talk);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** صوت لولو: ملفات مسجلة مسبقًا مع مسار فم بمعدل 30 إطارًا في الثانية. */
export const voice = {
  audio: Object.assign(new Audio(), { preload: "none" }), data: null, clip: null, on: true, fresh: false, listeners: new Set(),
  async load() { return (this.data ??= await (await fetch(V + "voice.json")).json()); },
  sample() {
    const c = this.clip && this.data?.[this.clip];
    if (!c || this.audio.paused || this.audio.ended) return null;
    const i = Math.min(Math.floor((this.audio.currentTime + 0.03) * 30), c.m.length / 2 - 1) * 2;
    return { open: c.m[i] / 9, shape: +c.m[i + 1] };
  },
  emit() { for (const f of this.listeners) f(); },
  /** المقاطع الجديدة لا تعمل قبل اعتماد المالكة؛ الترحيب الأصلي متاح دائمًا. */
  has(clip) { return clip === "welcome" || this.fresh; },
  async play(name) {
    if (!this.has(name)) return true;
    const clip = name === "welcome" && this.fresh ? "welcome-new" : name;
    if (this.clip !== clip) { this.audio.src = `${V}${clip}.mp3`; this.clip = clip; } else this.audio.currentTime = 0;
    document.querySelectorAll("video").forEach((v) => v.pause());
    for (const r of rigs) r.hello();
    const p = this.audio.play(); this.load().then(() => this.emit());
    try { await p; return true; } catch (e) { return e.name === "AbortError"; }
  },
  stop() { this.audio.pause(); },
  /** جملة الترجمة الحالية: كلمات العبارة ورقم الكلمة المنطوقة */
  caption() {
    const c = this.clip && this.data?.[this.clip]; if (!c) return null;
    const t = this.audio.currentTime + 0.05; let i = c.w.findLastIndex((w) => w[1] <= t); if (i < 0) i = 0;
    let a = i, b = i; const end = (k) => /[.!؟،:]$/.test(c.w[k][0]);
    while (a > 0 && !end(a - 1)) a--; while (b < c.w.length - 1 && !end(b)) b++;
    if (!c.w[i][0]) return null; // جزء لم يُفرَّغ من التسجيل الأصلي
    return { key: this.clip + a, words: c.w.slice(a, b + 1).map((w) => w[0]), at: i - a };
  },
};
for (const e of ["play", "pause", "ended"]) voice.audio.addEventListener(e, () => voice.emit());
