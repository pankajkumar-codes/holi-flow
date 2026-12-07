"""Holi festival pack (season around Holi, see src/core/festivals.ts). Objects, food,
colours and patterns only. The last drawing is the Holi week reward."""
import math
from pixelart import Pic


def gujiya():
    p = Pic()
    p.ell(50, 86, 48, 10, 'W'); p.ell(50, 84, 42, 6, 'F')
    p.chord(50, 74, 44, 56, 180, 360, 'K')
    p.chord(50, 74, 36, 46, 180, 360, 'S')
    p.chord(50, 74, 24, 30, 200, 340, 'Y')
    p.rect(6, 72, 94, 78, 'K')
    for x in (30, 44, 58, 70): p.circ(x, 54, 2.6, 'G')
    p.circ(40, 44, 2.6, 'G'); p.circ(62, 42, 2.6, 'G')
    return p


def thali():
    p = Pic()
    p.circ(50, 50, 46, 'W'); p.ring(50, 50, 46, 3, 'K')
    for (x, y, k) in ((30, 32, 'M'), (70, 32, 'Y'), (30, 68, 'G'), (70, 68, 'B')):
        p.circ(x, y, 15, 'F'); p.ell(x, y + 2, 12, 10, k); p.ell(x, y - 3, 7, 5, k)
    p.circ(50, 50, 8, 'S'); p.circ(50, 50, 3.5, 'R')
    return p


def gubbare():
    p = Pic()
    for x, y, k in ((22, 24, 'M'), (52, 16, 'Y'), (80, 26, 'G'), (34, 58, 'B'), (66, 56, 'S')):
        p.line([(x, y + 14), (50, 96)], 1.6, 'D')
    for x, y, k in ((22, 24, 'M'), (52, 16, 'Y'), (80, 26, 'G'), (34, 58, 'B'), (66, 56, 'S')):
        p.ell(x, y, 14, 16, k); p.poly([(x - 3, y + 15), (x + 3, y + 15), (x, y + 20)], k)
        p.ell(x - 5, y - 6, 3, 4, 'W')
    return p


def holika():
    p = Pic()
    p.poly([(50, 4), (66, 30), (76, 22), (80, 56), (20, 56), (24, 24), (34, 34)], 'R')
    p.poly([(50, 18), (62, 40), (68, 34), (70, 60), (30, 60), (32, 36), (40, 42)], 'S')
    p.poly([(50, 34), (58, 50), (60, 64), (40, 64), (42, 50)], 'Y')
    for a, b in (((10, 86), (90, 62)), ((10, 62), (90, 86)), ((20, 90), (80, 90))):
        p.line([a, b], 9, 'K')
    for x, y in ((14, 64), (86, 64), (14, 86), (86, 86)): p.circ(x, y, 4, 'F')
    for x, y in ((14, 20), (86, 12), (90, 36)): p.circ(x, y, 2.4, 'S')
    return p


def matki():
    p = Pic()
    p.line([(50, 0), (50, 14)], 3, 'D')
    p.line([(14, 2), (86, 2)], 3, 'D')
    p.line([(34, 22), (50, 12), (66, 22)], 2.5, 'D')
    p.circ(50, 60, 32, 'K')
    p.rect(36, 18, 64, 30, 'K', 3); p.rect(32, 16, 68, 22, 'O', 3)
    p.line([(20, 52), (80, 52)], 4, 'Y'); p.line([(19, 64), (81, 64)], 4, 'M')
    for x in (30, 44, 58, 72): p.circ(x, 58, 2.4, 'F')
    p.ell(50, 93, 12, 4, 'F'); p.circ(50, 98, 2.5, 'F')
    return p


def tesu():
    p = Pic()
    p.line([(4, 96), (40, 60), (96, 8)], 6, 'K')
    p.line([(40, 60), (26, 30)], 4, 'K'); p.line([(64, 36), (84, 62)], 4, 'K')
    for x, y in ((24, 22), (88, 68), (90, 10), (56, 24), (12, 40)):
        for a in (-60, -10, 40, 90, 140):
            r = math.radians(a)
            p.ell(x + 9 * math.cos(r), y + 9 * math.sin(r), 6.5, 6.5, 'O')
        p.circ(x, y, 5, 'R')
    for x, y in ((50, 56), (60, 66), (26, 74), (72, 30)): p.ell(x, y, 8, 5, 'G')
    return p


def rangoli():
    p = Pic()
    for i in range(8):
        a = math.radians(i * 45)
        p.circ(50 + 34 * math.cos(a), 50 + 34 * math.sin(a), 11, 'M' if i % 2 else 'S')
    p.circ(50, 50, 32, 'Y')
    for i in range(8):
        a = math.radians(i * 45 + 22.5)
        p.ell(50 + 20 * math.cos(a), 50 + 20 * math.sin(a), 7, 7, 'G')
    p.circ(50, 50, 13, 'B'); p.circ(50, 50, 6, 'I')
    for i in range(8):
        a = math.radians(i * 45)
        p.circ(50 + 34 * math.cos(a), 50 + 34 * math.sin(a), 4, 'F')
    return p


def balti():
    p = Pic()
    p.poly([(20, 44), (80, 44), (72, 96), (28, 96)], 'I')
    p.line([(24, 60), (76, 60)], 3, 'B'); p.line([(26, 80), (74, 80)], 3, 'B')
    p.ell(50, 44, 31, 7, 'B'); p.ell(50, 44, 27, 5, 'M')
    p.d.arc([18 * 8, 14 * 8, 82 * 8, 74 * 8], 200, 340, fill=p.v('D'), width=3 * 8)
    for x, y, r in ((40, 30, 7), (54, 22, 9), (66, 32, 6), (30, 18, 4), (72, 14, 4), (50, 8, 3)): p.circ(x, y, r, 'M')
    return p


def morpankh():
    p = Pic()
    p.line([(50, 98), (50, 30)], 3, 'K')
    for i in range(-5, 6):
        p.line([(50, 92 - abs(i) * 2 - 30), (50 + i * 7, 20 + abs(i) * 3)], 2.2, 'L')
    p.ell(50, 40, 26, 34, 'G')
    p.ell(50, 34, 17, 22, 'Y')
    p.ell(50, 32, 12, 15, 'O')
    p.ell(50, 30, 9, 11, 'B')
    p.ell(50, 30, 5, 7, 'I')
    return p


def tokri():
    p = Pic()
    for x, y, k in ((22, 36, 'M'), (36, 28, 'S'), (50, 24, 'Y'), (64, 28, 'P'), (78, 36, 'R'), (30, 44, 'Y'), (50, 40, 'M'), (70, 44, 'S')):
        for i in range(5):
            a = math.radians(i * 72 - 90)
            p.circ(x + 6 * math.cos(a), y + 6 * math.sin(a), 5, k)
        p.circ(x, y, 3, 'Y' if k != 'Y' else 'S')
    p.d.arc([16 * 8, 4 * 8, 84 * 8, 70 * 8], 190, 350, fill=p.v('K'), width=4 * 8)
    p.poly([(10, 50), (90, 50), (78, 94), (22, 94)], 'K')
    for y in (60, 72, 84): p.line([(16 + (y - 50) * 0.15, y), (84 - (y - 50) * 0.15, y)], 2.5, 'S')
    return p


def thela():
    p = Pic()
    p.rect(6, 50, 94, 70, 'K', 2)
    p.line([(94, 54), (100, 40)], 3, 'K')
    for x, k in ((20, 'M'), (40, 'Y'), (60, 'G'), (80, 'B')):
        p.chord(x, 52, 10, 16, 180, 360, k)
    p.rect(8, 12, 92, 18, 'R'); p.line([(10, 18), (10, 50)], 2.5, 'D'); p.line([(90, 18), (90, 50)], 2.5, 'D')
    for i in range(6): p.chord(14 + i * 14, 18, 7, 6, 0, 180, 'S' if i % 2 else 'R')
    for x in (26, 74):
        p.circ(x, 82, 12, 'D'); p.circ(x, 82, 5, 'W')
    return p


def bansuri():
    p = Pic()
    p.line([(6, 80), (94, 26)], 7, 'K')
    for t in (0.55, 0.64, 0.73, 0.82):
        x, y = 6 + 88 * t, 80 - 54 * t
        p.circ(x, y, 1.8, 'D')
    for t, k in ((0.18, 'R'), (0.24, 'Y')):
        x, y = 6 + 88 * t, 80 - 54 * t
        p.line([(x - 2, y - 5), (x + 2, y + 5)], 2.5, k)
    p.line([(22, 72), (14, 92)], 2, 'M'); p.line([(24, 72), (28, 94)], 2, 'Y')
    p.ell(50, 24, 13, 16, 'G'); p.ell(50, 22, 8, 10, 'B'); p.ell(50, 21, 4, 5, 'I')
    p.line([(50, 40), (52, 56)], 2, 'K')
    return p


def rangbarse():
    p = Pic()
    for i, k in enumerate('MSYGBIVP'):
        a = math.radians(i * 45 - 90)
        r1 = math.radians(i * 45 - 90 - 16); r2 = math.radians(i * 45 - 90 + 16)
        p.poly([(50, 50), (50 + 48 * math.cos(r1), 50 + 48 * math.sin(r1)), (50 + 48 * math.cos(r2), 50 + 48 * math.sin(r2))], k)
        p.circ(50 + 44 * math.cos(a), 50 + 44 * math.sin(a), 8, k)
    p.circ(50, 50, 18, 'F'); p.circ(50, 50, 12, 'Y'); p.circ(50, 50, 5, 'M')
    return p


# key, English name, Hindi name, drawing. The first three keep their old ids, so pictures
# finished in an earlier season stay finished. The last one is the Holi week reward.
ORDER = [
    ('fx-gujiya', 'Gujiya', 'गुजिया', gujiya), ('fx-gulaal-thali', 'Gulaal thali', 'गुलाल की थाली', thali), ('fx-gubbare', 'Gubbare', 'गुब्बारे', gubbare),
    ('fx-holika', 'Holika fire', 'होलिका दहन', holika), ('fx-matki', 'Matki', 'मटकी', matki), ('fx-tesu', 'Tesu flowers', 'टेसू के फूल', tesu),
    ('fx-holi-rangoli', 'Rangoli', 'रंगोली', rangoli), ('fx-balti', 'Rang ki balti', 'रंग की बाल्टी', balti), ('fx-morpankh', 'Mor pankh', 'मोर पंख', morpankh),
    ('fx-tokri', 'Phoolon ki tokri', 'फूलों की टोकरी', tokri), ('fx-thela', 'Rang ka thela', 'रंग का ठेला', thela), ('fx-bansuri', 'Bansuri', 'बांसुरी', bansuri),
    ('fx-rang-barse', 'Rang barse', 'रंग बरसे', rangbarse),
]
