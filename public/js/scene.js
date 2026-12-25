// مشهد البداية: صباح اختبار في وادٍ من الكتب والأقلام. رسم متجهي خفيف دون صور.
const pencil = (x, y, h, c, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-13 0V${-h}h26V0z" fill="${c}"/><path d="M-13 0V${-h}h8V0z" fill="#fff" opacity=".25"/><path d="M5 0V${-h}h8V0z" fill="#0a3735" opacity=".14"/><path d="M-13 ${-h}L0 ${-h - 34}L13 ${-h}z" fill="#ffe3b8"/><path d="M-5 ${-h - 21}L0 ${-h - 34}L5 ${-h - 21}z" fill="#4a3326"/></g>`;
const book = (x, y, w, h, c, d) => `<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" rx="7" fill="${c}"/><rect x="${w - 26}" y="5" width="26" height="${h - 10}" fill="#fff6df"/><path d="M${w - 26} ${h / 2}h26" stroke="#e2cfa3" stroke-width="2"/><rect x="18" width="9" height="${h}" fill="${d}"/><rect width="${w}" height="6" rx="3" fill="#fff" opacity=".22"/></g>`;
const tile = (x, y, s, t, c, r, d) => `<g transform="translate(${x} ${y}) rotate(${r})"><g class="float" style="animation-delay:${d}s"><path d="M0 ${-s / 2}V${-s * 1.5}" stroke="#fff6df" stroke-width="2" opacity=".55"/><circle cy="${-s * 1.55}" r="${s * 0.3}" fill="#ffe7b0"/><rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${s * 0.26}" fill="${c}"/><rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s * 0.16}" rx="${s * 0.08}" fill="#fff" opacity=".35"/><text y="${s * 0.2}" text-anchor="middle" font-size="${s * 0.6}" font-weight="800" fill="#173f3c">${t}</text></g></g>`;
const stars = Array.from({ length: 46 }, (_, i) => { const a = (i * 137.5) % 1600, b = ((i * 71) % 330) + 8, r = 1.2 + (i % 4) * 0.7; return `<circle class="tw" style="animation-delay:${(i % 9) * 0.4}s" cx="${a}" cy="${b}" r="${r}"/>`; }).join("");
const cloud = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fffaf0" opacity="${o}"><path d="M-120 30a34 34 0 0 1 10-66a58 58 0 0 1 104-22a44 44 0 0 1 72 22a34 34 0 0 1 30 66z"/></g>`;

export function drawScene(host) {
  host.innerHTML = `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b3f3d"/><stop offset=".34" stop-color="#25766c"/><stop offset=".6" stop-color="#8fcdb0"/><stop offset=".8" stop-color="#ffe7b0"/></linearGradient>
<radialGradient id="sun"><stop offset="0" stop-color="#fff6d8"/><stop offset=".3" stop-color="#ffe39c" stop-opacity=".85"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
<linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fc3a6"/><stop offset="1" stop-color="#4f9e88"/></linearGradient>
<linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f907d"/><stop offset="1" stop-color="#1f6a60"/></linearGradient>
<linearGradient id="h3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b6058"/><stop offset="1" stop-color="#0b3f3d"/></linearGradient>
</defs>
<rect width="1600" height="900" fill="url(#sky)"/>
<g data-d="6" fill="#fff6d8">${stars}</g>
<g data-d="10"><circle class="glow" cx="560" cy="560" r="430" fill="url(#sun)"/><circle cx="560" cy="560" r="150" fill="#fff3cd" opacity=".75"/></g>
<g data-d="16"><g class="drift">${cloud(250, 330, 1.05, 0.5)}${cloud(860, 410, 0.7, 0.55)}</g></g>
<g data-d="22"><path d="M-60 660H0Q210 540 430 640T860 610T1260 640T1600 570H1660V900H-60z" fill="url(#h1)"/>
${pencil(150, 640, 120, "#e9a6b4", -4)}${pencil(196, 648, 84, "#ffd27a", 5)}${pencil(1010, 640, 96, "#c7a4e0", 3)}</g>
<g data-d="30">${tile(330, 300, 62, "ل", "#c7a4e0", -6, 0)}<g class="far">${tile(790, 330, 54, "٣", "#ffd27a", 7, 1.1)}</g><g class="far">${tile(690, 175, 46, "غ", "#f3b7c1", -4, 2)}</g>${tile(120, 200, 48, "٧", "#ffd27a", 6, 1.7)}</g>
<g data-d="38"><path d="M-60 760H0Q260 640 560 720T1120 730T1600 690H1660V900H-60z" fill="url(#h2)"/>
${book(60, 700, 230, 42, "#6d3d96", "#e3ac3c")}${book(84, 662, 190, 38, "#d9971e", "#fff0c9")}${book(70, 628, 200, 34, "#c25b74", "#ffe0b0")}
${book(1290, 690, 240, 44, "#c25b74", "#ffe0b0")}${book(1316, 650, 196, 40, "#6d3d96", "#e3ac3c")}</g>
<g data-d="52"><path d="M-60 850H0Q330 742 640 800T1220 815T1600 770H1660V900H-60z" fill="url(#h3)"/></g>
</svg>`;
  const layers = [...host.querySelectorAll("[data-d]")];
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let px = 0, tx = 0, raf = 0;
  const move = () => { px += (tx - px) * 0.08; const s = Math.min(scrollY, innerHeight); for (const l of layers) l.style.transform = `translate(${(px * l.dataset.d) / 2}px,${s * (0.32 - l.dataset.d / 190)}px)`; raf = Math.abs(tx - px) > 0.002 ? requestAnimationFrame(move) : 0; };
  const kick = () => (raf ||= requestAnimationFrame(move));
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && scrollY < innerHeight) { tx = e.clientX / innerWidth - 0.5; kick(); } }, { passive: true });
  addEventListener("scroll", () => scrollY < innerHeight && kick(), { passive: true });
}
