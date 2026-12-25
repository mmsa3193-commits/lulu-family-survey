// ينشئ بصمة كلمة مرور الإدارة وسر الجلسات. لا يحفظ كلمة المرور ولا يطبعها.
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { plain } from "../src/auth.js"; import { createInterface } from "node:readline";
const rl = createInterface({ input: process.stdin, output: process.stderr, terminal: process.stdin.isTTY });
rl._writeToOutput = (s) => { if (s.includes("كلمة")) process.stderr.write(s); }; // إخفاء ما يُكتب
rl.question("كلمة مرور الإدارة (٤ خانات على الأقل): ", (p) => {
  rl.close(); process.stderr.write("\n");
  if (p.length < 4) { console.error("كلمة المرور قصيرة. اختاروا ٤ خانات على الأقل."); process.exit(1); }
  const salt = randomBytes(16);
  console.log(`ADMIN_PASSWORD_HASH=pbkdf2:100000:${salt.toString("hex")}:${pbkdf2Sync(plain(p), salt, 100000, 32, "sha256").toString("hex")}`);
  console.log(`SESSION_SECRET=${randomBytes(32).toString("hex")}`);
});
