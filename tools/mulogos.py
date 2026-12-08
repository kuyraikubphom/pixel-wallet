# สร้างโลโก้ สายมู01: ของมงคล 5 ชิ้น แบบมินิมอล สีเอิร์ธโทน/พาสเทล
import subprocess, os

PAL = {  # bg, main, light, ink
  'sand':  ('#f3e7d9', '#c8795a', '#efc9a8', '#4a3a2e'),
  'sage':  ('#e9eee0', '#8fa682', '#cfdcc2', '#3c4a36'),
  'rose':  ('#f5e6e3', '#cf968f', '#ecc9c3', '#5a3b3a'),
  'sky':   ('#e6edf3', '#86a0ba', '#c8d6e4', '#33475a'),
  'ochre': ('#f5ecd6', '#cf9e45', '#ecd39a', '#5a4520'),
}

def cat(m, l, k, bg):  # แมวกวัก
  return f'''
  <path d="M176 150 L190 84 L236 128 Z" fill="{m}"/><path d="M336 150 L322 84 L276 128 Z" fill="{m}"/>
  <ellipse cx="256" cy="345" rx="112" ry="112" fill="{m}"/>
  <circle cx="256" cy="210" r="96" fill="{m}"/>
  <rect x="338" y="150" width="52" height="120" rx="26" fill="{m}"/>
  <circle cx="364" cy="152" r="30" fill="{m}"/>
  <path d="M218 205 q12 -12 24 0" stroke="{k}" stroke-width="8" fill="none" stroke-linecap="round"/>
  <path d="M270 205 q12 -12 24 0" stroke="{k}" stroke-width="8" fill="none" stroke-linecap="round"/>
  <path d="M248 238 q8 8 16 0" stroke="{k}" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M176 288 Q256 318 336 288" stroke="{l}" stroke-width="16" fill="none" stroke-linecap="round"/>
  <circle cx="256" cy="306" r="13" fill="{l}"/>
  <circle cx="256" cy="372" r="46" fill="{l}"/><rect x="242" y="358" width="28" height="28" rx="4" fill="{m}"/>'''

def bag(m, l, k, bg):  # ถุงเงิน
  return f'''
  <path d="M200 140 Q256 110 312 140 L292 190 L220 190 Z" fill="{m}"/>
  <path d="M220 186 Q120 250 136 340 Q150 420 256 420 Q362 420 376 340 Q392 250 292 186 Z" fill="{m}"/>
  <rect x="206" y="178" width="100" height="22" rx="11" fill="{k}"/>
  <path d="M306 190 q34 -6 46 16" stroke="{k}" stroke-width="10" fill="none" stroke-linecap="round"/>
  <circle cx="256" cy="320" r="58" fill="{l}"/><circle cx="256" cy="320" r="40" fill="none" stroke="{m}" stroke-width="8"/>
  <rect x="240" y="304" width="32" height="32" rx="5" fill="{m}"/>'''

def gourd(m, l, k, bg):  # น้ำเต้า
  return f'''
  <circle cx="256" cy="330" r="100" fill="{m}"/>
  <circle cx="256" cy="196" r="66" fill="{m}"/>
  <rect x="228" y="236" width="56" height="40" fill="{m}"/>
  <path d="M206 248 Q256 274 306 248" stroke="{l}" stroke-width="18" fill="none" stroke-linecap="round"/>
  <path d="M300 262 q30 40 4 80" stroke="{l}" stroke-width="12" fill="none" stroke-linecap="round"/>
  <rect x="248" y="104" width="16" height="34" rx="8" fill="{k}"/>
  <path d="M262 112 q34 -30 66 -6 q-30 26 -66 6 Z" fill="{l}"/>
  <circle cx="220" cy="300" r="18" fill="{l}" opacity=".55"/>'''

def fish(m, l, k, bg):  # ปลาตะเพียน
  return f'''
  <path d="M106 262 Q190 150 300 196 Q352 220 372 262 Q352 304 300 328 Q190 374 106 262 Z" fill="{m}"/>
  <path d="M366 262 L432 196 Q414 262 432 328 Z" fill="{m}"/>
  <path d="M206 184 Q236 130 290 176" fill="{l}"/>
  <path d="M210 340 Q240 380 280 342" fill="{l}"/>
  <circle cx="160" cy="248" r="12" fill="{k}"/>
  <path d="M230 214 q22 48 0 96 M270 208 q22 54 0 108" stroke="{l}" stroke-width="10" fill="none" stroke-linecap="round"/>
  <circle cx="390" cy="140" r="16" fill="{l}"/><circle cx="420" cy="104" r="10" fill="{l}"/>'''

def beads(m, l, k, bg):  # กำไลหินมงคล
  import math
  out = ''
  n = 14
  for i in range(n):
    a = -math.pi / 2 + i * 2 * math.pi / n
    x, y = 256 + 140 * math.cos(a), 266 + 140 * math.sin(a)
    out += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{36 if i else 46}" fill="{m if i % 2 else l}"/>'
  out += f'<circle cx="256" cy="126" r="46" fill="{m}"/><circle cx="256" cy="126" r="22" fill="{l}"/>'
  out += f'<circle cx="256" cy="266" r="34" fill="{l}"/><rect x="242" y="252" width="28" height="28" rx="5" fill="{m}"/>'
  return out

OBJ = {'sand': cat, 'sage': gourd, 'rose': beads, 'sky': fish, 'ochre': bag}

def svg(name, obj=None, pal=None):
  bg, m, l, k = PAL[pal or name]
  body = (obj or OBJ[name])(m, l, k, bg)
  return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="{bg}"/>{body}</svg>'

if __name__ == '__main__':
  os.makedirs('/tmp/mu', exist_ok=True)
  for n in PAL:
    open(f'/tmp/mu/{n}.svg', 'w').write(svg(n))
    for s, out in [(512, f'icon-mu-{n}-512.png'), (192, f'icon-mu-{n}-192.png'), (180, f'apple-touch-icon-mu-{n}.png')]:
      subprocess.run(['rsvg-convert', '-w', str(s), '-h', str(s), f'/tmp/mu/{n}.svg', '-o', out], check=True)
  # แผ่นรวม: ของ 5 ชิ้น x 5 สี
  cells = ''
  objs = [('sand', cat), ('ochre', bag), ('sage', gourd), ('sky', fish), ('rose', beads)]
  for r, (_, fn) in enumerate(objs):
    for c, p in enumerate(PAL):
      bg, m, l, k = PAL[p]
      cells += f'<g transform="translate({c*230+20},{r*230+20}) scale(.41)"><rect width="512" height="512" rx="110" fill="{bg}"/>{fn(m, l, k, bg)}</g>'
  sheet = f'<svg xmlns="http://www.w3.org/2000/svg" width="1190" height="1190" viewBox="0 0 1190 1190"><rect width="1190" height="1190" fill="#fbf8f3"/>{cells}</svg>'
  open('/tmp/mu/sheet.svg', 'w').write(sheet)
  subprocess.run(['rsvg-convert', '/tmp/mu/sheet.svg', '-o', '/tmp/mu/sheet.png'], check=True)
