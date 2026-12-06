"""Draws the app icons (same four-colour pixel tile as favicon.svg) into public/icons/.
Run: python3 scripts/make-icons.py"""
from PIL import Image, ImageDraw
import os

BG = (253, 246, 236)
COLS = [(224, 33, 138), (255, 153, 51), (63, 163, 77), (247, 197, 49)]
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')


def tile(size, pad, rounded):
    im = Image.new('RGBA', (size, size), BG + (255,) if not rounded else (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if rounded:
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=size // 4, fill=BG)
    inner = size - 2 * pad
    half = inner // 2
    for i, c in enumerate(COLS):
        x = pad + (i % 2) * half
        y = pad + (i // 2) * half
        d.rectangle([x, y, x + half - 1, y + half - 1], fill=c)
    return im


os.makedirs(OUT, exist_ok=True)
tile(192, 24, True).save(os.path.join(OUT, 'icon-192.png'))
tile(512, 64, True).save(os.path.join(OUT, 'icon-512.png'))
# Maskable: full-bleed background, art inside the central 80% safe zone.
tile(512, 112, False).save(os.path.join(OUT, 'maskable-512.png'))
# iOS home screen: no transparency, iOS rounds the corners itself.
tile(180, 24, False).convert('RGB').save(os.path.join(OUT, 'apple-touch-icon.png'))
