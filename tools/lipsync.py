"""يبني مسار حركة الفم (30 إطارًا/ث) من شدة الصوت وتوقيت الكلمات وحروفها، ثم يوحّد مستوى الصوت.
الاستخدام: python tools/lipsync.py <voice_dir> <words.json> <out_audio_dir>
كل إطار حرفان: الأول مقدار الفتح (0-9) والثاني الشكل (0 مضموم، 1 مدوّر، 2 متوسط، 3 عريض، 4 مفتوح)."""
import sys, json, re, subprocess, numpy as np
vd, words, out = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]
SR, FPS = 16000, 30
SHAPE = {**{c: 0 for c in "مب"}, **{c: 1 for c in "ووؤُ"}, **{c: 4 for c in "اأآإىةعحهخغ"}, **{c: 3 for c in "يئِسزصشجتثن"}}
CLOSE = {"م": .08, "ب": .08, "ف": .3, "و": .6, "ُ": .6, "س": .4, "ش": .45, "ز": .4, "ت": .5, "د": .5, "ن": .5}
res = {}
for k, ws in words.items():
    mp3 = f"{out}/{k}.mp3"
    if k == "welcome":  # التسجيل الأصلي يبقى كما هو
        open(mp3, "wb").write(open(f"{vd}/{k}.mp3", "rb").read())
    else: subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{vd}/{k}.mp3", "-af", "highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=9", "-ar", "44100", "-ac", "1", "-b:a", "96k", mp3], check=True)
    pcm = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout, np.float32)
    n = int(np.ceil(len(pcm) / SR * FPS)); hop = SR / FPS
    rms = np.array([np.sqrt(np.mean(pcm[max(0, int((i - .5) * hop)):int((i + 1.5) * hop)] ** 2) + 1e-12) for i in range(n)])
    lvl = np.clip((20 * np.log10(rms) + 42) / (20 * np.log10(np.percentile(rms, 95)) + 42), 0, 1)
    op, sh = lvl ** 1.4, np.full(n, 2)
    for w, s, e in ws:
        L = [c for c in w if re.match(r"[ء-يُِ]", c)]
        for i, c in enumerate(L):
            a, b = s + (e - s) * i / len(L), s + (e - s) * (i + 1) / len(L)
            fa, fb = int(a * FPS), max(int(a * FPS) + 1, int(round(b * FPS)))
            op[fa:fb] *= CLOSE.get(c, 1); sh[fa:fb] = SHAPE.get(c, 2)
    op = np.convolve(op, [.2, .6, .2], "same")
    q = np.clip(np.round(op * 9), 0, 9).astype(int)
    plain = lambda w: re.sub(r"[\u064B-\u0650\u0652]", "", w)
    res[k] = {"d": round(len(pcm) / SR, 2), "m": "".join(f"{a}{b}" for a, b in zip(q, sh)), "w": [[plain(w), round(s, 2)] for w, s, _ in ws]}
    print(k, res[k]["d"], "avg open", round(q.mean(), 2), "max", q.max())
json.dump(res, open(f"{out}/voice.json", "w"), ensure_ascii=False, separators=(",", ":"))
