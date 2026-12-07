"""Renders every drawing in pictures_a/pictures_b to src/levels/drawn.ts at the size its
chapter uses (bigger boards in later chapters). Run: python3 scripts/art/export.py [--sheet out.png]"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pictures_a, pictures_b, pictures_holi
from pixelart import preview
from PIL import Image

# (chapter index, first size, last size) per run of drawings, in level order.
GROUPS = [(0, 20, 21, pictures_a.ORDER[:8]), (1, 22, 24, pictures_a.ORDER[8:]), (2, 24, 26, pictures_b.ORDER[:13]),
          (3, 26, 28, pictures_b.ORDER[13:27]), (4, 28, 32, pictures_b.ORDER[27:])]

out = []
for chapter, s0, s1, items in GROUPS:
    for i, (key, name, hi, fn) in enumerate(items):
        size = round(s0 + (s1 - s0) * i / max(1, len(items) - 1))
        out.append({'id': key, 'name': name, 'hi': hi, 'chapter': chapter, 'rows': fn().render(size)})

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
lines = ["import type { Picture } from '../core/levelgen';", '',
         '/**', ' * Pictures of real things for chapters 1-5, drawn as shapes in scripts/art/pictures_*.py and',
         ' * rendered to pixels by scripts/art/export.py. Generated: edit the drawings, not this file.', ' */',
         'export interface DrawnPicture extends Picture {', '  hi: string;', '  /** Chapter index (0-4) whose levels use it. */', '  chapter: number;', '}', '',
         'export const DRAWN: DrawnPicture[] = [']
for p in out:
    lines.append(f"  {{ id: {json.dumps(p['id'])}, name: {json.dumps(p['name'])}, hi: {json.dumps(p['hi'], ensure_ascii=False)}, chapter: {p['chapter']}, rows: [")
    lines += [f"    '{r}'," for r in p['rows']]
    lines.append('  ] },')
lines.append('];')
open(os.path.join(root, 'src/levels/drawn.ts'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print(len(out), 'pictures', 'sizes', sorted({max(len(p['rows']), len(p['rows'][0])) for p in out}))

# Holi festival pack: 20 to 24 cells, growing through the pack; the reward is the biggest.
holi = []
for i, (key, name, hi, fn) in enumerate(pictures_holi.ORDER):
    last = i == len(pictures_holi.ORDER) - 1
    size = 24 if last else round(20 + 4 * i / (len(pictures_holi.ORDER) - 2))
    holi.append({'id': key, 'name': name, 'hi': hi, 'rows': fn().render(size), 'reward': last})
lines = ["import type { Picture } from '../core/levelgen';", '',
         '/**', ' * The Holi festival pack, drawn in scripts/art/pictures_holi.py and rendered by', ' * scripts/art/export.py. Generated: edit the drawings, not this file.', ' */',
         'export interface FestivalDrawn extends Picture {', '  hi: string;', '  /** The Holi week reward: unlocked by playing on 7 different days of the season. */', '  reward?: boolean;', '}', '',
         'export const HOLI_DRAWN: FestivalDrawn[] = [']
for p in holi:
    extra = ', reward: true' if p['reward'] else ''
    lines.append(f"  {{ id: {json.dumps(p['id'])}, name: {json.dumps(p['name'])}, hi: {json.dumps(p['hi'], ensure_ascii=False)}{extra}, rows: [")
    lines += [f"    '{r}'," for r in p['rows']]
    lines.append('  ] },')
lines.append('];')
open(os.path.join(root, 'src/levels/drawnHoli.ts'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print(len(holi), 'Holi pictures')
