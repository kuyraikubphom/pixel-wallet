# มาสคอต สายมู01: "น้องมูมู" แมวอ้วนสามสีถือเหรียญทอง ผ้าพันคอเปลี่ยนสีตามสีมงคลของวัน
import subprocess, os

INK = '#4a3a2e'; CREAM = '#fbf1e4'; PATCH = '#c8795a'; CHEEK = '#efb3a3'; GOLD = '#e2b24a'; GOLD2 = '#f6d98a'

def eyes(e):
    s = f'stroke="{INK}" stroke-width="9" stroke-linecap="round" fill="none"'
    if e == 'happy':   return f'<path d="M196 214 q18 -22 36 0" {s}/><path d="M282 214 q18 -22 36 0" {s}/>'
    if e == 'wink':    return f'<path d="M196 214 q18 -22 36 0" {s}/><circle cx="300" cy="208" r="12" fill="{INK}"/><circle cx="304" cy="204" r="4" fill="#fff"/>'
    if e == 'sleepy':  return f'<path d="M196 210 h36" {s}/><path d="M282 210 h36" {s}/><text x="410" y="150" font-family="sans-serif" font-weight="700" font-size="40" fill="{INK}">z</text><text x="440" y="116" font-family="sans-serif" font-weight="700" font-size="28" fill="{INK}">z</text>'
    if e == 'worried': return (f'<circle cx="214" cy="212" r="12" fill="{INK}"/><circle cx="300" cy="212" r="12" fill="{INK}"/>'
                               f'<path d="M194 194 l36 -12" {s}/><path d="M320 194 l-36 -12" {s}/>'
                               f'<path d="M352 150 q14 22 0 34 q-14 -12 0 -34 Z" fill="#9cc3e4" stroke="{INK}" stroke-width="5"/>')
    if e == 'star':    return (f'<path d="M214 196 l6 12 13 2 -10 9 3 13 -12 -7 -12 7 3 -13 -10 -9 13 -2 Z" fill="{GOLD}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>'
                               f'<path d="M300 196 l6 12 13 2 -10 9 3 13 -12 -7 -12 7 3 -13 -10 -9 13 -2 Z" fill="{GOLD}" stroke="{INK}" stroke-width="4" stroke-linejoin="round"/>')
    return f'<circle cx="214" cy="210" r="12" fill="{INK}"/><circle cx="300" cy="210" r="12" fill="{INK}"/><circle cx="218" cy="205" r="4" fill="#fff"/><circle cx="304" cy="205" r="4" fill="#fff"/>'

def mouth(e):
    s = f'stroke="{INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"'
    if e == 'worried': return f'<path d="M240 262 q17 -12 34 0" {s}/>'
    if e in ('happy', 'star'): return f'<path d="M236 248 q10 14 21 0 q11 14 21 0" {s}/><path d="M246 256 q11 22 22 0" fill="#e58f86" stroke="{INK}" stroke-width="5"/>'
    return f'<path d="M236 248 q10 12 21 0 q11 12 21 0" {s}/>'

def mascot(expr='happy', scarf='#ff7f61', bg=None, coin=True):
    o = f'stroke="{INK}" stroke-width="8" stroke-linejoin="round"'
    b = f'<rect width="512" height="512" fill="{bg}"/>' if bg else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{b}
<path d="M352 420 q86 -8 82 -86 q-2 -34 -30 -30 q-24 4 -14 32 q8 34 -40 46" fill="{CREAM}" {o}/>
<path d="M398 306 q6 -4 12 -2" stroke="{PATCH}" stroke-width="14" stroke-linecap="round" fill="none"/>
<path d="M150 372 C 104 330 76 286 72 222 L 128 214 C 132 262 152 300 196 334 Z" fill="{CREAM}" {o}/>
<ellipse cx="256" cy="380" rx="150" ry="112" fill="{CREAM}" {o}/>
<ellipse cx="256" cy="402" rx="84" ry="66" fill="#fff8ef"/>
<ellipse cx="190" cy="478" rx="44" ry="24" fill="{CREAM}" {o}/><ellipse cx="322" cy="478" rx="44" ry="24" fill="{CREAM}" {o}/>
<path d="M150 150 L138 54 Q140 40 154 46 L226 98 Z" fill="{PATCH}" {o}/>
<path d="M362 150 L374 54 Q372 40 358 46 L286 98 Z" fill="{CREAM}" {o}/>
<path d="M352 128 L364 72 L316 104 Z" fill="{CHEEK}" opacity=".8"/>
<ellipse cx="256" cy="200" rx="150" ry="128" fill="{CREAM}" {o}/>
<path d="M120 168 Q130 92 214 80 Q206 150 160 226 Q126 214 120 168 Z" fill="{PATCH}"/>
<ellipse cx="256" cy="200" rx="150" ry="128" fill="none" {o}/>
{eyes(expr)}
<ellipse cx="178" cy="250" rx="22" ry="13" fill="{CHEEK}"/><ellipse cx="336" cy="250" rx="22" ry="13" fill="{CHEEK}"/>
<path d="M248 234 l9 8 9 -8 Z" fill="#e58f86" stroke="{INK}" stroke-width="5" stroke-linejoin="round"/>
{mouth(expr)}
<path d="M140 300 Q256 352 372 300 L376 330 Q256 384 136 330 Z" fill="{scarf}" {o}/>
<path d="M300 336 q30 40 8 92 l-34 -12 q16 -40 0 -70 Z" fill="{scarf}" {o}/>
{f'<circle cx="96" cy="150" r="50" fill="{GOLD}" {o}/><circle cx="96" cy="150" r="34" fill="none" stroke="{GOLD2}" stroke-width="8"/><rect x="83" y="137" width="26" height="26" rx="4" fill="{GOLD2}" stroke="{INK}" stroke-width="6"/>' if coin else ''}
<circle cx="100" cy="206" r="32" fill="{CREAM}" {o}/><path d="M88 186 v12 M104 184 v12" stroke="{INK}" stroke-width="5" stroke-linecap="round"/><ellipse cx="98" cy="216" rx="10" ry="8" fill="{CHEEK}"/>

</svg>'''

if __name__ == '__main__':
    os.makedirs('/home/claude/mascot', exist_ok=True)
    W = {'อา': '#f3e7cc', 'จ': '#4f8a3c', 'อ': '#ff7f61', 'พ': '#7d7d7d', 'พฤ': '#7b1e22', 'ศ': '#f8c8d8', 'ส': '#3a6ea5'}
    jobs = [('main', 'happy', '#ff7f61', None)] + [(e, e, '#ff7f61', None) for e in ('normal', 'happy', 'wink', 'star', 'worried', 'sleepy')]
    jobs += [('day-%d' % i, 'normal', c, None) for i, c in enumerate(W.values())]
    for name, e, sc, bg in jobs:
        p = f'/home/claude/mascot/{name}.svg'; open(p, 'w').write(mascot(e, sc, bg))
        subprocess.run(['rsvg-convert', '-w', '512', '-h', '512', p, '-o', p[:-4] + '.png'], check=True)
