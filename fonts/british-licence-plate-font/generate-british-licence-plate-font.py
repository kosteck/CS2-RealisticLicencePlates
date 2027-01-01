"""Draws the British plate typefaces (car 79 mm, motorcycle 64 mm) and writes TTF files.

Shapes: schedule 4 of the Road Vehicles (Display of Registration Marks) Regulations 2001 (SI 2001/561), drawings of the
79 mm and the 64 mm characters. Contains public sector information licensed under the Open Government Licence v3.0.
Sizes and spacing: schedule 3, table B. Car: 50 x 79 mm, stroke 14, gap 11, group gap 33. Motorcycle: 44 x 64 mm, stroke 10, gap 10, group gap 30.
The schedule gives no measures of the single characters: they are read from the drawings by eye, to about half a millimetre.
The drawings have no 0 and no I: 0 has the shape of O, I that of 1. Q is not used in the numbers and is left out.
Capitals are always 800 font units high. Small letters show capitals; Write Everywhere takes the text size from the small "j".
Usage: python generate-british-licence-plate-font.py [output folder]
"""
import math
import sys
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

CAP_UNITS, ASCENT, DESCENT = 800, 900, -100  # font units; capitals fill 80 % of the line, which the WE text scale relies on

# All in mm, x from the left edge, y from the base line. R, r: outer and inner corners. t: height of the open ends (outer, inner edge).
# bar: middle of the bar of 3, 8, 9, B, P and R; bar6: the same for 6; barE: for E, F and H. serif: inset of the stem of B and D.
CAR = dict(W=50.0, H=79.0, S=14.0, R=15.4, r=4.5, t=(17.3, 21.5), bar=40.2, bar6=40.4, barE=39.2, serif=5.0, notch=3.6, x3=22.0,
           d2=(15.7, 42.5, 20.0, 47.3, 12), d4=(26.0, 40.0, 19.3, 33.6, 15.5, 50.6), d5=(8.0, 19.7, 17.3, 49.5, 34.8, 30.6, 14.2, 18.6, 34.5),
           d7=(65.6, 10.7, 25.4, 35.2), A=(17.8, 14.2, 13.3, 16.9, 26.8, 18.9, 52.1), E=40.3, F=39.7, G=(27.5, 24.0, 37.8),
           K=(46.2, 36.2, 72.7, 68.6, 29.6, 44.0, 8.4, 5.4, 21.2, 32.1, 22.6, 9), M=(14.6, 42.9, 34.8, 19.4, 18.2),
           N=(34.2, 46.2), R_=(34.5, 34.9, 18.7), S_=(50.9, 36.6, 42.9, 27.1), V=(13.8, 18.0, 33.6),
           W_=(13.4, 3.9, 17.9, 15.3, 45.6, 19.4, 66.8, 24.0), X=(13.4, 53.3, 25.7, 15.2, 73.6, 69.6, 9), Y=(13.7, 47.7, 30.3, 71.0, 68.0, 9),
           Z=(33.4, 16.7))
MOTORCYCLE = dict(W=44.0, H=64.0, S=10.0, R=12.3, r=4.0, t=(12.9, 16.0), bar=32.0, bar6=33.2, barE=32.2, serif=3.9, notch=2.8, x3=17.5,
                  d2=(12.1, 30.5, 14.8, 36.1, 11), d4=(26.2, 36.4, 15.3, 25.5, 12.1, 45.1), d5=(10.7, 18.2, 13.8, 38.3, 28.1, 24.2, 10.7, 13.6, 30.3),
                  d7=(53.8, 12.6, 23.8, 34.2), A=(16.8, 10.4, 9.7, 12.8, 20.1, 15.8, 41.2), E=36.6, F=37.0, G=(28.6, 18.2, 28.4),
                  K=(34.2, 34.2, 58.0, 54.0, 26.9, 35.9, 7.3, 5.6, 19.9, 28.4, 19.6, 8), M=(10.2, 33.2, 34.4, 18.2, 16.2),
                  N=(20.1, 42.2), R_=(31.5, 33.2, 20.8), S_=(40.7, 31.4, 32.4, 23.2), V=(10.4, 17.0, 21.6),
                  W_=(10.0, 6.8, 17.0, 13.8, 32.5, 16.7, 53.8, 22.0), X=(10.4, 42.4, 20.8, 17.0, 59.0, 55.0, 8), Y=(10.7, 35.9, 23.3, 58.4, 57.0, 8),
                  Z=(31.8, 13.1))

# name: (measures, gap between characters, gap between the groups), mm
FAMILIES = {"British Licence Plate": (CAR, 11.0, 33.0), "British Licence Plate Motorcycle": (MOTORCYCLE, 10.0, 30.0)}


def rounded(*corners):
    """Closed outline from corners (x, y) or (x, y, radius). Gives ("p", x, y) on the curve and ("c", x, y) control points."""
    out = []
    for i, corner in enumerate(corners):
        x, y = corner[:2]
        radius = corner[2] if len(corner) > 2 else 0
        if not radius:
            out.append(("p", x, y))
            continue
        ends = []
        for other in (corners[i - 1], corners[(i + 1) % len(corners)]):
            dx, dy = other[0] - x, other[1] - y
            ends.append((dx / math.hypot(dx, dy), dy / math.hypot(dx, dy)))
        (ax, ay), (bx, by) = ends
        between = math.acos(max(-1, min(1, ax * bx + ay * by)))
        reach = radius / math.tan(between / 2)
        centre = radius / math.sin(between / 2)
        mx, my = ax + bx, ay + by
        cx, cy = x + mx / math.hypot(mx, my) * centre, y + my / math.hypot(mx, my) * centre
        start = math.atan2(y + ay * reach - cy, x + ax * reach - cx)
        turn = math.remainder(math.atan2(y + by * reach - cy, x + bx * reach - cx) - start, 2 * math.pi)
        steps = max(1, math.ceil(abs(turn) / math.radians(30)))
        step = turn / steps
        out.append(("p", cx + radius * math.cos(start), cy + radius * math.sin(start)))
        for k in range(steps):
            a = start + step * k
            far = radius / math.cos(step / 2)
            out.append(("c", cx + far * math.cos(a + step / 2), cy + far * math.sin(a + step / 2)))
            out.append(("p", cx + radius * math.cos(a + step), cy + radius * math.sin(a + step)))
    return out


def turned(corners, c):
    """Turned by 180 degrees."""
    return [(c["W"] - k[0], c["H"] - k[1], *k[2:]) for k in corners]


def characters(c):
    W, H, S, R, r = (c[k] for k in "WHSRr")
    t1, t2 = c["t"]
    I, T, m = W - S, H - S, W / 2          # inner right edge, lower edge of the top bar, middle
    low, high = c["bar"] - S / 2, c["bar"] + S / 2
    g = {}

    def box(x0, y0, x1, y1, left=r, right=r):
        return rounded((x0, y0, left), (x0, y1, left), (x1, y1, right), (x1, y0, right))

    # right side with two bowls, from the top to the bottom
    bowls = [(W, H, R), (W, c["bar"] + 5, 5), (W - c["notch"], c["bar"]), (W, c["bar"] - 5, 5), (W, 0, R)]
    # open end of C, G and 6 at the top right, from the outer to the inner edge
    end = [(W, H, R), (W, H - t1), (I, H - t2), (I, T, r)]

    g["O"] = [box(0, 0, W, H, R, R), box(S, S, I, T)]
    g["1"] = [rounded((0, 0), (0, H), (S, H), (S, 0))]

    y0, y1, x, y2, radius = c["d2"]
    g["2"] = [rounded((0, 0), (0, y0, radius), (I, y2, r), (I, T, r), (S, T, r), (S, H - t2), (0, H - t1), (0, H, R), (W, H, R),
                      (W, y1, radius), (x, S), (W, S), (W, 0))]
    x = c["x3"]
    g["3"] = [rounded((0, H, R), *bowls, (0, 0, R), (0, t1), (S, t2), (S, S, r), (I, S, r), (I, low, r), (x, low), (x, high), (I, high, r),
                      (I, T, r), (S, T, r), (S, H - t2), (0, H - t1))]
    x0, x1, y0, y1, hx, hy = c["d4"]
    g["4"] = [rounded((x0, 0), (x0, y0), (0, y0), (0, y1), (x0, H), (x1, H), (x1, y1), (W, y1), (W, y0), (x1, y0), (x1, 0)),
              rounded((hx, y1), (x0, hy), (x0, y1))]
    x0, x1, x2, y0, y1, y2, y3, y4, y5 = c["d5"]
    g["5"] = [rounded((x0, H), (W, H), (W, T), (x1, T), (x2, y0), (W, y0, R), (W, 0, R), (0, 0, R - 2), (0, y3), (S, y4), (S, S, r), (I, S, r),
                      (I, y1, r), (S, y1, 3), (S, y2), (0, y5))]
    b = c["bar6"]
    g["6"] = [rounded((0, 0, R), (0, H, R), *end, (S, T, r), (S, b + S / 2), (W, b + S / 2, R), (W, 0, R)), box(S, S, I, b - S / 2)]
    b = H - c["bar"]
    nine = [(0, 0, R), (0, H, R), *end, (S, T, r), (S, b + S / 2), (W, b + S / 2, R), (W, 0, R)]
    g["9"] = [rounded(*turned(nine, c)), box(S, high, I, T)]
    y, x0, x1, x2 = c["d7"]
    g["7"] = [rounded((0, T), (0, H), (W, H), (W, y), (x1, 0), (x0, 0), (x2, T))]
    left = [(W - k[0], *k[1:]) for k in reversed(bowls)]
    g["8"] = [rounded(*bowls, *left), box(S, high, I, T), box(S, S, I, low)]

    top, leg, y0, x0, y1, x1, y2 = c["A"]
    g["A"] = [rounded((0, 0), (top, H), (W - top, H), (W, 0), (W - leg, 0), (W - x0, y0), (x0, y0), (leg, 0)),
              rounded((x1, y1), (m - 1, y2), (m + 1, y2), (W - x1, y1))]
    s = c["serif"]
    stem = [(0, 0), (0, S), (s, S), (s, T), (0, T), (0, H)]
    g["B"] = [rounded(*stem, *bowls), box(s + S, high, I, T, 0), box(s + S, S, I, low, 0)]
    g["D"] = [rounded(*stem, (W, H, R), (W, 0, R)), box(s + S, S, I, T, 0)]
    g["C"] = [rounded((0, 0, R), (0, H, R), *end, (S, T, r), (S, S, r), (I, S, r), (I, t2), (W, t1), (W, 0, R))]
    x, y0, y1 = c["G"]
    g["G"] = [rounded((0, 0, R), (0, H, R), *end, (S, T, r), (S, S, r), (I, S, r), (I, y0), (x, y0), (x, y1), (W, y1), (W, 0, R))]
    e0, e1 = c["barE"] - S / 2, c["barE"] + S / 2
    g["E"] = [rounded((0, 0), (0, H), (W, H), (W, T), (S, T), (S, e1), (c["E"], e1), (c["E"], e0), (S, e0), (S, S), (W, S), (W, 0))]
    g["F"] = [rounded((0, 0), (0, H), (W, H), (W, T), (S, T), (S, e1), (c["F"], e1), (c["F"], e0), (S, e0), (S, 0))]
    g["H"] = [rounded((0, 0), (0, H), (S, H), (S, e1), (I, e1), (I, H), (W, H), (W, 0), (I, 0), (I, e0), (S, e0), (S, 0))]
    g["J"] = [rounded((I, H), (W, H), (W, 0, R), (0, 0, R), (0, t1), (S, t2), (S, S, r), (I, S, r))]
    y0, x, y1, y2, xj, yj, y3, y4, xk, yk, y5, radius = c["K"]
    g["K"] = [rounded((0, 0), (0, H), (S, H), (S, y0), (x, y1, radius / 2), (x, H), (W, H), (W, y2, radius), (xj, yj), (W, y3, radius), (W, 0),
                      (x, 0), (x, y4, radius / 2), (xk, yk), (S, y5), (S, 0))]
    g["L"] = [rounded((0, 0), (0, H), (S, H), (S, S), (W, S), (W, 0))]
    top, y0, y1, x, y2 = c["M"]
    g["M"] = [rounded((0, 0), (0, H), (top, H), (m, y0), (W - top, H), (W, H), (W, 0), (I, 0), (I, y1), (W - x, y2), (x, y2), (S, y1), (S, 0))]
    y0, y1 = c["N"]
    g["N"] = [rounded((0, 0), (0, H), (S, H), (I, y0), (I, H), (W, H), (W, 0), (I, 0), (S, y1), (S, 0))]
    g["P"] = [rounded((0, 0), (0, H), (W, H, R), (W, low, R), (S, low), (S, 0)), box(S, high, I, T, 0)]
    x0, x1, x2 = c["R_"]
    g["R"] = [rounded((0, 0), (0, H), (W, H, R), (W, low, R), (x0, low), (W, 0), (x1, 0), (x2, low), (S, low), (S, 0)), box(S, high, I, T, 0)]
    y0, y1, y2, y3 = c["S_"]
    g["S"] = [rounded((0, H, R), *end, (S, T, r), (S, y0, r), (W, y1, R), (W, 0, R), (0, 0, R), (0, t1), (S, t2), (S, S, r), (I, S, r), (I, y3, r),
                      (0, y2, R))]
    g["T"] = [rounded((m - S / 2, 0), (m - S / 2, T), (0, T), (0, H), (W, H), (W, T), (m + S / 2, T), (m + S / 2, 0))]
    g["U"] = [rounded((0, 0, R), (0, H), (S, H), (S, S, r), (I, S, r), (I, H), (W, H), (W, 0, R))]
    top, x, y = c["V"]
    g["V"] = [rounded((0, H), (top, H), (m, y), (W - top, H), (W, H), (W - x, 0), (x, 0))]
    top, x0, x1, x2, y0, x3, y1, y2 = c["W_"]
    half = [(x0, 0), (0, H), (top, H), (x2, y0), (x2 + 1.2, y0), (x3, y1)]
    g["W"] = [rounded(*half, *[(W - x, y) for x, y in reversed(half)], (W - x1, 0), (m, y2), (x1, 0))]
    top, y0, y1, x, y2, y3, radius = c["X"]
    middle = (y0 + y1) / 2
    upper = [(x, middle), (0, y3, radius), (0, H), (top, H), (top, y2, radius / 2), (m, y0)]
    right = [(W - k[0], *k[1:]) for k in reversed(upper[:-1])]
    lower = [(k[0], H - k[1], *k[2:]) for k in upper[1:-1]]
    g["X"] = [rounded(*upper, *right, *[(W - k[0], *k[1:]) for k in lower], (m, y1), *reversed(lower))]
    top, y0, y1, y2, y3, radius = c["Y"]
    left = [(m - S / 2, 0), (m - S / 2, y1), (0, y3, radius), (0, H), (top, H), (top, y2, radius / 2)]
    g["Y"] = [rounded(*left, (m, y0), *[(W - k[0], *k[1:]) for k in reversed(left)])]
    x0, x1 = c["Z"]
    g["Z"] = [rounded((0, 0), (0, S), (x0, T), (0, T), (0, H), (W, H), (W, T), (x1, S), (W, S), (W, 0))]
    g["0"], g["I"] = g["O"], g["1"]
    return g


def signed_area(contour):
    return sum(p[1] * q[2] - q[1] * p[2] for p, q in zip(contour, contour[1:] + contour[:1])) / 2


def draw(contours, shift, units):
    pen = TTGlyphPen(None)
    for i, contour in enumerate(contours):
        if (signed_area(contour) > 0) == (i == 0):  # TrueType: outer clockwise, holes counter-clockwise
            contour = contour[::-1]
        first = next(k for k, p in enumerate(contour) if p[0] == "p")
        contour = contour[first:] + contour[:first]
        points = [(kind, (round((x + shift) * units), round(y * units))) for kind, x, y in contour]
        pen.moveTo(points[0][1])
        control = None
        for kind, p in points[1:] + points[:1]:
            if kind == "c":
                control = p
            elif control:
                pen.qCurveTo(control, p)
                control = None
            else:
                pen.lineTo(p)
        pen.closePath()
    return pen.glyph()


def build(family, measures, gap, group_gap, folder):
    units = CAP_UNITS / measures["H"]  # per mm
    glyphs, cmap = {".notdef": TTGlyphPen(None).glyph(), "space": TTGlyphPen(None).glyph()}, {32: "space", 160: "space"}
    space = round((group_gap - gap) * units)
    metrics = {".notdef": (space, 0), "space": (space, 0)}
    names = dict(zip("0123456789", "zero one two three four five six seven eight nine".split()))
    for char, contours in sorted(characters(measures).items()):
        name = names.get(char, char)
        glyphs[name] = glyph = draw(contours, gap / 2, units)
        glyph.recalcBounds(None)
        width = measures["S"] if char in "1I" else measures["W"]  # 1 and I are as wide as their stroke
        metrics[name] = (round((width + gap) * units), glyph.xMin)
        cmap[ord(char)] = cmap[ord(char.lower())] = name
    ps = family.replace(" ", "") + "-Regular"
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=ASCENT, descent=DESCENT)
    fb.setupNameTable({
        "copyright": "Copyright 2026 The British Licence Plate Font Authors",
        "familyName": family, "styleName": "Regular", "uniqueFontIdentifier": "0.100;" + ps,
        "fullName": family + " Regular", "version": "Version 0.100", "psName": ps,
        "description": "Drawn from schedule 4 of SI 2001/561. Contains public sector information licensed under the Open Government Licence v3.0.",
        "licenseDescription": "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
        "licenseInfoURL": "https://openfontlicense.org",
    })
    fb.setupOS2(sTypoAscender=ASCENT, sTypoDescender=DESCENT, sTypoLineGap=0,
                usWinAscent=ASCENT, usWinDescent=-DESCENT, sCapHeight=CAP_UNITS, sxHeight=CAP_UNITS, fsType=0)
    fb.setupPost()
    fb.font["head"].fontRevision = 0.1
    fb.font["head"].created = fb.font["head"].modified = 3881260800  # fixed (2026-12-28), so that a second run gives the same file
    fb.font.recalcTimestamp = False
    out = Path(folder) / (ps.removesuffix("-Regular") + ".ttf")
    fb.save(out)
    print(out, len(glyphs), "glyphs")


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent
    for name, parameters in FAMILIES.items():
        build(name, *parameters, target)
