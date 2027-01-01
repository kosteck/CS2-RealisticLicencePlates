"""Draws the typeface of the plates of the United States and writes a TTF file.

Own design, after no typeface of a state or of a maker of plates: characters of 25.4 x 65.1 mm, stroke 8 mm, 9.5 mm apart. Only these
sizes are taken from a source (Texas DMV, License Plate Specifications 1.5, August 2016). All characters are equally wide, 1 and I too,
so that groups of them always stand in the same place. 0 is rounder than O.
Capitals are 800 font units high. Small letters show capitals; Write Everywhere takes the text size from the small "j".
picture_font() also has the small letters of "dmv.ca.gov". It is only for drawing backgrounds and is not written to a file.
Usage: python generate-american-licence-plate-font.py [output folder]
"""
import io
import math
import sys
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

FAMILY = "American Licence Plate"
CAP_UNITS, ASCENT, DESCENT = 800, 900, -100  # font units; capitals fill 80 % of the line, which the WE text scale relies on
W, H, GAP, SPACE = 25.4, 65.1, 9.5, 10       # mm; SPACE is added to the gap between two characters
UNITS = CAP_UNITS / H                        # per mm
S = 8                                        # stroke
R, r = 9, 2.5                                # radius of outer and inner corners
I, T, M = W - S, H - S, W / 2                # inner right edge, lower edge of the top bar, middle
LOW, HIGH = 28.8, 36.8                       # edges of the middle bar
X = 46                                       # height of the small letters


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


def box(x0, y0, x1, y1, left=r, right=r):
    return rounded((x0, y0, left), (x0, y1, left), (x1, y1, right), (x1, y0, right))


def turned(corners):
    """Turned by 180 degrees."""
    return [(W - k[0], H - k[1], *k[2:]) for k in corners]


def characters():
    """Outlines in mm, x from the left edge, y from the base line; the first is the outer one, the others are holes."""
    g = {}
    bowls = [(W, H, R), (W, 37.3, 4.5), (W - 2.6, 32.8), (W, 28.3, 4.5), (W, 0, R)]     # right side of B, 3 and 8, from the top to the bottom
    end = [(0, H, R), (W, H, R), (W, 46), (I, 46), (I, T, r), (S, T, r)]                 # upper end of C, G, S and 6
    tail = [(0, 0, R), (0, 19.1), (S, 19.1), (S, S, r), (I, S, r)]                       # lower end of 3, 5, J and S
    upper, lower = box(S, HIGH, I, T), box(S, S, I, LOW)

    g["0"] = [box(0, 0, W, H, 12.6, 12.6), box(S, S, I, T, 4.6, 4.6)]
    g["1"] = [rounded((10, 0), (10, 52.5), (3.4, 47), (3.4, 56), (12.5, H), (18, H), (18, 0))]
    g["2"] = [rounded((0, 0), (0, 9), (I, 39.5, 5), (I, T, r), (S, T, r), (S, 46), (0, 46), (0, H, R), (W, H, R), (W, 36.5, 9), (10.2, S), (W, S), (W, 0))]
    g["3"] = [rounded(*tail, (I, LOW, r), (9.5, LOW), (9.5, HIGH), (I, HIGH, r), (I, T, r), (S, T, r), (S, 46), (0, 46), (0, H, R), *bowls)]
    g["4"] = [rounded((14, 0), (14, 12), (0, 12), (0, 20), (10.5, H), (18.6, H), (8.1, 20), (14, 20), (14, 34), (21.6, 34), (21.6, 20), (W, 20),
                      (W, 12), (21.6, 12), (21.6, 0))]
    g["5"] = [rounded(*tail, (I, 32, r), (S, 32, r), (S, 29.5), (0.8, 29.5), (0.8, H), (24, H), (24, T), (S + 0.6, T), (S + 0.6, 40), (W, 40, R), (W, 0, R))]
    six = [(0, 0, R), *end, (S, 40), (W, 40, R), (W, 0, R)]
    g["6"] = [rounded(*six), box(S, S, I, 32)]
    g["7"] = [rounded((0, T), (0, H), (W, H), (W, T - 0.5), (13.2, 0), (4.8, 0), (16.9, T))]
    g["8"] = [rounded((0, 0, R), (0, 28.3, 4.5), (2.6, 32.8), (0, 37.3, 4.5), (0, H, R), *bowls), upper, lower]
    g["9"] = [rounded(*turned(six)), box(S, H - 32, I, T)]

    g["A"] = [rounded((0, 0), (8, H), (W - 8, H), (W, 0), (17.8, 0), (16.4, 11.5), (9, 11.5), (7.6, 0)), rounded((9.9, 19), (M, 42), (15.5, 19))]
    g["B"] = [rounded((0, 0), (0, H), *bowls), box(S, HIGH, I, T, 0), box(S, S, I, LOW, 0)]
    g["C"] = [rounded((0, 0, R), *end, (S, S, r), (I, S, r), (I, 19.1), (W, 19.1), (W, 0, R))]
    g["D"] = [rounded((0, 0), (0, H), (W, H, R), (W, 0, R)), box(S, S, I, T, 0)]
    g["E"] = [rounded((0.6, 0), (0.6, H), (24.8, H), (24.8, T), (8.6, T), (8.6, HIGH), (21.4, HIGH), (21.4, LOW), (8.6, LOW), (8.6, S), (24.8, S), (24.8, 0))]
    g["F"] = [rounded((0.6, 0), (0.6, H), (24.8, H), (24.8, T), (8.6, T), (8.6, HIGH), (21.4, HIGH), (21.4, LOW), (8.6, LOW), (8.6, 0))]
    g["G"] = [rounded((0, 0, R), *end, (S, S, r), (I, S, r), (I, 24.5), (12.4, 24.5), (12.4, 32.5), (W, 32.5), (W, 0, R))]
    g["H"] = [rounded((0, 0), (0, H), (S, H), (S, HIGH), (I, HIGH), (I, H), (W, H), (W, 0), (I, 0), (I, LOW), (S, LOW), (S, 0))]
    g["I"] = [rounded((3.7, 0), (3.7, 7.5), (8.7, 7.5), (8.7, H - 7.5), (3.7, H - 7.5), (3.7, H), (21.7, H), (21.7, H - 7.5), (16.7, H - 7.5),
                      (16.7, 7.5), (21.7, 7.5), (21.7, 0))]
    g["J"] = [rounded(*tail, (I, H), (W, H), (W, 0, R))]
    g["K"] = [rounded((0, 0), (0, H), (S, H), (S, 38.5), (16.8, H), (W, H), (14.2, 35), (W, 0), (16.9, 0), (9.3, 25.5), (S, 22.6), (S, 0))]
    g["L"] = [rounded((1, 0), (1, H), (9, H), (9, S), (24.8, S), (24.8, 0))]
    g["M"] = [rounded((0, 0), (0, H), (7.4, H), (M, 42), (W - 7.4, H), (W, H), (W, 0), (W - 7, 0), (W - 7, 41), (14.8, 24), (10.6, 24), (7, 41), (7, 0))]
    g["N"] = [rounded((0, 0), (0, H), (7.6, H), (W - 7.5, 26), (W - 7.5, H), (W, H), (W, 0), (W - 7.6, 0), (7.5, 39.1), (7.5, 0))]
    g["O"] = [box(0, 0, W, H, 6.5, 6.5), box(S, S, I, T, 1.5, 1.5)]
    g["P"] = [rounded((0, 0), (0, H), (W, H, R), (W, 25.5, R), (S, 25.5), (S, 0)), box(S, 33.5, I, T, 0)]
    g["Q"] = [rounded((0, 0, 6.5), (0, H, 6.5), (W, H, 6.5), (W, 8.5), (W + 2.2, 4), (W - 2.6, -2.2), (W - 7, 2), (W - 9, 0)),
              rounded((S, S, 1.5), (S, T, 1.5), (I, T, 1.5), (I, 17.5), (15.4, 20), (11.6, 13.5), (14.5, S))]
    g["R"] = [rounded((0, 0), (0, H), (W, H, R), (W, 27.5, 7), (18.4, 26.5), (W, 0), (16.9, 0), (10.4, 25.5), (S, 25.5), (S, 0)), box(S, 33.5, I, T, 0)]
    g["S"] = [rounded(*tail, (I, LOW, r), (0, LOW, R), *end, (S, HIGH, r), (W, HIGH, R), (W, 0, R))]
    g["T"] = [rounded((8.7, 0), (8.7, T), (0, T), (0, H), (W, H), (W, T), (16.7, T), (16.7, 0))]
    g["U"] = [rounded((0, 0, R), (0, H), (S, H), (S, S, r), (I, S, r), (I, H), (W, H), (W, 0, R))]
    g["V"] = [rounded((8.3, 0), (0, H), (7.9, H), (M, 20), (W - 7.9, H), (W, H), (W - 8.3, 0))]
    g["W"] = [rounded((1.8, 0), (0, H), (6.9, H), (7.9, 24), (10.6, 42), (14.8, 42), (W - 7.9, 24), (W - 6.9, H), (W, H), (W - 1.8, 0), (16.4, 0), (M, 24), (9, 0))]
    g["X"] = [rounded((0, 0), (8.2, 33), (0.5, H), (8.7, H), (M, 45.5), (W - 8.7, H), (W - 0.5, H), (W - 8.2, 33), (W, 0), (W - 8.4, 0), (M, 20.5), (8.4, 0))]
    g["Y"] = [rounded((8.7, 0), (8.7, 27), (0, H), (8.1, H), (M, 40), (W - 8.1, H), (W, H), (16.7, 27), (16.7, 0))]
    g["Z"] = [rounded((0, 0), (0, 8.5), (15.8, T), (0.6, T), (0.6, H), (W - 0.2, H), (W - 0.2, T - 0.5), (9.6, S), (W, S), (W, 0))]
    g["."] = [box(8.7, 0, 16.7, S, 0, 0)]
    return g


def small_letters():
    """Only those of "dmv.ca.gov"."""
    hole = box(S, S, I, X - S)
    return {
        "a": [rounded((0, 0, R), (0, X, R), (W, X), (W, 0)), hole],
        "c": [rounded((0, 0, R), (0, X, R), (W, X, R), (W, 31), (I, 31), (I, X - S, r), (S, X - S, r), (S, S, r), (I, S, r), (I, 15), (W, 15), (W, 0, R))],
        "d": [rounded((0, 0, R), (0, X, R), (I, X), (I, H), (W, H), (W, 0)), hole],
        "g": [rounded((0, 0, R), (0, X, R), (W, X), (W, -18, R), (2, -18), (2, -10), (I, -10, r), (I, 0)), hole],
        "m": [rounded((0, 0), (0, X), (W, X, 7), (W, 0), (19, 0), (19, 39.5), (15.9, 39.5), (15.9, 0), (9.5, 0), (9.5, 39.5), (6.4, 39.5), (6.4, 0))],
        "o": [box(0, 0, W, X, R, R), hole],
        "v": [rounded((8.3, 0), (0, X), (7.9, X), (M, 15), (W - 7.9, X), (W, X), (W - 8.3, 0))],
    }


def signed_area(contour):
    return sum(p[1] * q[2] - q[1] * p[2] for p, q in zip(contour, contour[1:] + contour[:1])) / 2


def draw(contours):
    pen = TTGlyphPen(None)
    for i, contour in enumerate(contours):
        if (signed_area(contour) > 0) == (i == 0):  # TrueType: outer clockwise, holes counter-clockwise
            contour = contour[::-1]
        first = next(k for k, p in enumerate(contour) if p[0] == "p")
        contour = contour[first:] + contour[:first]
        points = [(kind, (round((x + GAP / 2) * UNITS), round(y * UNITS))) for kind, x, y in contour]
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


def font(small=None):
    """small: outlines of small letters that do not show capitals."""
    glyphs, cmap = {".notdef": TTGlyphPen(None).glyph(), "space": TTGlyphPen(None).glyph()}, {32: "space", 160: "space"}
    metrics = {name: (round(SPACE * UNITS), 0) for name in glyphs}
    names = dict(zip("0123456789.", "zero one two three four five six seven eight nine period".split()))

    def add(name, contours):
        glyphs[name] = glyph = draw(contours)
        glyph.recalcBounds(None)
        metrics[name] = (round((W + GAP) * UNITS), glyph.xMin)

    for char, contours in sorted(characters().items()):
        name = names.get(char, char)
        add(name, contours)
        cmap[ord(char)] = cmap[ord(char.lower())] = name
    for char, contours in sorted((small or {}).items()):
        add(char + ".small", contours)
        cmap[ord(char)] = char + ".small"
    ps = FAMILY.replace(" ", "") + "-Regular"
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=ASCENT, descent=DESCENT)
    fb.setupNameTable({
        "copyright": "Copyright 2027 The American Licence Plate Font Authors",
        "familyName": FAMILY, "styleName": "Regular", "uniqueFontIdentifier": "0.100;" + ps,
        "fullName": FAMILY + " Regular", "version": "Version 0.100", "psName": ps,
        "licenseDescription": "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
        "licenseInfoURL": "https://openfontlicense.org",
    })
    fb.setupOS2(sTypoAscender=ASCENT, sTypoDescender=DESCENT, sTypoLineGap=0,
                usWinAscent=ASCENT, usWinDescent=-DESCENT, sCapHeight=CAP_UNITS, sxHeight=CAP_UNITS, fsType=0)
    fb.setupPost()
    fb.font["head"].fontRevision = 0.1
    fb.font["head"].created = fb.font["head"].modified = 3881606400  # fixed (2027-01-01), so that a second run gives the same file
    fb.font.recalcTimestamp = False
    return fb


def picture_font():
    """For Pillow, with the small letters."""
    file = io.BytesIO()
    font(small_letters()).save(file)
    file.seek(0)
    return file


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent) / (FAMILY.replace(" ", "") + ".ttf")
    font().save(out)
    print(out, len(characters()) + 2, "glyphs")
