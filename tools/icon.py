# python3 tools/icon.py — draws the icon of the desktop version: a small isometric grass block with a campfire on it.
from PIL import Image, ImageDraw
import random, os
r = random.Random(4); N = 16; d = os.path.join(os.path.dirname(__file__), '..', 'desktop')
S = 512; im = Image.new('RGBA', (S, S)); g = ImageDraw.Draw(im); cx, top, w, h, H = S / 2, 118, 220, 110, 220
def quad(o, u, v, n, m, col):
    for j in range(m):
        for i in range(n):
            a = [(o[0] + u[0] * x / n + v[0] * y / m, o[1] + u[1] * x / n + v[1] * y / m) for x, y in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]; g.polygon(a, fill=col(i, j), outline=col(i, j))
def c(b, f): k = f * r.uniform(.82, 1.14); return tuple(int(max(0, min(255, q * k))) for q in b) + (255,)
G, D = (104, 170, 66), (134, 96, 62); drip = [r.choice((3, 4, 4, 5, 6)) for _ in range(40)]
quad((cx - w, top + h), (w, h), (0, H), N, N, lambda i, j: c(G if j < drip[i] else D, .82)); quad((cx, top + 2 * h), (w, -h), (0, H), N, N, lambda i, j: c(G if j < drip[i + 16] else D, .62)); quad((cx, top), (w, h), (-w, h), N, N, lambda i, j: c(G, 1.05))
P = 16; F = ["....r....", "...rr....", "...ror...", "..rror.r.", ".rroorrr.", ".rooyoor.", ".royyyor.", "..oyyyo..", "bb.yyy.bb", ".bbbbbbb.", "bb.bbb.bb"]; K = {'r': (222, 70, 30), 'o': (246, 146, 38), 'y': (255, 232, 120), 'b': (92, 60, 34)}
for y, l in enumerate(F):
    for x, q in enumerate(l):
        if q != '.': X, Y = cx - 4.5 * P + x * P, 66 + y * P; g.rectangle((X, Y, X + P - 1, Y + P - 1), fill=c(K[q], 1))
im.resize((256, 256), Image.LANCZOS).save(os.path.join(d, 'icon.png')); im.save(os.path.join(d, 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
