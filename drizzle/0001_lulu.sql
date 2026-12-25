ALTER TABLE feedback ADD COLUMN video_pct INTEGER;
ALTER TABLE feedback ADD COLUMN used_plan INTEGER NOT NULL DEFAULT 0;
ALTER TABLE feedback ADD COLUMN used_chat INTEGER NOT NULL DEFAULT 0;
-- عدّاد المحاولات. المفتاح بصمة مشفّرة لا يُعرف منها عنوان الشبكة.
CREATE TABLE rate (key TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL);
-- سر توقيع الجلسات حين لا تضبطه الاستضافة. يُولَّد عشوائيًا مرة واحدة ولا يُعرض.
CREATE TABLE setting (key TEXT PRIMARY KEY, value TEXT NOT NULL);
