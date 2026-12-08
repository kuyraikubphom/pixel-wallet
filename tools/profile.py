# รูปโปรไฟล์ทรงกลม สายมู01: น้องมูมูตรงกลาง ตัวอักษรโค้งตามวงกลม
import math, re
from PIL import Image, ImageDraw, ImageFont
INK = (74, 58, 46); ACC = (200, 121, 90); CREAM = (255, 250, 244); BG = (246, 239, 230); LT = (241, 217, 196); MUTE = (111, 95, 82)
def F(name, sz): return ImageFont.truetype('/tmp/fonts/%s.ttf' % name, sz, layout_engine=ImageFont.Layout.RAQM)
MARK = 'ัิีึืฺุู็่้๊๋์ํ๎'
def clusters(t): return re.findall('.[%s]*' % MARK, t)

def arc_text(im, parts, cx, cy, R, font, bottom=False, track=0):
    """parts = [(text, color)]  วางตัวอักษรตามวงกลม บน: อ่านตามเข็ม / ล่าง: ตัวตั้งตรง อ่านซ้ายไปขวา"""
    items = [(c, col) for t, col in parts for c in clusters(t)]
    ws = [font.getlength(c) + track for c, _ in items]; total = sum(ws) - track
    span = total / R  # เรเดียน
    a = (-math.pi / 2 - span / 2) if not bottom else (math.pi / 2 + span / 2)
    for (c, col), w in zip(items, ws):
        mid = a + (w - track) / 2 / R * (1 if not bottom else -1)
        T = int(font.size * 2.4); tile = Image.new('RGBA', (T, T), (0, 0, 0, 0))
        ImageDraw.Draw(tile).text((T / 2, T / 2), c, font=font, fill=col, anchor='ms')
        deg = math.degrees(mid)
        tile = tile.rotate(-(deg + 90) if not bottom else -(deg - 90), resample=Image.BICUBIC)
        x, y = cx + R * math.cos(mid), cy + R * math.sin(mid)
        im.paste(tile, (int(x - T / 2), int(y - T / 2)), tile)
        a += (w / R) * (1 if not bottom else -1)

def profile(path, size=1080, ring=True):
    S = 2; W = size * S; c = W / 2
    im = Image.new('RGBA', (W, W), BG + (255,)); d = ImageDraw.Draw(im)
    d.ellipse((c - 520 * S, c - 520 * S, c + 520 * S, c + 520 * S), fill=LT)
    d.ellipse((c - 330 * S, c - 330 * S, c + 330 * S, c + 330 * S), fill=CREAM)
    if ring: d.ellipse((c - 478 * S, c - 478 * S, c + 478 * S, c + 478 * S), outline=(226, 198, 172), width=3 * S)
    m = Image.open('/home/claude/mascot/main.png').convert('RGBA').resize((560 * S, 560 * S), Image.LANCZOS)
    im.paste(m, (int(c - 280 * S), int(c - 300 * S)), m)
    arc_text(im, [('สายมู', INK), ('01', ACC)], c, c, 380 * S, F('Mitr-600', 132 * S), track=14 * S)
    arc_text(im, [('จดเงินทุกวัน · รู้ทันดวงชะตา', MUTE)], c, c, 400 * S, F('Mitr-500', 50 * S), bottom=True, track=4 * S)
    for ang in (0, 180):  # เหรียญทองเล็ก ๆ คั่นสองข้าง ระหว่างข้อความบนกับล่าง
        x, y = c + 408 * S * math.cos(math.radians(ang)), c + 408 * S * math.sin(math.radians(ang)); r = 30 * S
        d.ellipse((x - r, y - r, x + r, y + r), fill=(226, 178, 74), outline=INK, width=6 * S)
        d.ellipse((x - r * .62, y - r * .62, x + r * .62, y + r * .62), outline=(246, 217, 138), width=4 * S)
        h = r * .3; d.rounded_rectangle((x - h, y - h, x + h, y + h), 3 * S, fill=(246, 217, 138), outline=INK, width=4 * S)
    im = im.resize((size, size), Image.LANCZOS)
    im.save(path)
    # ตัวอย่างแบบครอปวงกลม (เหมือนรูปโปรไฟล์จริง)
    mk = Image.new('L', (size, size), 0); ImageDraw.Draw(mk).ellipse((0, 0, size - 1, size - 1), fill=255)
    prev = Image.new('RGBA', (size, size), (0, 0, 0, 0)); prev.paste(im, (0, 0), mk); prev.save(path.replace('.png', '-circle.png'))

if __name__ == '__main__':
    profile('/home/claude/mascot/profile-sayamu01.png')
