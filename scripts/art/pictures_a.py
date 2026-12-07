from pixelart import Pic

def naav():
    p = Pic()
    p.circ(80, 18, 10, 'Y')
    p.rect(0, 66, 100, 84, 'B')
    p.line([(8, 74), (22, 74)], 2.5, 'W'); p.line([(60, 79), (78, 79)], 2.5, 'W')
    p.line([(32, 36), (32, 58)], 4.5, 'D'); p.line([(68, 36), (68, 58)], 4.5, 'D')
    p.chord(50, 40, 22, 10, 180, 360, 'M'); p.rect(28, 38, 72, 46, 'M')
    p.line([(28, 46), (72, 46)], 3, 'Y')
    p.poly([(4, 54), (96, 54), (84, 70), (16, 70)], 'K')
    p.poly([(9, 57), (91, 57), (89, 61), (11, 61)], 'S')
    return p

def mandir():
    p = Pic()
    p.rect(14, 88, 86, 96, 'W')
    p.rect(24, 56, 76, 89, 'S')
    p.poly([(28, 58), (72, 58), (62, 26), (50, 12), (38, 26)], 'S')
    for y in (34, 44): p.line([(36 - (y - 34) * 0.2, y), (64 + (y - 34) * 0.2, y)], 2.5, 'O')
    p.rect(22, 54, 78, 60, 'R')
    p.chord(50, 74, 8, 8, 180, 360, 'D'); p.rect(42, 74, 58, 89, 'D')
    p.circ(50, 12, 4, 'Y')
    p.line([(50, 12), (50, 1)], 1.5, 'D'); p.poly([(50, 1), (66, 5), (50, 9)], 'M')
    return p

def gaay():
    p = Pic()
    for x in (28, 38, 62, 72): p.rect(x - 3, 55, x + 3, 82, 'W'); p.rect(x - 3, 78, x + 3, 84, 'D')
    p.ell(50, 48, 30, 16, 'W')
    p.ell(38, 44, 9, 7, 'K'); p.ell(60, 52, 7, 5, 'K')
    p.line([(20, 42), (12, 62)], 2.5, 'K'); p.circ(12, 63, 3, 'D')
    p.ell(84, 36, 11, 9, 'W'); p.ell(90, 41, 6, 5, 'P')
    p.line([(80, 28), (76, 20)], 3, 'K'); p.line([(88, 28), (92, 20)], 3, 'K')
    p.circ(84, 35, 1.8, 'D')
    for i, x in enumerate(range(68, 82, 4)): p.circ(x, 47 + (2 if i % 2 else 0), 2.6, 'M' if i % 2 else 'S')
    return p

def ghanta():
    p = Pic()
    p.line([(50, 2), (50, 18)], 3, 'D'); p.ring(50, 18, 5, 2.5, 'D')
    p.chord(50, 40, 18, 18, 180, 360, 'S')
    p.poly([(32, 40), (68, 40), (78, 74), (22, 74)], 'S')
    p.line([(40, 30), (36, 66)], 4, 'Y')
    p.rect(18, 70, 82, 78, 'K', 3)
    p.circ(50, 86, 6, 'K')
    p.line([(30, 50), (70, 50)], 3, 'O')
    return p

def kulhad():
    p = Pic()
    p.poly([(24, 34), (76, 34), (68, 92), (32, 92)], 'K')
    p.line([(30, 46), (70, 46)], 3, 'O')
    p.ell(50, 32, 27, 8, 'O'); p.ell(50, 32, 23, 6, 'F')
    p.ell(50, 24, 18, 9, 'F')
    for x, y, k in ((42, 22, 'S'), (55, 20, 'G'), (50, 27, 'S'), (60, 26, 'G'), (40, 29, 'G')): p.circ(x, y, 2.2, k)
    p.line([(62, 4), (56, 26)], 4, 'M')
    return p

def paan():
    p = Pic()
    p.circ(36, 40, 24, 'G'); p.circ(64, 40, 24, 'G')
    p.poly([(14, 48), (86, 48), (50, 94)], 'G')
    p.line([(50, 24), (50, 86)], 2.5, 'L')
    for y in (40, 56, 70): p.line([(50, y), (34, y - 10)], 2, 'L'); p.line([(50, y), (66, y - 10)], 2, 'L')
    p.circ(50, 22, 9, 'R'); p.line([(50, 14), (56, 4)], 2, 'K')
    p.ell(44, 19, 3, 2, 'W')
    return p

def sooraj():
    p = Pic()
    p.rect(0, 0, 100, 50, 'P')
    p.rect(0, 0, 100, 22, 'M')
    p.circ(50, 50, 20, 'Y'); p.circ(50, 50, 14, 'S')
    p.rect(0, 50, 100, 70, 'B')
    p.line([(10, 58), (30, 58)], 2.5, 'W'); p.line([(62, 63), (88, 63)], 2.5, 'W')
    for i, y in enumerate(range(70, 100, 8)): p.rect(0, y, 100, y + 8, 'K' if i % 2 else 'S')
    p.rect(70, 36, 92, 70, 'O'); p.poly([(70, 36), (92, 36), (81, 24)], 'R')
    return p

def damru():
    p = Pic()
    p.poly([(26, 10), (74, 10), (54, 50), (46, 50)], 'I')
    p.poly([(26, 90), (74, 90), (54, 50), (46, 50)], 'I')
    p.ell(50, 10, 24, 5, 'F'); p.rect(24, 86, 76, 92, 'F', 2)
    p.rect(40, 46, 60, 54, 'R', 2)
    p.line([(60, 50), (84, 40)], 1.5, 'D'); p.circ(86, 39, 5, 'Y')
    p.line([(40, 50), (16, 60)], 1.5, 'D'); p.circ(14, 61, 5, 'Y')
    p.line([(50, 54), (50, 66)], 3, 'M'); p.poly([(44, 64), (56, 64), (50, 76)], 'M')
    return p

# ---- Jaipur ----

def oont():
    p = Pic()
    for x in (30, 40, 62, 72): p.line([(x, 56), (x + (2 if x > 50 else -2), 92)], 4.5, 'K')
    p.ell(50, 50, 28, 14, 'K'); p.ell(46, 34, 13, 12, 'K')
    p.line([(74, 46), (82, 26), (86, 14)], 8, 'K'); p.ell(90, 14, 8, 5, 'K')
    p.circ(91, 12, 1.4, 'D')
    p.poly([(32, 30), (60, 30), (64, 54), (28, 54)], 'M')
    p.rect(28, 50, 64, 54, 'Y')
    for x in range(30, 64, 7): p.line([(x, 54), (x, 60)], 2, 'S')
    p.rect(36, 24, 56, 31, 'R', 2)
    p.line([(22, 46), (16, 64)], 2, 'K')
    return p

def hawamahal():
    p = Pic()
    p.poly([(6, 96), (94, 96), (94, 50), (80, 50), (80, 30), (66, 30), (66, 14), (34, 14), (34, 30), (20, 30), (20, 50), (6, 50)], 'P')
    for x0, x1, y in ((6, 94, 50), (20, 80, 30), (34, 66, 14)):
        p.rect(x0, y - 3, x1, y + 1, 'M')
        for x in range(x0 + 4, x1 - 2, 8): p.chord(x + 2, y - 3, 4, 4, 180, 360, 'S')
    for y in (36, 56, 70, 84):
        x0, x1 = (24, 76) if y < 50 else (10, 90)
        for x in range(x0, x1, 8): p.rect(x, y, x + 4, y + 7, 'W'); p.chord(x + 2, y, 2, 2, 180, 360, 'W')
    for x in range(38, 64, 8): p.rect(x, 18, x + 4, 25, 'W')
    p.rect(44, 86, 56, 96, 'D')
    return p

def kathputli():
    p = Pic()
    for x in (34, 66): p.line([(x, 0), (x, 30)], 1.2, 'D')
    p.line([(50, 0), (50, 10)], 1.2, 'D')
    p.poly([(30, 50), (70, 50), (90, 94), (10, 94)], 'M')
    for y, k in ((62, 'Y'), (76, 'G'), (88, 'Y')): p.line([(30 - (y - 50) * 0.45, y), (70 + (y - 50) * 0.45, y)], 3, k)
    p.rect(38, 36, 62, 52, 'R', 4)
    p.line([(38, 40), (24, 56)], 5, 'R'); p.line([(62, 40), (76, 56)], 5, 'R')
    p.circ(23, 58, 4, 'F'); p.circ(77, 58, 4, 'F')
    p.ell(50, 26, 15, 15, 'F')
    p.circ(44, 26, 3.5, 'D'); p.circ(56, 26, 3.5, 'D'); p.line([(45, 35), (55, 35)], 3, 'R')
    p.chord(50, 16, 18, 12, 180, 360, 'S'); p.rect(32, 13, 68, 17, 'Y')
    return p

def pagdi():
    p = Pic()
    p.ell(50, 70, 30, 20, 'F')
    p.circ(40, 70, 3, 'D'); p.circ(60, 70, 3, 'D')
    p.ell(50, 86, 16, 6, 'K'); p.line([(30, 82), (50, 88), (70, 82)], 4, 'D')
    p.ell(50, 44, 40, 26, 'R'); p.rect(10, 44, 90, 58, 'R')
    for i, y in enumerate((30, 40, 50)): p.line([(16 + i * 2, y + 6), (84 - i * 2, y - 6)], 4, 'Y')
    p.circ(50, 46, 6, 'G'); p.circ(50, 46, 3, 'W')
    p.line([(56, 40), (66, 12)], 4, 'S'); p.circ(67, 10, 4, 'S')
    return p

def mor():
    p = Pic()
    p.pie(50, 64, 48, 48, 180, 360, 'G')
    for a in range(195, 350, 22):
        import math
        x = 50 + 36 * math.cos(math.radians(a)); y = 64 + 36 * math.sin(math.radians(a))
        p.circ(x, y, 7, 'Y'); p.circ(x, y, 4.5, 'I'); p.circ(x, y, 2, 'B')
    p.ell(50, 74, 11, 16, 'I')
    p.line([(50, 64), (50, 40)], 7, 'I'); p.ell(52, 36, 6, 5, 'I')
    p.poly([(57, 35), (64, 37), (57, 39)], 'S')
    p.circ(53, 35, 1.4, 'W')
    for dx in (-3, 0, 3): p.line([(50 + dx, 32), (50 + dx * 2, 24)], 1.2, 'B')
    p.line([(46, 88), (44, 98)], 2, 'S'); p.line([(54, 88), (56, 98)], 2, 'S')
    return p

def surahi():
    p = Pic()
    p.circ(50, 64, 30, 'W')
    p.poly([(42, 14), (58, 14), (60, 40), (40, 40)], 'W')
    p.ell(50, 12, 12, 4, 'I')
    p.ring(50, 64, 30, 3, 'I')
    p.line([(40, 40), (60, 40)], 3, 'I')
    for (x, y) in ((50, 64), (34, 58), (66, 58), (42, 80), (58, 80)):
        p.circ(x, y, 6, 'B'); p.circ(x, y, 2.5, 'I')
    p.line([(30, 70), (70, 70)], 2, 'G')
    p.rect(40, 92, 60, 97, 'I')
    return p

def chudiyan():
    p = Pic()
    for i, k in enumerate('RGYMIS'):
        p.d.ellipse([18 * 8, (14 + i * 12) * 8, 82 * 8, (34 + i * 12) * 8], outline=p.v(k), width=6 * 8)
    return p

def mirch():
    p = Pic()
    p.line([(24, 22), (30, 50), (46, 72), (70, 86), (86, 90)], 13, 'R')
    p.line([(30, 34), (36, 52)], 3, 'M')
    p.ell(24, 18, 10, 6, 'G'); p.line([(24, 14), (30, 4)], 3.5, 'G')
    return p

def chhatri():
    p = Pic()
    p.rect(8, 84, 92, 96, 'K'); p.rect(14, 78, 86, 86, 'S')
    for x in (22, 40, 60, 78): p.rect(x - 3, 46, x + 3, 80, 'F')
    p.rect(12, 40, 88, 48, 'S'); p.rect(16, 36, 84, 42, 'O')
    p.chord(50, 36, 30, 26, 180, 360, 'F')
    p.line([(50, 10), (50, 2)], 3, 'Y'); p.circ(50, 9, 3.5, 'Y')
    for x in (16, 84): p.chord(x, 36, 7, 7, 180, 360, 'F'); p.circ(x, 28, 2, 'Y')
    for x in (31, 50, 69): p.chord(x, 80, 6, 18, 180, 360, 'B')
    return p

def mojari():
    p = Pic()
    p.poly([(10, 70), (70, 52), (88, 44), (92, 36), (96, 42), (90, 60), (80, 76), (14, 80)], 'M')
    p.chord(30, 70, 22, 14, 180, 360, 'D')
    p.rect(8, 78, 82, 84, 'K', 2)
    for x, y in ((50, 64), (62, 60), (72, 56), (82, 50)): p.circ(x, y, 3, 'Y')
    p.line([(40, 72), (80, 62)], 2, 'S')
    return p

def tota():
    p = Pic()
    p.line([(4, 70), (96, 66)], 5, 'K'); p.ell(86, 64, 6, 3, 'G')
    p.poly([(44, 60), (54, 64), (40, 96), (34, 94)], 'I')
    p.ell(50, 46, 15, 22, 'G'); p.ell(54, 52, 9, 14, 'L')
    p.circ(54, 24, 13, 'G')
    p.circ(58, 22, 2.6, 'W'); p.circ(58, 22, 1.4, 'D')
    p.chord(66, 30, 9, 9, 270, 450, 'R')
    p.line([(42, 30), (62, 36)], 2, 'D')
    p.line([(48, 66), (46, 70)], 2.5, 'S'); p.line([(56, 66), (58, 70)], 2.5, 'S')
    return p

def darwaza():
    p = Pic()
    p.rect(10, 24, 90, 96, 'P')
    for x in (10, 30, 50, 70): p.chord(x + 10, 24, 10, 10, 180, 360, 'P')
    for x in (20, 80): p.circ(x, 12, 6, 'S'); p.rect(x - 6, 12, x + 6, 22, 'P')
    p.rect(10, 22, 90, 27, 'M')
    p.chord(50, 58, 20, 20, 180, 360, 'D'); p.rect(30, 58, 70, 96, 'D')
    p.ring(50, 58, 23, 3, 'M'); p.line([(27, 58), (27, 96)], 3, 'M'); p.line([(73, 58), (73, 96)], 3, 'M')
    for x in (18, 82):
        p.rect(x - 4, 40, x + 4, 52, 'W'); p.rect(x - 4, 66, x + 4, 78, 'W')
    return p

def lalten():
    p = Pic()
    p.ring(50, 12, 7, 2.5, 'D')
    p.rect(30, 18, 70, 26, 'D', 3)
    p.poly([(34, 26), (66, 26), (72, 70), (28, 70)], 'Y')
    p.ell(50, 54, 8, 12, 'S'); p.ell(50, 56, 4, 7, 'R')
    for x in (30, 70): p.line([(x + (4 if x < 50 else -4), 26), (x, 70)], 3, 'K')
    p.rect(24, 70, 76, 82, 'R', 3); p.rect(28, 82, 72, 90, 'K', 2)
    return p

ORDER = [
    ('naav', 'Naav', 'नाव', naav), ('mandir', 'Mandir', 'मंदिर', mandir), ('gaay', 'Gaay', 'गाय', gaay), ('ghanta', 'Ghanta', 'घंटा', ghanta),
    ('kulhad', 'Kulhad lassi', 'कुल्हड़ लस्सी', kulhad), ('paan', 'Paan', 'पान', paan), ('sooraj', 'Ghat sunrise', 'घाट पर सूर्योदय', sooraj), ('damru', 'Damru', 'डमरू', damru),
    ('oont', 'Oont', 'ऊँट', oont), ('hawamahal', 'Hawa Mahal', 'हवा महल', hawamahal), ('kathputli', 'Kathputli', 'कठपुतली', kathputli), ('pagdi', 'Pagdi', 'पगड़ी', pagdi),
    ('mor', 'Mor', 'मोर', mor), ('surahi', 'Surahi', 'सुराही', surahi), ('chudiyan', 'Chudiyan', 'चूड़ियाँ', chudiyan), ('mirch', 'Lal mirch', 'लाल मिर्च', mirch),
    ('chhatri', 'Chhatri', 'छतरी', chhatri), ('mojari', 'Mojari', 'मोजड़ी', mojari), ('tota', 'Tota', 'तोता', tota), ('darwaza', 'Pink gate', 'गुलाबी दरवाज़ा', darwaza),
    ('lalten', 'Lalten', 'लालटेन', lalten),
]
