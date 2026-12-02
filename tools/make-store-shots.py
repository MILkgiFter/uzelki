"""Скриншоты для Google Play из сырых кадров игры: 1080×1920, золотой фон с лучами, подпись сверху.

Сырые кадры: store/shots-raw/shot-<язык>-<номер>.png (снимаются из браузера через /__frames/shot-…).
Запуск: python3 -I tools/make-store-shots.py  →  store/play-upload/<язык>/<номер>.png
Без внешних библиотек: SVG собирается здесь, PNG рисует встроенный в macOS QuickLook (qlmanage).
"""
import base64
import math
import os
import shutil
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'store', 'shots-raw')
OUT = os.path.join(ROOT, 'store', 'play-upload')
W, H = 1080, 1920

CAPTIONS = {
    'en': ['Untangle every knot!', 'Drag ropes to free holes', 'Bombs, locks & stones', 'Huge boards, real challenge',
           'Fun shaped boards', 'Collect all the stars', 'A new challenge every day'],
    'ru': ['Распутай все узлы!', 'Перетаскивай концы верёвок', 'Бомбы, замки и камни', 'Огромные доски — настоящий вызов',
           'Доски-фигуры', 'Собирай все звёзды', 'Новое испытание каждый день'],
}


def wrap(text, limit):
    words, lines, cur = text.split(' '), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if len(t) > limit and cur:
            lines.append(cur)
            cur = w
        else:
            cur = t
    lines.append(cur)
    return lines


def rays():
    out = []
    cx, cy = W / 2, 260
    for i in range(20):
        a0 = math.radians(i * 18)
        a1 = math.radians(i * 18 + 9)
        out.append(f'<path d="M{cx} {cy} L{cx + 2600 * math.cos(a0):.0f} {cy + 2600 * math.sin(a0):.0f} '
                   f'L{cx + 2600 * math.cos(a1):.0f} {cy + 2600 * math.sin(a1):.0f} Z"/>')
    return ''.join(out)


def svg(raw_png, caption):
    data = base64.b64encode(open(raw_png, 'rb').read()).decode()
    lines = wrap(caption, 17)
    fs = 86 if len(lines) == 1 else 74
    top = 200 if len(lines) == 1 else 150
    text = ''.join(
        f'<text x="{W / 2}" y="{top + i * (fs + 8)}" text-anchor="middle" font-size="{fs}" '
        f'font-family="ui-rounded, \'SF Pro Rounded\', \'Arial Rounded MT Bold\', sans-serif" font-weight="900" '
        f'fill="#FFFFFF" stroke="#2B1E1A" stroke-width="16" stroke-linejoin="round" paint-order="stroke">{ln}</text>'
        for i, ln in enumerate(lines))
    # кадр игры 864×1536 → в рамку шириной 860
    sw = 860
    sh = sw * 1536 / 864
    sx = (W - sw) / 2
    sy = H - sh - 40
    return f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{H}" height="{H}" viewBox="{-(H - W) / 2} 0 {H} {H}">
<defs>
 <radialGradient id="g" cx="50%" cy="15%" r="90%"><stop offset="0" stop-color="#FFF0A8"/><stop offset="0.45" stop-color="#FFC83D"/><stop offset="1" stop-color="#F28A12"/></radialGradient>
 <clipPath id="c"><rect x="{sx}" y="{sy}" width="{sw}" height="{sh}" rx="56"/></clipPath>
</defs>
<rect width="{W}" height="{H}" fill="url(#g)"/>
<g fill="#FFFFFF" opacity="0.13">{rays()}</g>
{text}
<rect x="{sx - 2}" y="{sy + 14}" width="{sw + 4}" height="{sh}" rx="58" fill="#7A3A00" opacity="0.25"/>
<g clip-path="url(#c)"><image x="{sx}" y="{sy}" width="{sw}" height="{sh}" xlink:href="data:image/png;base64,{data}"/></g>
<rect x="{sx}" y="{sy}" width="{sw}" height="{sh}" rx="56" fill="none" stroke="#2B1E1A" stroke-width="10"/>
</svg>'''


BANNER = {
    'en': ('Knots', 'Untangle Rope Puzzle'),
    'ru': ('Узелки', 'Распутай верёвки'),
}


def banner_svg(lang):
    """Баннер 1024×500: золотой фон с лучами, слева верёвки из иконки, справа название."""
    ropes = base64.b64encode(open(os.path.join(ROOT, 'assets', 'icon', 'icon-ropes.png'), 'rb').read()).decode()
    title, sub = BANNER[lang]
    bw, bh, side = 1024, 500, 1024
    oy = (side - bh) / 2
    out = []
    for i in range(20):
        a0 = math.radians(i * 18)
        a1 = math.radians(i * 18 + 9)
        cx, cy = 260, oy + 250
        out.append(f'<path d="M{cx} {cy} L{cx + 1600 * math.cos(a0):.0f} {cy + 1600 * math.sin(a0):.0f} L{cx + 1600 * math.cos(a1):.0f} {cy + 1600 * math.sin(a1):.0f} Z"/>')
    font = "ui-rounded, 'SF Pro Rounded', 'Arial Rounded MT Bold', sans-serif"
    fs = 120 if len(title) <= 6 else 104
    return f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{side}" height="{side}" viewBox="0 0 {side} {side}">
<defs><radialGradient id="g" cx="25%" cy="50%" r="85%"><stop offset="0" stop-color="#FFF0A8"/><stop offset="0.5" stop-color="#FFC83D"/><stop offset="1" stop-color="#F28A12"/></radialGradient>
<clipPath id="b"><rect x="0" y="{oy}" width="{bw}" height="{bh}"/></clipPath></defs>
<g clip-path="url(#b)">
<rect x="0" y="{oy}" width="{bw}" height="{bh}" fill="url(#g)"/>
<g fill="#FFFFFF" opacity="0.14">{''.join(out)}</g>
<image x="40" y="{oy + 30}" width="440" height="440" xlink:href="data:image/png;base64,{ropes}"/>
<text x="745" y="{oy + 255}" text-anchor="middle" font-size="{fs}" font-family="{font}" font-weight="900" fill="#FF8A2F" stroke="#2B1E1A" stroke-width="22" stroke-linejoin="round" paint-order="stroke">{title}</text>
<text x="745" y="{oy + 340}" text-anchor="middle" font-size="40" font-family="{font}" font-weight="900" fill="#FFFFFF" stroke="#2B1E1A" stroke-width="10" stroke-linejoin="round" paint-order="stroke">{sub}</text>
</g></svg>'''


def main():
    tmp = tempfile.mkdtemp()
    for lang, caps in CAPTIONS.items():
        os.makedirs(os.path.join(OUT, lang), exist_ok=True)
        for i, cap in enumerate(caps, 1):
            raw = os.path.join(RAW, f'shot-{lang}-{i}.png')
            if not os.path.exists(raw):
                print('нет кадра', raw)
                continue
            name = f'{lang}-{i}'
            p = os.path.join(tmp, name + '.svg')
            open(p, 'w').write(svg(raw, cap))
            subprocess.run(['qlmanage', '-t', '-s', str(H), '-o', tmp, p], capture_output=True)
            dst = os.path.join(OUT, lang, f'{i}.png')
            shutil.copy(os.path.join(tmp, name + '.svg.png'), dst)
            # QuickLook рисует только квадрат — макет лежит в его середине, вырезаем 1080×1920
            subprocess.run(['sips', '--cropToHeightWidth', str(H), str(W), dst], capture_output=True)
    # баннеры 1024×500
    os.makedirs(os.path.join(OUT, 'banners'), exist_ok=True)
    for lang in BANNER:
        p = os.path.join(tmp, f'banner-{lang}.svg')
        open(p, 'w').write(banner_svg(lang))
        subprocess.run(['qlmanage', '-t', '-s', '1024', '-o', tmp, p], capture_output=True)
        dst = os.path.join(OUT, 'banners', f'feature-{lang}.png')
        shutil.copy(p + '.png', dst)
        subprocess.run(['sips', '--cropToHeightWidth', '500', '1024', dst], capture_output=True)
    shutil.rmtree(tmp)
    print('готово:', OUT)


if __name__ == '__main__':
    main()
