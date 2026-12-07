"""Tiny vector-to-pixel renderer for Holi Flow pictures.

A picture is drawn with simple shapes on a 100x100 canvas, in palette keys
(M P S Y G I B R K D F W O V L). It is rendered large, then every cell of the
target grid takes the key that covers most of it, so flat areas stay flat and the
same drawing works at any size (20x20 up to 32x32)."""
from collections import Counter
from PIL import Image, ImageDraw

KEYS = 'MPSYGIBRKDFWOVL'
HEX = {'M': '#e0218a', 'P': '#ff6bcc', 'S': '#f1a305', 'Y': '#ffe111', 'G': '#30ab5f', 'I': '#052884', 'B': '#5dc3ff',
       'R': '#b90d1b', 'K': '#8e654f', 'D': '#33313b', 'F': '#fffad6', 'W': '#ddecf8', 'O': '#e06f1c', 'V': '#8a45d9', 'L': '#9dd67f'}
U = 8  # render pixels per canvas unit


class Pic:
    def __init__(self):
        self.im = Image.new('L', (100 * U, 100 * U), 0)
        self.d = ImageDraw.Draw(self.im)

    @staticmethod
    def v(k):
        return KEYS.index(k) + 1

    def _p(self, pts):
        return [(x * U, y * U) for x, y in pts]

    def ell(self, cx, cy, rx, ry, k):
        self.d.ellipse([(cx - rx) * U, (cy - ry) * U, (cx + rx) * U, (cy + ry) * U], fill=self.v(k)); return self

    def circ(self, cx, cy, r, k):
        return self.ell(cx, cy, r, r, k)

    def rect(self, x0, y0, x1, y1, k, r=0):
        box = [x0 * U, y0 * U, x1 * U, y1 * U]
        if r: self.d.rounded_rectangle(box, r * U, fill=self.v(k))
        else: self.d.rectangle(box, fill=self.v(k))
        return self

    def poly(self, pts, k):
        self.d.polygon(self._p(pts), fill=self.v(k)); return self

    def line(self, pts, w, k):
        self.d.line(self._p(pts), fill=self.v(k), width=int(w * U), joint='curve')
        for x, y in (pts[0], pts[-1]): self.circ(x, y, w / 2, k)
        return self

    def pie(self, cx, cy, rx, ry, a0, a1, k):
        self.d.pieslice([(cx - rx) * U, (cy - ry) * U, (cx + rx) * U, (cy + ry) * U], a0, a1, fill=self.v(k)); return self

    def chord(self, cx, cy, rx, ry, a0, a1, k):
        self.d.chord([(cx - rx) * U, (cy - ry) * U, (cx + rx) * U, (cy + ry) * U], a0, a1, fill=self.v(k)); return self

    def ring(self, cx, cy, r, w, k):
        self.d.ellipse([(cx - r) * U, (cy - r) * U, (cx + r) * U, (cy + r) * U], outline=self.v(k), width=int(w * U)); return self

    def render(self, size):
        """Rows of keys, longest side = size cells."""
        bbox = self.im.getbbox()
        im = self.im.crop(bbox)
        w, h = im.size
        s = size / max(w, h)
        gw, gh = max(1, round(w * s)), max(1, round(h * s))
        cw, ch = w / gw, h / gh
        px = im.load()
        rows = []
        for gy in range(gh):
            row = ''
            for gx in range(gw):
                x0, x1 = int(gx * cw), max(int(gx * cw) + 1, int((gx + 1) * cw))
                y0, y1 = int(gy * ch), max(int(gy * ch) + 1, int((gy + 1) * ch))
                step = max(1, (x1 - x0) // 8)
                c = Counter(px[x, y] for y in range(y0, y1, step) for x in range(x0, x1, step))
                total = sum(c.values())
                empty = c.pop(0, 0)
                if not c or empty > total * 0.6: row += '.'; continue
                row += KEYS[c.most_common(1)[0][0] - 1]
            rows.append(row)
        return clean(rows)


def clean(rows):
    """A lone cell with no same-colour neighbour takes its most common neighbour."""
    g = [list(r) for r in rows]
    h, w = len(g), len(g[0])
    for y in range(h):
        for x in range(w):
            k = g[y][x]
            if k == '.': continue
            nb = [g[ny][nx] for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if 0 <= nx < w and 0 <= ny < h]
            if k not in nb:
                filled = [n for n in nb if n != '.']
                if len(filled) >= 3: g[y][x] = Counter(filled).most_common(1)[0][0]
    return [''.join(r) for r in g]


def preview(rows, cell=10):
    w, h = len(rows[0]), len(rows)
    out = Image.new('RGB', (w * cell, h * cell), (253, 246, 236))
    d = ImageDraw.Draw(out)
    for y, r in enumerate(rows):
        for x, k in enumerate(r):
            if k != '.':
                d.rectangle([x * cell, y * cell, (x + 1) * cell - 2, (y + 1) * cell - 2], fill=HEX[k])
    return out
