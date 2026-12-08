# ตัวอักษรโลโก้ (wordmark) สายมู01: "0" เป็นเหรียญทองรูสี่เหลี่ยม เข้ากับน้องมูมู
from PIL import Image, ImageDraw, ImageFont
INK = (74, 58, 46); ACC = (200, 121, 90); GOLD = (226, 178, 74); GOLD2 = (246, 217, 138); CREAM = (251, 241, 228); BG = (246, 239, 230)
def F(name, sz): return ImageFont.truetype('/tmp/fonts/%s.ttf' % name, sz, layout_engine=ImageFont.Layout.RAQM)

def coin(d, cx, cy, r, ink, ring=True):
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=GOLD, outline=ink, width=max(4, r // 7))
    if ring: d.ellipse((cx - r * .68, cy - r * .68, cx + r * .68, cy + r * .68), outline=GOLD2, width=max(3, r // 9))
    h = r * .3; d.rounded_rectangle((cx - h, cy - h, cx + h, cy + h), r * .06, fill=GOLD2, outline=ink, width=max(3, r // 10))

def word(font='Mitr-600', size=220, ink=INK, one=ACC, bg=None, pad=40, pill=False):
    f = F(font, size); tmp = ImageDraw.Draw(Image.new('RGB', (10, 10)))
    w1 = tmp.textlength('สายมู', font=f); asc, desc = f.getmetrics()
    r = int(size * .36); w0 = 2 * r; w2 = tmp.textlength('1', font=f)
    gap = size * .06
    W = int(pad * 2 + w1 + gap + w0 + gap * .5 + w2 + (size * .3 if pill else 0)); H = int(pad * 2 + asc + desc + size * .25)
    im = Image.new('RGBA', (W, H), bg + (255,) if bg else (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    base = pad + asc
    d.text((pad, base), 'สายมู', font=f, fill=ink, anchor='ls')
    x = pad + w1 + gap
    cy = base - size * .36
    if pill:
        d.rounded_rectangle((x - size * .08, cy - r - size * .1, x + w0 + gap * .5 + w2 + size * .22, cy + r + size * .1), int(r + size * .1), fill=one)
        coin(d, x + r + size * .04, cy, r, ink); d.text((x + w0 + gap * .5 + size * .06, base), '1', font=f, fill=CREAM, anchor='ls')
    else:
        coin(d, x + r, cy, r, ink); d.text((x + w0 + gap * .5, base), '1', font=f, fill=one, anchor='ls')
    return im.crop(im.getbbox()) if not bg else im

def pad_to(im, W, H, bg):
    c = Image.new('RGBA', (W, H), bg + (255,)); c.paste(im, ((W - im.width) // 2, (H - im.height) // 2), im); return c

if __name__ == '__main__':
    out = '/home/claude/mascot/'
    a = word('Mitr-600'); a.save(out + 'wm-a.png')
    b = word('Kanit-800', pill=True); b.save(out + 'wm-b.png')
    c = word('Mitr-600', ink=CREAM, one=(241, 217, 196)); c.save(out + 'wm-rev.png')
    # ล็อกอัพแนวนอน: หัวน้องมูมู + wordmark + สโลแกน
    m = Image.open(out + 'main.png').convert('RGBA')
    head = m.crop((40, 20, 472, 360)).resize((300, 236), Image.LANCZOS)
    L = Image.new('RGBA', (1500, 420), (0, 0, 0, 0)); L.paste(head, (30, 92), head)
    w = word('Mitr-600', size=190); L.paste(w, (370, 90), w)
    d = ImageDraw.Draw(L); d.text((376, 90 + w.height + 26), 'จดเงินทุกวัน รู้ดวงทุกเช้า', font=F('Anuphan-400', 54), fill=(111, 95, 82), anchor='lt')
    L.crop(L.getbbox()).save(out + 'wm-lockup.png')
    # แบบตั้ง: น้องมูมู + wordmark
    S = Image.new('RGBA', (900, 980), (0, 0, 0, 0)); mm = m.resize((560, 560), Image.LANCZOS); S.paste(mm, (170, 0), mm)
    w2 = word('Mitr-600', size=170); S.paste(w2, ((900 - w2.width) // 2, 590), w2)
    S.crop(S.getbbox()).save(out + 'wm-stack.png')
    # แผ่นรวมดูง่าย
    sheet = Image.new('RGB', (1800, 1500), BG)
    def put(im, box):
        x0, y0, x1, y1 = box; s = min((x1 - x0) / im.width, (y1 - y0) / im.height, 1); im2 = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
        sheet.paste(im2, (x0 + (x1 - x0 - im2.width) // 2, y0 + (y1 - y0 - im2.height) // 2), im2)
    put(a, (60, 60, 880, 380)); put(b, (920, 60, 1740, 380))
    ImageDraw.Draw(sheet).rounded_rectangle((60, 420, 880, 740), 40, fill=INK); put(c, (100, 440, 840, 720))
    put(Image.open(out + 'wm-lockup.png'), (920, 420, 1740, 740))
    put(Image.open(out + 'wm-stack.png'), (60, 780, 880, 1440))
    ImageDraw.Draw(sheet).rounded_rectangle((920, 780, 1740, 1440), 40, fill=(241, 217, 196)); put(Image.open(out + 'wm-stack.png'), (980, 820, 1680, 1400))
    sheet.save(out + 'wm-sheet.png')
