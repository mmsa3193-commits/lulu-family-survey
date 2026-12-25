// يبني نسخة معاينة ثابتة في preview/ ببيانات توضيحية (لا خادم ولا كلمة مرور).
import { cpSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { SYSTEM } from "../src/chat.js";
rmSync("preview", { recursive: true, force: true }); cpSync("public", "preview", { recursive: true, filter: (f) => !f.endsWith("_headers") }); writeFileSync("preview/js/preview-backend.js", `window.LULU_SYSTEM = ${JSON.stringify(SYSTEM)};\nwindow.LULU_PIN = ${JSON.stringify(process.env.PREVIEW_PIN || "")};\n` + readFileSync("tools/preview-backend.js", "utf8"));
let h = readFileSync("public/index.html", "utf8");
h = h.replace("</title>", '</title>\n<meta name="claude:search" content="معاينة موقع لولو للاستعداد للاختبارات قبل النشر. يعرض الفيديو واستبانة الأسر وخطط مذاكرة لغتي والرياضيات ومحادثة لولو ولوحة قياس الأثر. البيانات في اللوحة توضيحية، والردود هنا لا تُحفظ في قاعدة البيانات.">')
  .replace('<script type="module"', '<script src="js/preview-backend.js"></script>\n<script type="module"').replace("نسخة تجريبية: تُحفظ الردود للتجربة ولا تدخل في نتائج الأسر.", "معاينة قبل النشر: تظهر إجابتكم في لوحة الإدارة هنا حتى إغلاق الصفحة، ولا تُحفظ في قاعدة البيانات.");
writeFileSync("preview/index.html", h); console.log("preview/ جاهز");
