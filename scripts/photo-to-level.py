#!/usr/bin/env python3
"""Turn a photo into a Holi Flow picture (rows of palette keys).

Usage: photo-to-level.py IMAGE --size 28 --colors 5 [--keys MSYGIBRKDFWP] [--bg auto|none] [--method box|mode] [--preview out.png]

Steps: remove a plain background by flood fill from the edges, crop to the subject,
shrink, then map every pixel to the nearest of the best K palette colours (perceptual
distance). Small specks are cleaned up so levels stay playable.

--method box (photos): average each cell, then pick its colour.
--method mode (flat drawings, e.g. CC0 SVG clip art): pick a colour for every source pixel
first, then give each cell its most common colour. Flat areas stay flat and thin outlines
don't smear into brown.
"""
import argparse, json, sys
from collections import Counter, deque
from PIL import Image, ImageFilter

PALETTE = {
  'M': '#e0218a', 'P': '#ff6bcc', 'S': '#f1a305', 'Y': '#ffe111', 'G': '#30ab5f', 'I': '#052884',
  'B': '#5dc3ff', 'R': '#b90d1b', 'K': '#8e654f', 'D': '#33313b', 'F': '#fffad6', 'W': '#ddecf8',
}

def hex2rgb(h): return tuple(int(h[i:i+2], 16) for i in (1, 3, 5))

def lab(rgb):
  def lin(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
  r, g, b = (lin(v) for v in rgb)
  x = (0.4124*r + 0.3576*g + 0.1805*b) / 0.95047
  y = 0.2126*r + 0.7152*g + 0.0722*b
  z = (0.0193*r + 0.1192*g + 0.9505*b) / 1.08883
  f = lambda t: t ** (1/3) if t > 0.008856 else 7.787*t + 16/116
  fx, fy, fz = f(x), f(y), f(z)
  return (116*fy - 16, 500*(fx - fy), 200*(fy - fz))

def dist(a, b): return sum((p - q) ** 2 for p, q in zip(a, b))

def remove_background(img, tol):
  """Flood fill from the border over pixels close to the border colour; returns RGBA."""
  img = img.convert('RGBA')
  w, h = img.size
  px = img.load()
  if any(px[x, y][3] < 128 for x in range(w) for y in (0, h - 1)):
    return img  # already has transparency
  border = [px[x, y][:3] for x in range(w) for y in (0, h - 1)] + [px[x, y][:3] for y in range(h) for x in (0, w - 1)]
  ref = lab(Counter(tuple(c // 16 * 16 for c in p) for p in border).most_common(1)[0][0])
  seen = bytearray(w * h)
  q = deque((x, y) for x in range(w) for y in (0, h - 1))
  q.extend((x, y) for y in range(h) for x in (0, w - 1))
  while q:
    x, y = q.popleft()
    i = y * w + x
    if seen[i]: continue
    seen[i] = 1
    if dist(lab(px[x, y][:3]), ref) > tol: continue
    px[x, y] = (0, 0, 0, 0)
    for nx, ny in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)):
      if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
        q.append((nx, ny))
  return img

def main():
  ap = argparse.ArgumentParser()
  ap.add_argument('image')
  ap.add_argument('--size', type=int, default=28, help='longest side in cells')
  ap.add_argument('--colors', type=int, default=5)
  ap.add_argument('--keys', default=''.join(PALETTE))
  ap.add_argument('--bg', default='auto', choices=['auto', 'none'])
  ap.add_argument('--tol', type=float, default=180.0)
  ap.add_argument('--method', default='box', choices=['box', 'mode'])
  ap.add_argument('--preview')
  a = ap.parse_args()

  img = Image.open(a.image)
  img.thumbnail((400, 400))
  img = remove_background(img, a.tol) if a.bg == 'auto' else img.convert('RGBA')
  bbox = img.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox()
  if bbox: img = img.crop(bbox)
  w, h = img.size
  s = a.size / max(w, h)
  gw, gh = max(1, round(w * s)), max(1, round(h * s))
  small = img.resize((gw, gh), Image.BOX)
  px = small.load()

  cand = {k: lab(hex2rgb(PALETTE[k])) for k in a.keys}
  if a.method == 'mode':
    # Work from a copy 6x the grid size; every sample votes, the palette is picked from them.
    f = 6
    big = img.resize((gw * f, gh * f), Image.NEAREST).load()
    samples = {}
    for y in range(gh * f):
      for x in range(gw * f):
        p = big[x, y]
        if p[3] >= 128: samples.setdefault((x // f, y // f), []).append(p[:3])
    cache = {}
    def lab_c(rgb):
      if rgb not in cache: cache[rgb] = lab(rgb)
      return cache[rgb]
    cells = []
    for (x, y), ps in samples.items():
      if len(ps) * 2 < f * f: continue  # mostly background
      top = Counter(tuple(c // 8 * 8 for c in p) for p in ps).most_common(1)[0][0]
      cells.append((x, y, lab_c(top), [lab_c(tuple(c // 8 * 8 for c in p)) for p in ps]))
  else:
    cells = [(x, y, lab(px[x, y][:3]), None) for y in range(gh) for x in range(gw) if px[x, y][3] >= 128]
  # Greedy palette pick: the subset of K colours that minimises total error.
  chosen = []
  for _ in range(min(a.colors, len(cand))):
    best = min((k for k in cand if k not in chosen),
               key=lambda k: sum(min(dist(c, cand[j]) for j in chosen + [k]) for _, _, c, _ in cells))
    chosen.append(best)
  grid = [['.'] * gw for _ in range(gh)]
  for x, y, c, votes in cells:
    if votes:
      grid[y][x] = Counter(min(chosen, key=lambda k: dist(v, cand[k])) for v in votes).most_common(1)[0][0]
    else:
      grid[y][x] = min(chosen, key=lambda k: dist(c, cand[k]))
  # Clean specks: a cell with no same-colour neighbour takes its most common neighbour.
  for _ in range(2):
    for y in range(gh):
      for x in range(gw):
        k = grid[y][x]
        if k == '.': continue
        nb = [grid[ny][nx] for nx, ny in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)) if 0 <= nx < gw and 0 <= ny < gh]
        if k not in nb:
          filled = [n for n in nb if n != '.']
          if filled: grid[y][x] = Counter(filled).most_common(1)[0][0]
  rows = [''.join(r) for r in grid]
  if a.preview:
    cell = 16
    out = Image.new('RGBA', (gw * cell, gh * cell), (0, 0, 0, 0))
    for y, r in enumerate(rows):
      for x, k in enumerate(r):
        if k != '.':
          out.paste(hex2rgb(PALETTE[k]) + (255,), (x*cell, y*cell, (x+1)*cell - 1, (y+1)*cell - 1))
    out.save(a.preview)
  json.dump({'colors': chosen, 'rows': rows}, sys.stdout, indent=1)
  print()

if __name__ == '__main__':
  main()
