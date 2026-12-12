#!/usr/bin/env python3
"""Gera assets/banner-dinastia.png (arte própria, sem imagem externa)."""
from PIL import Image, ImageDraw, ImageFont
import math, os

W, H = 1200, 360
img = Image.new("RGB", (W, H), (10, 10, 10))
px = img.load()
# Gradiente diagonal preto -> dourado escuro -> preto, com brilho central.
for y in range(H):
    for x in range(W):
        t = x / W
        glow = math.exp(-((t - 0.5) ** 2) / 0.08) * math.exp(-(((y / H) - 0.5) ** 2) / 0.5)
        r = int(12 + 90 * glow + 18 * t)
        g = int(10 + 66 * glow + 12 * t)
        b = int(8 + 14 * glow)
        px[x, y] = (min(r, 255), min(g, 255), min(b, 255))
d = ImageDraw.Draw(img, "RGBA")
GOLD = (201, 162, 39)
GOLD_LIGHT = (240, 214, 130)
CRIMSON = (139, 0, 0)
# Moldura dupla dourada + linha carmesim.
d.rectangle([18, 18, W - 19, H - 19], outline=GOLD + (255,), width=3)
d.rectangle([30, 30, W - 31, H - 31], outline=GOLD + (110,), width=1)
d.line([30, H - 34, W - 31, H - 34], fill=CRIMSON + (255,), width=4)
# Losangos decorativos nos cantos.
for cx, cy in [(70, 70), (W - 70, 70), (70, H - 70), (W - 70, H - 70)]:
    d.polygon([(cx, cy - 16), (cx + 16, cy), (cx, cy + 16), (cx - 16, cy)], outline=GOLD_LIGHT + (255,), width=2)
    d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=GOLD_LIGHT + (255,))

def font(name, size):
    for base in ("/usr/share/fonts/truetype/dejavu/", "/usr/share/fonts/truetype/noto/"):
        p = base + name
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def centered(text, y, f, fill, spacing=0):
    if spacing:
        widths = [d.textlength(ch, font=f) for ch in text]
        total = sum(widths) + spacing * (len(text) - 1)
        x = (W - total) / 2
        for ch, w in zip(text, widths):
            d.text((x, y), ch, font=f, fill=fill)
            x += w + spacing
    else:
        w = d.textlength(text, font=f)
        d.text(((W - w) / 2, y), text, font=f, fill=fill)

centered("DINASTIA CARMESIM", 108, font("DejaVuSerif-Bold.ttf", 76), GOLD_LIGHT, spacing=6)
# Divisória com losango central.
d.line([330, 218, 565, 218], fill=GOLD + (255,), width=2)
d.line([635, 218, 870, 218], fill=GOLD + (255,), width=2)
d.polygon([(600, 204), (614, 218), (600, 232), (586, 218)], fill=CRIMSON + (255,), outline=GOLD_LIGHT + (255,))
centered("IGRIS · CENTRAL DE COMANDO", 244, font("DejaVuSans-Bold.ttf", 30), (235, 225, 200), spacing=8)
out = os.path.join(os.path.dirname(__file__), "..", "assets", "banner-dinastia.png")
img.save(out, optimize=True)
print(out, img.size, os.path.getsize(out))
