import math
from pixelart import Pic

# ---- Kochi ----

def nariyal():
    p = Pic()
    p.circ(40, 58, 30, 'K'); p.circ(40, 58, 22, 'D')
    p.circ(40, 58, 18, 'F'); p.circ(40, 58, 11, 'W')
    p.circ(74, 40, 24, 'G'); p.circ(70, 36, 6, 'L')
    p.line([(80, 18), (86, 8)], 4, 'K')
    return p

def palm():
    p = Pic()
    p.rect(0, 84, 100, 100, 'S'); p.chord(50, 100, 60, 14, 180, 360, 'Y')
    p.line([(52, 90), (50, 60), (44, 30)], 7, 'K')
    for y in (80, 70, 60, 50, 40): p.line([(46 + (90 - y) * 0.1, y), (56 - (90 - y) * 0.12, y)], 1.5, 'D')
    for ang in (200, 235, 270, 305, 340, 160):
        a = math.radians(ang)
        p.line([(44, 28), (44 + 26 * math.cos(a), 28 + 14 * math.sin(a) - 4), (44 + 40 * math.cos(a), 30 + 20 * abs(math.sin(a)) + 6)], 6, 'G')
    for x, y in ((40, 32), (48, 33), (44, 37)): p.circ(x, y, 4.5, 'K')
    return p

def cheenavala():
    p = Pic()
    p.circ(82, 18, 10, 'Y')
    p.rect(0, 74, 100, 100, 'I')
    p.line([(8, 74), (50, 14)], 5, 'K'); p.line([(92, 74), (50, 14)], 5, 'K')
    p.line([(50, 14), (50, 80)], 4, 'K')
    p.poly([(12, 48), (88, 48), (50, 84)], 'W')
    for x in range(14, 88, 8): p.line([(x, 48), (50, 84)], 1.6, 'D')
    p.line([(12, 48), (88, 48)], 3, 'D')
    p.rect(2, 80, 98, 86, 'K')
    return p

def kathakali():
    p = Pic()
    p.ell(50, 44, 44, 40, 'Y'); p.ell(50, 44, 38, 34, 'R')
    for a in range(200, 345, 18):
        r = math.radians(a); p.circ(50 + 40 * math.cos(r), 44 + 36 * math.sin(r), 4, 'W')
    p.ell(50, 58, 30, 34, 'F')
    p.ell(50, 60, 24, 28, 'G')
    p.line([(30, 50), (44, 46)], 3, 'D'); p.line([(56, 46), (70, 50)], 3, 'D')
    p.circ(38, 54, 4, 'W'); p.circ(62, 54, 4, 'W'); p.circ(38, 54, 2, 'R'); p.circ(62, 54, 2, 'R')
    p.rect(46, 34, 54, 42, 'Y'); p.ell(50, 76, 10, 5, 'R')
    p.chord(50, 90, 28, 10, 0, 180, 'F')
    return p

def kekda():
    p = Pic()
    for s in (-1, 1):
        for i in range(3):
            y = 58 + i * 8
            p.line([(50 + s * 20, y), (50 + s * 36, y + 4), (50 + s * 42, y + 14)], 3.5, 'R')
        p.line([(50 + s * 18, 46), (50 + s * 30, 30), (50 + s * 30, 22)], 5, 'R')
        p.pie(50 + s * 30, 18, 11, 11, 200 if s < 0 else -20, 340 if s < 0 else 160, 'R')
    p.ell(50, 58, 26, 17, 'R'); p.ell(50, 54, 18, 9, 'O')
    for s in (-1, 1): p.line([(50 + s * 6, 44), (50 + s * 8, 34)], 2, 'R'); p.circ(50 + s * 8, 33, 3.4, 'W'); p.circ(50 + s * 8, 33, 1.6, 'D')
    return p

def machhli():
    p = Pic()
    p.ell(46, 50, 34, 20, 'B')
    p.poly([(76, 50), (98, 30), (94, 50), (98, 70)], 'I')
    p.poly([(38, 32), (60, 22), (62, 34)], 'I')
    p.chord(46, 52, 34, 18, 0, 180, 'W')
    for x in (40, 52, 64): p.chord(x, 50, 7, 12, 270, 450, 'I')
    p.circ(22, 44, 5, 'W'); p.circ(21, 44, 2.6, 'D')
    p.line([(13, 54), (20, 56)], 2, 'D')
    return p

def kela():
    p = Pic()
    for i, dy in enumerate((0, 10, 20)):
        p.line([(20, 30 + dy), (40, 56 + dy), (66, 64 + dy), (88, 56 + dy)], 11, 'Y' if i != 1 else 'Y')
        p.line([(28, 44 + dy), (44, 62 + dy), (66, 69 + dy)], 2, 'S')
    p.line([(14, 24), (22, 32)], 7, 'K'); p.circ(12, 22, 4, 'G')
    for dy in (0, 10, 20): p.circ(90, 56 + dy, 3, 'K')
    return p

def dosa():
    p = Pic()
    p.ell(50, 74, 48, 14, 'W'); p.ell(50, 72, 42, 10, 'F')
    p.poly([(6, 64), (94, 64), (78, 30), (22, 30)], 'S')
    p.ell(50, 30, 28, 8, 'O'); p.line([(20, 48), (80, 48)], 2.5, 'O')
    p.circ(14, 82, 8, 'F'); p.circ(86, 82, 8, 'R'); p.circ(50, 88, 7, 'G')
    return p

def gudhal():
    p = Pic()
    for a in range(0, 360, 72):
        r = math.radians(a - 90)
        p.circ(50 + 22 * math.cos(r), 50 + 22 * math.sin(r), 18, 'R')
    p.circ(50, 50, 12, 'M')
    p.line([(50, 50), (70, 24)], 3, 'Y')
    for x, y in ((68, 22), (74, 24), (71, 18)): p.circ(x, y, 2.6, 'Y')
    p.ell(16, 84, 12, 6, 'G'); p.ell(82, 86, 12, 6, 'G')
    return p

def kachhua():
    p = Pic()
    for x, y in ((26, 36), (74, 36), (26, 72), (74, 72)): p.ell(x, y, 10, 7, 'L')
    p.ell(50, 16, 9, 11, 'L'); p.circ(46, 14, 1.6, 'D'); p.circ(54, 14, 1.6, 'D')
    p.poly([(48, 82), (52, 82), (50, 94)], 'L')
    p.ell(50, 54, 28, 32, 'G')
    p.poly([(50, 36), (62, 46), (58, 62), (42, 62), (38, 46)], 'K')
    for x, y in ((34, 40), (66, 40), (34, 68), (66, 68), (50, 78)): p.circ(x, y, 5.5, 'K')
    return p

def shankh():
    p = Pic()
    p.rect(0, 70, 100, 100, 'Y'); p.rect(0, 64, 100, 72, 'B')
    p.poly([(10, 64), (90, 64), (78, 50), (22, 50)], 'R')
    p.poly([(4, 58), (14, 38), (18, 54)], 'R'); p.poly([(96, 58), (86, 42), (82, 54)], 'R')
    p.rect(30, 34, 70, 50, 'M', 3); p.chord(50, 34, 20, 10, 180, 360, 'M')
    p.line([(50, 24), (50, 8)], 3, 'K'); p.poly([(50, 8), (66, 12), (50, 16)], 'S')
    for x in range(26, 78, 8): p.rect(x, 54, x + 4, 60, 'Y')
    return p

def baarish():
    p = Pic()
    for x, y in ((12, 10), (30, 4), (70, 6), (88, 14), (14, 30), (86, 34)): p.line([(x, y), (x - 2, y + 7)], 2.5, 'B')
    p.pie(50, 44, 42, 30, 180, 360, 'M')
    for x in (22, 50, 78): p.chord(x, 44, 14, 6, 0, 180, 'P')
    p.line([(50, 14), (50, 6)], 3, 'D')
    p.line([(50, 44), (50, 84), (58, 92), (66, 84)], 4.5, 'K')
    p.pie(29, 44, 7, 12, 180, 360, 'Y'); p.pie(71, 44, 7, 12, 180, 360, 'Y')
    return p

def anaanas():
    p = Pic()
    for dx, h in ((-14, 30), (-6, 40), (0, 44), (6, 40), (14, 30)): p.poly([(50 + dx - 5, 36), (50 + dx + 5, 36), (50 + dx * 1.5, 36 - h * 0.8)], 'G')
    p.ell(50, 66, 24, 30, 'S')
    for y in range(44, 92, 9):
        for x in range(30, 72, 9):
            xx = x + (4 if (y // 9) % 2 else 0)
            if ((xx - 50) / 22) ** 2 + ((y - 66) / 28) ** 2 < 0.8: p.circ(xx, y, 2.2, 'K')
    return p

def taxi():
    p = Pic()
    p.poly([(26, 30), (70, 30), (82, 48), (16, 48)], 'D')
    p.poly([(30, 34), (48, 34), (48, 46), (24, 46)], 'B'); p.poly([(52, 34), (68, 34), (76, 46), (52, 46)], 'B')
    p.rect(6, 46, 94, 72, 'Y', 6); p.rect(6, 46, 94, 56, 'D', 6); p.rect(6, 52, 94, 56, 'D')
    p.rect(6, 56, 94, 72, 'Y', 4)
    p.rect(40, 22, 58, 30, 'Y', 2)
    for x in (24, 76): p.circ(x, 74, 10, 'D'); p.circ(x, 74, 4, 'W')
    p.rect(88, 58, 96, 64, 'W'); p.rect(4, 58, 10, 64, 'R')
    return p

def local():
    p = Pic()
    p.rect(2, 26, 98, 80, 'R', 4); p.rect(2, 26, 98, 40, 'S', 4); p.rect(2, 36, 98, 40, 'S')
    for x in (12, 32, 62, 82): p.rect(x - 6, 44, x + 6, 56, 'B')
    p.rect(42, 42, 54, 78, 'D')
    p.rect(2, 64, 98, 68, 'Y')
    for x in (16, 30, 70, 84): p.circ(x, 84, 6, 'D')
    p.rect(0, 90, 100, 94, 'K')
    p.line([(20, 26), (30, 12), (40, 26)], 2, 'D'); p.line([(0, 10), (100, 10)], 1.5, 'D')
    return p

def gateway():
    p = Pic()
    p.rect(0, 84, 100, 100, 'B')
    p.rect(14, 30, 86, 86, 'S')
    p.chord(50, 52, 16, 16, 180, 360, 'P'); p.rect(34, 52, 66, 86, 'P')
    for x in (22, 78): p.chord(x, 56, 5, 6, 180, 360, 'K'); p.rect(x - 5, 56, x + 5, 70, 'K')
    p.rect(10, 26, 90, 32, 'O')
    for x in (14, 86): p.rect(x - 6, 10, x + 6, 30, 'S'); p.chord(x, 10, 6, 6, 180, 360, 'O')
    for x in range(26, 78, 9): p.rect(x, 18, x + 5, 26, 'S')
    p.chord(50, 18, 10, 8, 180, 360, 'S')
    return p

def vadapav():
    p = Pic()
    p.ell(50, 74, 40, 16, 'S'); p.ell(50, 66, 40, 10, 'F')
    p.ell(50, 54, 34, 12, 'Y'); p.ell(50, 52, 30, 10, 'S')
    for x, y in ((38, 50), (56, 48), (48, 55), (64, 54)): p.circ(x, y, 2, 'O')
    p.line([(14, 60), (86, 60)], 3, 'G'); p.line([(16, 62), (84, 62)], 2, 'R')
    p.chord(50, 46, 40, 22, 180, 360, 'S'); p.chord(50, 44, 34, 16, 200, 340, 'Y')
    p.line([(80, 20), (90, 10)], 5, 'G'); p.ell(80, 22, 4, 6, 'G')
    return p

def dabba():
    p = Pic()
    p.line([(30, 20), (30, 8), (70, 8), (70, 20)], 3.5, 'W')
    for y, k in ((20, 'W'), (42, 'W'), (64, 'W')):
        p.rect(24, y, 76, y + 20, k, 4); p.rect(24, y + 16, 76, y + 20, 'D')
    for y in (28, 50, 72): p.rect(26, y, 74, y + 3, 'B')
    p.rect(20, 84, 80, 92, 'M', 3)
    p.ell(50, 90, 36, 6, 'R')
    return p

def doubledecker():
    p = Pic()
    p.rect(8, 16, 92, 82, 'R', 6)
    for x in range(16, 88, 15): p.rect(x, 22, x + 10, 34, 'W'); p.rect(x, 48, x + 10, 60, 'W')
    p.rect(8, 40, 92, 44, 'F')
    p.rect(78, 48, 90, 76, 'D'); p.rect(10, 66, 74, 70, 'Y')
    for x in (26, 74): p.circ(x, 84, 9, 'D'); p.circ(x, 84, 3.5, 'W')
    p.rect(10, 18, 40, 20, 'S')
    return p

def clapper():
    p = Pic()
    p.rect(12, 40, 88, 90, 'D', 3)
    p.rect(18, 50, 82, 58, 'W'); p.rect(18, 64, 60, 70, 'W'); p.rect(18, 76, 50, 82, 'W')
    p.poly([(10, 36), (88, 20), (90, 30), (12, 46)], 'D')
    for i in range(5): p.poly([(14 + i * 15, 35 - i * 3), (22 + i * 15, 33.5 - i * 3), (26 + i * 15, 42 - i * 3), (18 + i * 15, 43.5 - i * 3)], 'W')
    p.circ(14, 40, 4, 'Y')
    return p

def kulfi():
    p = Pic()
    p.line([(50, 70), (50, 96)], 7, 'K')
    p.poly([(26, 18), (74, 18), (64, 78), (36, 78)], 'F')
    p.chord(50, 18, 24, 14, 180, 360, 'P')
    p.poly([(26, 18), (74, 18), (71, 34), (29, 34)], 'P')
    for x, y, k in ((40, 46, 'G'), (58, 52, 'G'), (48, 62, 'S'), (56, 42, 'S'), (44, 70, 'G'), (62, 66, 'S')): p.circ(x, y, 3, k)
    return p

def bhutta():
    p = Pic()
    p.poly([(30, 96), (50, 60), (24, 68)], 'G'); p.poly([(70, 96), (50, 60), (76, 66)], 'L')
    p.ell(50, 44, 17, 36, 'Y')
    for y in range(14, 78, 7):
        for x in range(38, 64, 7):
            if ((x + 2 - 50) / 16) ** 2 + ((y + 2 - 44) / 34) ** 2 < 0.9: p.circ(x + 2, y + 2, 2.4, 'S')
    p.ell(46, 30, 5, 14, 'D'); p.ell(54, 52, 4, 10, 'D')
    p.circ(50, 8, 3, 'K')
    return p

def panipuri():
    p = Pic()
    p.ell(50, 74, 46, 16, 'W'); p.ell(50, 72, 40, 11, 'B')
    for x, y in ((28, 54), (50, 50), (72, 54), (39, 34), (61, 34)):
        p.circ(x, y, 12, 'S'); p.ell(x, y - 4, 6, 4, 'K')
    p.circ(86, 30, 10, 'G'); p.ell(86, 30, 7, 6, 'L')
    return p

def sealink():
    p = Pic()
    p.rect(0, 0, 100, 60, 'B'); p.rect(0, 0, 100, 20, 'P')
    p.rect(0, 70, 100, 100, 'I')
    p.line([(8, 78), (24, 78)], 2, 'W'); p.line([(66, 88), (86, 88)], 2, 'W')
    for x in (34, 66):
        p.poly([(x - 6, 66), (x + 6, 66), (x + 2, 12), (x - 2, 12)], 'W')
        for dx in (-30, -20, -10, 10, 20, 30): p.line([(x, 18), (x + dx, 62)], 1.3, 'D')
    p.rect(0, 62, 100, 70, 'D')
    p.circ(80, 30, 6, 'Y')
    return p

def scooter():
    p = Pic()
    p.circ(22, 76, 12, 'D'); p.circ(22, 76, 5, 'W'); p.circ(80, 76, 12, 'D'); p.circ(80, 76, 5, 'W')
    p.poly([(56, 74), (92, 74), (90, 54), (70, 44), (60, 50)], 'G')
    p.poly([(18, 64), (40, 74), (60, 74), (58, 60), (30, 56)], 'G')
    p.line([(30, 56), (22, 24)], 5, 'G'); p.line([(14, 22), (30, 22)], 4, 'D')
    p.circ(24, 32, 5, 'Y')
    p.rect(60, 40, 86, 46, 'K', 3)
    return p

def jalebi():
    p = Pic()
    p.ell(50, 78, 46, 14, 'W')
    for cx, cy in ((34, 52), (64, 50), (50, 66)):
        p.d.arc([(cx - 15) * 8, (cy - 15) * 8, (cx + 15) * 8, (cy + 15) * 8], 0, 330, fill=p.v('O'), width=7 * 8)
        p.d.arc([(cx - 7) * 8, (cy - 7) * 8, (cx + 7) * 8, (cy + 7) * 8], 90, 400, fill=p.v('S'), width=6 * 8)
    return p

def kettle():
    p = Pic()
    p.ell(50, 60, 30, 26, 'W'); p.rect(20, 56, 80, 82, 'W', 8)
    p.ell(50, 34, 16, 6, 'W'); p.circ(50, 27, 4, 'D')
    p.poly([(78, 60), (98, 40), (98, 46), (82, 70)], 'W')
    p.d.arc([12 * 8, 40 * 8, 34 * 8, 76 * 8], 90, 270, fill=p.v('D'), width=4 * 8)
    p.rect(20, 66, 80, 72, 'M')
    for x in (88, 94): p.line([(x, 34), (x + 2, 24)], 2, 'W')
    p.ell(50, 86, 34, 5, 'K')
    return p

# ---- Kutch ----

def rann():
    p = Pic()
    p.rect(0, 0, 100, 62, 'I')
    for x, y in ((12, 12), (30, 30), (86, 10), (70, 40), (20, 48), (92, 52)): p.circ(x, y, 1.8, 'Y')
    p.circ(56, 26, 16, 'F'); p.circ(62, 22, 4, 'W'); p.circ(50, 32, 3, 'W')
    p.rect(0, 62, 100, 100, 'W')
    for y in (70, 82, 94): p.line([(0, y), (30, y + 4), (60, y - 2), (100, y + 3)], 1.5, 'B')
    return p

def flamingo():
    p = Pic()
    p.line([(50, 64), (50, 96)], 2.5, 'M'); p.line([(50, 78), (62, 70)], 2.5, 'M')
    p.ell(46, 54, 22, 13, 'P'); p.chord(46, 52, 20, 11, 270, 450, 'M')
    p.line([(28, 52), (24, 34), (30, 18), (38, 16)], 5.5, 'P')
    p.circ(38, 16, 6, 'P'); p.poly([(42, 14), (52, 20), (44, 24)], 'D'); p.circ(37, 14, 1.4, 'D')
    p.rect(0, 94, 100, 100, 'B')
    return p

def bhunga():
    p = Pic()
    p.rect(14, 46, 86, 92, 'F')
    p.poly([(8, 50), (92, 50), (50, 8)], 'K')
    for y in (20, 32, 44): p.line([(50 - (y - 8), y), (50 + (y - 8), y)], 1.6, 'S')
    p.rect(40, 58, 60, 92, 'R'); p.chord(50, 60, 10, 8, 180, 360, 'R')
    p.rect(14, 74, 86, 80, 'M')
    for x in range(18, 86, 8): p.poly([(x, 80), (x + 4, 86), (x + 8, 80)], 'Y')
    for x in (22, 78): p.circ(x, 62, 4, 'B')
    return p

def chakki():
    p = Pic()
    p.rect(0, 0, 100, 86, 'B')
    p.rect(0, 86, 100, 100, 'S')
    p.poly([(43, 90), (57, 90), (53, 36), (47, 36)], 'W')
    for ang in (90, 210, 330):
        a = math.radians(ang)
        p.line([(50, 34), (50 + 34 * math.cos(a), 34 - 34 * math.sin(a))], 6, 'W')
    p.circ(50, 34, 5, 'D')
    p.circ(86, 12, 7, 'Y')
    return p

def dandiya():
    p = Pic()
    for x0, k in ((20, 'M'), (60, 'G')):
        p.line([(x0, 90), (x0 + 22, 10)], 7, k)
        for t in (0.25, 0.5, 0.75): p.circ(x0 + 22 * t, 90 - 80 * t, 4.5, 'Y')
        p.circ(x0 + 22, 8, 4, 'S'); p.circ(x0, 92, 4, 'S')
    p.circ(50, 46, 5, 'W'); p.circ(50, 46, 2, 'B')
    return p

def matka():
    p = Pic()
    p.ell(50, 60, 38, 32, 'O')
    p.rect(34, 20, 66, 34, 'O'); p.ell(50, 20, 18, 5, 'R')
    p.line([(16, 54), (84, 54)], 3, 'W')
    for x in range(20, 84, 10): p.poly([(x, 58), (x + 5, 68), (x + 10, 58)], 'W')
    p.line([(18, 76), (82, 76)], 3, 'Y')
    p.ell(50, 92, 22, 4, 'K')
    return p

def ghudkhar():
    p = Pic()
    for x in (28, 36, 62, 70): p.line([(x, 56), (x, 92)], 4.5, 'K')
    p.ell(48, 50, 28, 14, 'K'); p.chord(48, 54, 26, 10, 0, 180, 'F')
    p.line([(70, 44), (80, 26)], 10, 'K'); p.ell(86, 24, 10, 7, 'K'); p.ell(92, 28, 5, 4, 'F')
    p.poly([(76, 18), (78, 4), (82, 16)], 'K'); p.poly([(82, 18), (88, 6), (88, 20)], 'K')
    p.line([(64, 34), (78, 20)], 2.5, 'D')
    p.line([(20, 44), (14, 60)], 2.5, 'D'); p.circ(85, 22, 1.4, 'D')
    return p

def chhakda():
    p = Pic()
    p.rect(10, 34, 70, 64, 'M', 3); p.rect(10, 26, 70, 34, 'Y')
    for x in range(14, 70, 10): p.rect(x, 40, x + 6, 50, 'W')
    p.rect(70, 44, 88, 64, 'G', 3); p.rect(74, 48, 84, 56, 'B')
    p.line([(88, 60), (98, 58)], 2, 'D')
    for x in (24, 60, 84): p.circ(x, 70, 9, 'D'); p.circ(x, 70, 3.5, 'Y')
    p.rect(8, 56, 70, 60, 'S')
    return p

def dhol():
    p = Pic()
    p.ell(16, 50, 10, 30, 'F'); p.ell(84, 50, 10, 30, 'F')
    p.rect(16, 20, 84, 80, 'R')
    for i in range(7):
        x = 18 + i * 11
        p.line([(x, 22), (x + 10, 78)], 1.5, 'Y'); p.line([(x + 10, 22), (x, 78)], 1.5, 'Y')
    p.rect(16, 20, 84, 26, 'S'); p.rect(16, 74, 84, 80, 'S')
    p.ell(84, 50, 10, 30, 'F'); p.ring(84, 50, 9, 2, 'K')
    p.line([(70, 8), (92, 40)], 3, 'K'); p.circ(93, 42, 3, 'K')
    return p

def tabla():
    p = Pic()
    p.poly([(14, 40), (46, 40), (42, 88), (18, 88)], 'K'); p.ell(30, 40, 16, 6, 'F'); p.circ(30, 40, 4, 'D')
    for x in range(16, 46, 6): p.line([(x, 42), (x + 2, 86)], 1.4, 'F')
    p.ell(70, 64, 22, 26, 'W'); p.ell(70, 42, 20, 6, 'F'); p.circ(70, 42, 5, 'D')
    p.rect(48, 84, 92, 92, 'M', 3); p.rect(10, 86, 50, 94, 'M', 3)
    return p

def pichkari():
    p = Pic()
    for i, k in enumerate('MSYGB'):
        p.line([(76, 30), (86, 20 + i * 4), (98, 4 + i * 12)], 6, k)
    p.rect(10, 30, 66, 58, 'S', 8); p.rect(16, 35, 60, 43, 'Y', 3)
    p.poly([(64, 34), (80, 24), (84, 32), (64, 54)], 'K')
    p.rect(0, 38, 12, 50, 'M', 2)
    p.rect(32, 58, 44, 82, 'M', 3)
    return p

def thandai():
    p = Pic()
    p.poly([(18, 20), (82, 20), (72, 92), (28, 92)], 'W')
    p.poly([(21, 28), (79, 28), (70, 88), (30, 88)], 'F')
    for x, y, k in ((36, 24, 'G'), (50, 22, 'S'), (44, 26, 'P'), (62, 25, 'G'), (56, 27, 'S')): p.circ(x, y, 3, k)
    p.line([(64, 2), (56, 60)], 5, 'M')
    p.circ(40, 50, 2.6, 'S'); p.circ(58, 66, 2.6, 'S'); p.circ(46, 78, 2.6, 'G'); p.circ(60, 42, 2.6, 'G')
    return p

def rangkatori():
    p = Pic()
    for (x, y, k) in ((24, 34, 'M'), (60, 26, 'Y'), (82, 52, 'G'), (40, 64, 'B'), (70, 80, 'S')):
        p.chord(x, y + 4, 16, 12, 0, 180, 'K'); p.ell(x, y + 2, 15, 5, 'K')
        p.chord(x, y + 2, 13, 10, 180, 360, k)
    for x, y, k in ((10, 80, 'P'), (14, 90, 'M'), (90, 10, 'B'), (40, 8, 'S')): p.circ(x, y, 3, k)
    return p

def holihai():
    p = Pic()
    for i, k in enumerate('RSYGBIV'):
        p.d.arc([(6 + i * 5) * 8, (20 + i * 5) * 8, (94 - i * 5) * 8, (108 - i * 5) * 8], 180, 360, fill=p.v(k), width=5 * 8)
    for x, y, r, k in ((14, 70, 9, 'M'), (86, 70, 9, 'P'), (50, 50, 8, 'Y'), (30, 84, 6, 'G'), (70, 86, 6, 'S')): p.circ(x, y, r, k)
    return p

ORDER = [
    ('nariyal', 'Nariyal', 'नारियल', nariyal), ('palm', 'Coconut palm', 'नारियल का पेड़', palm), ('cheenavala', 'Fishing nets', 'चीनी जाल', cheenavala),
    ('kathakali', 'Kathakali', 'कथकली', kathakali), ('kekda', 'Kekda', 'केकड़ा', kekda), ('machhli', 'Machhli', 'मछली', machhli), ('kela', 'Kela', 'केला', kela),
    ('dosa', 'Masala dosa', 'मसाला डोसा', dosa), ('gudhal', 'Gudhal', 'गुड़हल', gudhal), ('kachhua', 'Kachhua', 'कछुआ', kachhua), ('shankh', 'Houseboat at dusk', 'शाम की हाउसबोट', shankh),
    ('baarish', 'Monsoon', 'बारिश', baarish), ('anaanas', 'Anaanas', 'अनानास', anaanas),
    ('taxi', 'Kaali-peeli', 'काली-पीली', taxi), ('local', 'Mumbai local', 'मुंबई लोकल', local), ('gateway', 'Gateway', 'गेटवे', gateway), ('vadapav', 'Vada pav', 'वड़ा पाव', vadapav),
    ('dabba', 'Dabba', 'डब्बा', dabba), ('doubledecker', 'Double-decker', 'डबल-डेकर', doubledecker), ('clapper', 'Clapperboard', 'क्लैपरबोर्ड', clapper), ('kulfi', 'Kulfi', 'कुल्फ़ी', kulfi),
    ('bhutta', 'Bhutta', 'भुट्टा', bhutta), ('panipuri', 'Pani puri', 'पानी पूरी', panipuri), ('sealink', 'Sea link', 'सी लिंक', sealink), ('scooter', 'Scooter', 'स्कूटर', scooter),
    ('jalebi', 'Jalebi', 'जलेबी', jalebi), ('kettle', 'Chai kettle', 'चाय की केतली', kettle),
    ('rann', 'White Rann', 'सफ़ेद रण', rann), ('flamingo', 'Flamingo', 'फ्लेमिंगो', flamingo), ('bhunga', 'Bhunga', 'भुंगा', bhunga), ('chakki', 'Pavan chakki', 'पवन चक्की', chakki),
    ('dandiya', 'Dandiya', 'डांडिया', dandiya), ('matka', 'Matka', 'मटका', matka), ('ghudkhar', 'Ghudkhar', 'घुड़खर', ghudkhar), ('chhakda', 'Chhakda', 'छकड़ा', chhakda),
    ('dhol', 'Dhol', 'ढोल', dhol), ('tabla', 'Tabla', 'तबला', tabla), ('pichkari', 'Pichkari', 'पिचकारी', pichkari), ('thandai', 'Thandai', 'ठंडाई', thandai),
    ('rangkatori', 'Rang katori', 'रंग की कटोरी', rangkatori), ('holihai', 'Holi hai!', 'होली है!', holihai),
]
