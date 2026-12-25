"""يفصل صورة لولو الأصلية إلى طبقات قابلة للتحريك دون إعادة رسمها.
الاستخدام: python tools/rig_lulu.py <lulu.jpg> <out_dir>"""
import sys, json, numpy as np, cv2
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
im = cv2.cvtColor(cv2.imread(src), cv2.COLOR_BGR2RGB)
H, W = im.shape[:2]
yy, xx = np.mgrid[0:H, 0:W]

# 1) إزالة الخلفية البيضاء المتصلة بالحواف فقط
near = (im.min(axis=2) > 232).astype(np.uint8)
n, lab = cv2.connectedComponents(near, connectivity=4)
edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
fg = (~np.isin(lab, list(edge))).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
fg = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
fg = cv2.erode(fg, np.ones((3, 3), np.uint8))
alpha = cv2.GaussianBlur(fg.astype(np.float32), (0, 0), 0.9)

# 2) الأقنعة
curve = np.interp(np.arange(W), [190, 280, 304, 348, 400, 440, 500, 560, 620, 680, 728, 780, 880],
                  [560, 621, 647, 664, 672, 675, 675, 673, 670, 662, 650, 631, 566])
arm = np.zeros((H, W), np.uint8)
ring = [(760, 697), (741, 712), (731, 738), (729, 765), (733, 785), (740, 798)]
cv2.fillPoly(arm, [np.array(ring + [(760, 830), (1000, 830), (1000, 480), (877, 480), (874, 520), (850, 552), (826, 590), (800, 660)], np.int32)], 1)
arm = arm.astype(bool)
def biggest(m):
    _, l, s, _ = cv2.connectedComponentsWithStats((m & (fg > 0)).astype(np.uint8))
    return l == 1 + np.argmax(s[1:, 4])
rest = ~arm & (yy >= curve[None, :])
head = biggest((yy < curve[None, :]) & ~arm)
trunk = biggest(rest)
# ساق النجمة فقط؛ أما قمة القبة الخضراء فتبقى مع الرأس
star = head & (yy < 187) & ((yy < 168) | ((xx > 519) & (xx < 551)))

def feather(m, s=.7):
    return cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)

meta = {"w": W, "h": H, "layers": {}}
def save(name, rgb, a, q=86):
    a8 = (np.clip(a, 0, 1) * 255).astype(np.uint8)
    ys, xs = np.where(a8 > 3)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    Image.fromarray(np.dstack([rgb, a8])[y0:y1, x0:x1]).save(f"{out}/{name}.webp", quality=q, method=6)
    meta["layers"][name] = [int(x0), int(y0), int(x1 - x0), int(y1 - y0)]

# 3) الوجه بلا عينين ولا فم
dark = (cv2.cvtColor(im, cv2.COLOR_RGB2LAB)[..., 0] < 165)
box = lambda x0, y0, x1, y1: (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)
def solid(m, grow):
    c, _ = cv2.findContours(m.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    z = np.zeros((H, W), np.uint8)
    cv2.drawContours(z, [k for k in c if cv2.contourArea(k) > 60], -1, 1, -1)
    return cv2.dilate(z, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (grow, grow)))
eyeL = solid(dark & box(409, 434, 512, 534), 5)
eyeR = solid(dark & box(658, 414, 742, 510), 5)
mouth = solid(dark & box(541, 502, 645, 580), 5)
hole = cv2.dilate(eyeL | eyeR | mouth, np.ones((7, 7), np.uint8))
smooth = cv2.inpaint(cv2.GaussianBlur(im, (0, 0), 1), hole, 9, cv2.INPAINT_TELEA)
smooth = cv2.GaussianBlur(smooth, (0, 0), 6)
patch = im[395:435, 515:655].astype(np.float32)
tex = patch - cv2.GaussianBlur(patch, (0, 0), 6)
tex = np.vstack([np.hstack([tex, tex[:, ::-1]]), np.hstack([tex[::-1], tex[::-1, ::-1]])])
tile = np.tile(tex, (H // tex.shape[0] + 1, W // tex.shape[1] + 1, 1))[:H, :W]
f = feather(hole, 2.2)[..., None]
face = np.clip(im * (1 - f) + (smooth + tile) * f, 0, 255).astype(np.uint8)

# 4) امتداد الجسم تحت الرأس وامتداد الذراع تحت حلقة الكتف
body = im.copy(); ba = alpha * feather(trunk)
for x in range(436, 634):
    y = int(curve[x]) + 5
    body[y - 38:y, x] = body[y, x]; ba[y - 38:y, x] = 1
arm2 = cv2.dilate(arm.astype(np.uint8), np.ones((1, 25), np.uint8)).astype(bool) & (xx > 716) & (yy > 690) | arm

save("body", body, ba)
_, al = cv2.connectedComponents((arm2 & (fg > 0)).astype(np.uint8)); keep = al == al[740, 800]
save("arm", im, alpha * feather(keep))
# سد موضع الساق في قمة القبة حتى لا تظهر فجوة حين تميل النجمة
dome = box(524, 182, 548, 194)
face[dome] = np.array([196, 226, 200])
save("head", face, alpha * feather(head & ~star))
save("star", im, alpha * feather(star))
save("eyeL", im, feather(eyeL)); save("eyeR", im, feather(eyeR)); save("mouth", im, feather(mouth))
open(f"{out}/../../js/rig.js", "w").write("// مواضع طبقات لولو في الصورة الأصلية. يولّدها tools/rig_lulu.py\nexport const BOX = " + json.dumps(meta["layers"]) + ";\n")
print(meta)
