#!/usr/bin/env python3
"""Measure label contrast on the real glass, over the real page (companion to glass_contrast.py).

Scrolls the home page under the header in steps and, at every step, screenshots the pixels
directly behind each nav label (ink hidden, glow off, so only the glass is measured). Reports
the worst pixel and the 1st percentile against the label ink, per theme and glass mode.

Needs Python Playwright and a running preview:
  npm run build && npx vite preview --port 4175 --strictPort
  python3 tools/assets/liquid-glass/measure_contrast.py [http://localhost:4175/]

The sandbox this was written in reports hardwareConcurrency = 2, which the header treats as a
limited device (frosted glass); 'refract' runs override it to 8 to measure the Chromium lens.
"""

import io
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4175/'
INK = {'light': (0x15, 0x17, 0x1C), 'dark': (0xF2, 0xF1, 0xEC)}
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
HIDE_INK = '.lg-link{color:transparent!important;text-shadow:none!important}.lg-link svg{visibility:hidden}'


def lum(rgb):
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (lin(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def run(theme, mode):
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, user_agent=UA)
        boost = "Object.defineProperty(Navigator.prototype,'hardwareConcurrency',{get:()=>8});" if mode == 'refract' else ''
        ctx.add_init_script(boost + f"localStorage.setItem('theme','{theme}');sessionStorage.setItem('aj-preloader-liquid-glass','1');")
        page = ctx.new_page()
        page.goto(URL, wait_until='load')
        page.wait_for_timeout(900)
        page.add_style_tag(content=HIDE_INK)
        assert page.evaluate("document.querySelector('.lg-header').dataset.glass") == mode
        height = page.evaluate('document.documentElement.scrollHeight - innerHeight')
        values = []
        worst = (99, None)
        for y in range(0, height, 45):
            page.evaluate(f'window.scrollTo(0,{y})')
            page.wait_for_timeout(120)
            ink = INK[theme]
            boxes = page.evaluate("""() => [...document.querySelectorAll('.lg-link')].map((a) => {
                const r = a.getBoundingClientRect(); return [r.left + 12, r.top + r.height / 2 - 7, r.width - 24, 14]; })""")
            shot = Image.open(io.BytesIO(page.screenshot(clip={'x': 0, 'y': 0, 'width': 1440, 'height': 80}))).convert('RGB')
            for x, top, w, h in boxes:
                region = shot.crop((round(x), round(top), round(x + w), round(top + h)))
                for pixel in region.get_flattened_data() if hasattr(region, "get_flattened_data") else region.getdata():
                    c = contrast(ink, pixel)
                    values.append(c)
                    if c < worst[0]:
                        worst = (c, y)
        browser.close()
    values.sort()
    p1 = values[len(values) // 100]
    print(f'{theme:5} {mode:7}: worst pixel {worst[0]:.2f}:1 (scroll {worst[1]} px) · 1st percentile {p1:.2f}:1 · {len(values)} px sampled')


if __name__ == '__main__':
    for theme in ('light', 'dark'):
        for mode in ('refract', 'frost'):
            run(theme, mode)
