"""Draws a review sheet of one picture module. Run from scripts/art: python3 sheet.py pictures_a 24 out.png"""
import sys
from PIL import Image, ImageDraw
sys.path.insert(0, sys.path[0])
from pixelart import preview
import importlib
mod = importlib.import_module(sys.argv[1]); size = int(sys.argv[2]); out = sys.argv[3]
tiles = []
for key, name, hi, fn in mod.ORDER:
    rows = fn().render(size)
    im = preview(rows, 8)
    t = Image.new('RGB', (size * 8 + 10, size * 8 + 24), (253, 246, 236)); t.paste(im, (5, 18))
    ImageDraw.Draw(t).text((5, 3), f'{key} {len(rows[0])}x{len(rows)}', fill=(0, 0, 0))
    tiles.append(t)
cols = 6
w, h = tiles[0].size
sheet = Image.new('RGB', (w * cols, h * ((len(tiles) + cols - 1) // cols)), (253, 246, 236))
for i, t in enumerate(tiles): sheet.paste(t, ((i % cols) * w, (i // cols) * h))
sheet.save(out)
