#!/usr/bin/env python3
"""Worst-case label contrast for the liquid-glass header (src/glass/glass.css).

The glass sits over whatever scrolls under it, so its tint must guarantee label contrast over
the worst possible backdrop, not the typical one. Browsers composite in sRGB space, so this
does too: composite = film over (tint at alpha over backdrop).

For each theme and each tint the header can take (sunset-sky.css --header-background per
section), it reports:
  * the contrast of the label ink over the glass when the backdrop is the page's most
    extreme colour (darkest in light theme, lightest in dark theme), and
  * the same over pure black / pure white (a bound for anything, e.g. a future image).

The tint alphas below are the ones glass.css uses for the band the labels sit in; change
both together. Usage: python3 tools/assets/liquid-glass/glass_contrast.py
"""

def lin(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def lum(rgb):
    r, g, b = (lin(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def hex_rgb(value):
    value = value.lstrip('#')
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def over(top, alpha, bottom):
    return tuple(alpha * t + (1 - alpha) * b for t, b in zip(top, bottom))


# Every opaque colour the home page paints (index.css, sunset-sky.css), per theme.
PAGE = {
    'light': ['#f6f5f1', '#ffffff', '#eeece6', '#e1ded5', '#15171c', '#3b414d', '#5b6578', '#2b4bc4',
              '#0a6857', '#b3412a', '#8c5b06', '#f1e9df', '#eae1da', '#e5ded7', '#fff6d8', '#f7cb8d',
              '#e7a480', '#fff8e9'],
    'dark': ['#0c0d10', '#15171c', '#1c1f26', '#272b33', '#f2f1ec', '#c9ccd3', '#9aa1ae', '#8ea6ff',
             '#5ed3ba', '#ff8a70', '#e8b75a', '#101626', '#141c30', '#151d31', '#101521', '#0b101a',
             '#080b12', '#191c2a', '#212436', '#282d40', '#41465a', '#d1d4df', '#b4bbcf', '#a3b4ff',
             '#72dec5', '#ff9b82', '#fffbec', '#e4ebfa', '#bccdea', '#eaf3ff'],
}

# Label ink, tints (--header-background per section) and the glass recipe from glass.css.
THEMES = {
    'light': {
        'ink': '#15171c',
        'tints': ['#f6f5f1', '#f1e9df', '#eae1da', '#e5ded7'],
        'alpha': 0.54,              # tint alpha in the band the labels sit in (rim: 0.22)
        'film': ('#ffffff', 0.10),  # #257: a 10% white film
        'lens': ('#ffffff', 0.55),  # the active-section bead lightens the glass
    },
    'dark': {
        'ink': '#f2f1ec',
        'tints': ['#101626', '#141c30', '#151d31', '#101521', '#0b101a', '#080b12', '#0c0d10', '#191c2a'],
        'alpha': 0.70,              # rim: 0.38
        'film': ('#ffffff', 0.04),  # the film, dimmed for the dark glass
        'lens': (None, 0.5),        # the bead deepens the glass with the tint again
    },
}


def glass(theme, tint, backdrop):
    spec = THEMES[theme]
    film, film_alpha = spec['film']
    return over(hex_rgb(film), film_alpha, over(hex_rgb(tint), spec['alpha'], backdrop))


def main():
    for theme, spec in THEMES.items():
        ink = hex_rgb(spec['ink'])
        page = [hex_rgb(c) for c in PAGE[theme]]
        # The most dangerous backdrop is the one closest to the ink.
        worst_page = min(page, key=lambda c: contrast(ink, c))
        bound = (0, 0, 0) if theme == 'light' else (255, 255, 255)
        print(f'{theme}: ink {spec["ink"]}, tint alpha {spec["alpha"]}, film {spec["film"][1]}')
        lens_colour, lens_alpha = spec['lens']
        for tint in spec['tints']:
            page_case = contrast(ink, glass(theme, tint, worst_page))
            hard = glass(theme, tint, bound)
            hard_case = contrast(ink, hard)
            on_lens = contrast(ink, over(hex_rgb(lens_colour or tint), lens_alpha, hard))
            print(f'  tint {tint}: worst page colour {"#%02x%02x%02x" % worst_page} -> {page_case:.2f}:1 · '
                  f'pure {"black" if theme == "light" else "white"} -> {hard_case:.2f}:1 · '
                  f'active bead over pure {"black" if theme == "light" else "white"} -> {on_lens:.2f}:1')


if __name__ == '__main__':
    main()
