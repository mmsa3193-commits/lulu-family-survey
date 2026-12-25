// اختبار الواجهة الكاملة على خادم محلي: node test/ui.mjs [mobile|small|desktop]
// يتطلب: npm run dev، وكلمة المرور في ADMIN_PASSWORD
import { createRequire } from "node:module"; import { mkdirSync } from "node:fs";
let pw; try { pw = await import("playwright"); } catch { pw = createRequire(process.env.PLAYWRIGHT_FROM || "/opt/node22/lib/node_modules/")("playwright"); } const { chromium, devices } = pw.default ?? pw;
const B = process.env.BASE || "http://localhost:8788/", OUT = process.env.OUT || "test-output", KEY = process.env.ADMIN_PASSWORD; mkdirSync(OUT, { recursive: true });
const all = { mobile: { ...devices["Pixel 7"], deviceScaleFactor: 1 }, small: { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true }, desktop: { viewport: { width: 1366, height: 768 } } };
const names = process.argv[2] ? [process.argv[2]] : Object.keys(all); let bad = 0;
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
async function run(name) {
  const mark = `اختبار ${name} ${Date.now() % 1e5}`;
  const say = (ok, t, x = "") => { if (!ok) bad++; console.log(`${ok ? "✔" : "✖"} ${name}: ${t} ${ok ? "" : x}`); };
  const ctx = await b.newContext({ ...all[name], acceptDownloads: true, extraHTTPHeaders: JSON.parse(process.env.HEADERS || "{}") }), p = await ctx.newPage(); p.setDefaultTimeout(9000);
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text() + " " + m.location().url));
  const shot = (n) => p.screenshot({ path: `${OUT}/${name}-${n}.png` });
  const wide = async (n) => { const [a, c] = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); say(a <= c, "لا تجاوز أفقي: " + n, `${a}>${c}`); };
  await p.goto(B); await p.waitForTimeout(400); const pose = () => p.evaluate(() => document.querySelector("#heroLulu .lulu-g .lulu-g:last-of-type")?.style.transform || ""); const p0 = await pose(); await p.waitForTimeout(500); say(p0 === await pose(), "لولو ساكنة حين لا تتكلم"); await wide("الرئيسية");
  // الصوت والفم والترجمة
  await p.click("#hearLulu"); await p.waitForTimeout(3600); const seen = new Set(); for (let i = 0; i < 12; i++) { seen.add(await p.evaluate(() => document.querySelector("#heroLulu .m-in").getAttribute("d"))); await p.waitForTimeout(90); }
  say(seen.size > 6, "الفم يتحرك مع الصوت", seen.size); say(await p.locator("#caption .on").count() > 0, "الترجمة تتابع الكلمات"); await p.click("#hearLulu"); await p.waitForTimeout(300); say(await p.locator("#caption").isHidden(), "إيقاف الصوت يخفي الترجمة"); say(await p.evaluate(() => getComputedStyle(document.querySelector("#heroLulu svg")).opacity) === "0", "الفم يعود لابتسامته");
  // الفيديو
  await p.locator("#movie").scrollIntoViewIfNeeded(); await p.evaluate(() => { const v = document.querySelector("#movie"); v.muted = true; return v.play(); }).catch((e) => errs.push("video " + e.message)); await p.waitForTimeout(1500);
  const v = await p.evaluate(() => { const m = document.querySelector("#movie"); m.pause(); return [m.currentTime, m.duration, m.videoWidth]; }); say(v[0] > 0.5 && v[1] > 100 && v[2] > 0, "الفيديو يعمل داخل الموقع", v);
  // الاستبانة: المسار الكامل مع خطأ اتصال ثم إعادة
  const pickOpt = async (t) => { await p.locator(".choice", { hasText: t }).first().click(); await p.waitForTimeout(420); };
  await pickOpt("نعم، كاملًا"); await pickOpt("اخترنا درسًا وراجعناه"); await p.reload(); say(await p.locator("#qTitle", { hasText: "أي مادة" }).count() === 1, "المسودة تبقى بعد تحديث الصفحة"); await pickOpt("الرياضيات");
  await p.locator("#quiz").scrollIntoViewIfNeeded(); await shot("quiz"); say(await p.evaluate(() => [...document.querySelectorAll(".choice")].every((e) => { const r = e.getBoundingClientRect(), x = r.x + 40, y = r.y + r.height / 2; return y < 0 || y > innerHeight || e.contains(document.elementFromPoint(x, y)); })), "لا شيء يغطي الإجابات"); await pickOpt("قلّ"); await p.click(".nav .link"); say(await p.locator('.choice[aria-pressed="true"]', { hasText: "قلّ" }).count() === 1, "زر السابق يحفظ الاختيار"); await pickOpt("قلّ"); await pickOpt("لم أتمكن من الملاحظة");
  await pickOpt("راضٍ جدًا"); await p.fill("#suggestion", mark); await p.route("**/api/responses", (r) => r.abort(), { times: 1 }); await p.locator(".nav .plum").click(); await p.waitForSelector(".err:not(:empty)"); say(await p.inputValue("#suggestion") === mark, "فشل الاتصال لا يضيع الإجابات"); errs.splice(0, 9, ...errs.filter((e) => !/ERR_FAILED/.test(e)));
  await p.locator(".nav .plum").click(); await p.waitForSelector(".thanks"); await p.waitForTimeout(500); await shot("thanks"); say(await p.locator(".thanks h3", { hasText: "وصلت" }).count() === 1, "الاستبانة تُحفظ");
  await p.reload(); say(await p.locator(".thanks h3", { hasText: "سبق" }).count() === 1, "تنبيه عند الإجابة السابقة"); await p.click(".thanks .link"); await pickOpt("لم نشاهده معًا"); say(await p.locator("#qTitle", { hasText: "حال دون" }).count() === 1, "مسار من لم يشاهد");
  // الخطة
  await p.click('label[for="p-subject-math"]'); await p.click('label[for="p-days-5"]'); await p.click("#planForm .btn"); await p.waitForSelector(".day"); say(await p.locator(".day").count() === 5, "خطة الرياضيات ٥ أيام"); await p.waitForTimeout(700); await shot("plan"); await wide("الخطة");
  const down = async (sel, f) => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 25000 }), p.click(sel)]); await d.saveAs(`${OUT}/${name}-${f}`); say(!(await d.failure()), "تنزيل " + d.suggestedFilename()); };
  await down(".plan-h .btn", "plan.pdf"); await p.locator(".check").first().click(); await p.reload(); say(await p.locator(".day.done").count() === 1, "تقدم الخطة محفوظ");
  // المحادثة
  await p.evaluate(() => scrollTo(0, document.querySelector("#video").offsetTop - innerHeight * 0.4)); await p.waitForTimeout(700); await p.click("#openChat"); await p.click("#chat .x"); await p.click("#askHere"); await p.fill("#askText", "بنتي تخاف من الاختبار وش أسوي؟"); await p.press("#askText", "Enter"); await p.waitForSelector(".msg.lulu:nth-of-type(3)"); await p.waitForTimeout(1200); say(/سؤالًا سهلًا/.test(await p.locator(".msg.lulu").last().innerText()), "لولو ترد على القلق"); await shot("chat"); await wide("المحادثة"); await p.fill("#askText", "ما عاصمة فرنسا"); await p.press("#askText", "Enter"); await p.waitForTimeout(700); say(await p.locator(".msg.lulu").count() === 3, "رد مناسب خارج النطاق"); await p.fill("#askText", "أبغى خطة"); await p.press("#askText", "Enter"); await p.waitForTimeout(600); await p.click('.msg .btn:has-text("الرياضيات")'); await p.waitForTimeout(300); say(/خطة الرياضيات/.test(await p.locator(".msg.lulu").last().innerText()), "تسأل عن المادة عند الغموض"); await p.click("#chat .x");
  // الإدارة
  if (KEY) {
    await p.evaluate(() => scrollTo(0, 0)); await p.click("#openAdmin"); await p.waitForURL("**/admin"); await p.waitForSelector("#gate[open]"); await p.fill("#password", "كلمة خاطئة هنا"); await p.press("#password", "Enter"); await p.waitForFunction(() => /غير صحيح/.test(document.querySelector("#gateMsg").textContent)); say(true, "كلمة المرور الخاطئة مرفوضة"); errs.splice(0, 9, ...errs.filter((e) => !/401/.test(e)));
    await p.fill("#password", KEY); await p.press("#password", "Enter"); await p.waitForSelector("#admin .kpis"); say((await p.locator("#admin table").innerText()).includes(mark), "الرد الجديد في اللوحة"); await wide("اللوحة"); say(await p.locator("#admin .dist").first().isVisible(), "رسوم النتائج ظاهرة"); await p.screenshot({ path: `${OUT}/${name}-admin.png`, fullPage: true });
    await down('#admin .btn:has-text("PDF")', "report.pdf"); await down('#admin .btn:has-text("Excel")', "results.xlsx");
    const n = await p.locator("#admin tbody tr").count(), row = p.locator("#admin tbody tr", { hasText: mark }).first(); await row.locator(".del").click(); say(await p.locator("#admin tbody tr").count() === n, "الحذف يطلب تأكيدًا"); await row.locator(".del").click(); await p.waitForTimeout(500); say(!(await p.locator("#admin").innerText()).includes(mark), "الحذف بعد التأكيد");
    await p.click("#admin .adm-top .link"); await p.waitForSelector("#site:not([hidden])"); say(await p.evaluate(async () => (await fetch("/api/admin/responses")).status) === 401, "تسجيل الخروج يغلق اللوحة"); errs.splice(0, 9, ...errs.filter((e) => !/401/.test(e)));
  }
  say(!errs.length, "دون أخطاء في المتصفح", errs.join(" | ")); await ctx.close();
}
try { await Promise.all(names.map((n) => run(n).catch((e) => { bad++; console.log("✖", n, e.message.slice(0, 500)); }))); } finally { await b.close(); }
console.log(bad ? `${bad} إخفاق` : "نجحت كل الاختبارات"); process.exit(bad ? 1 : 0);
