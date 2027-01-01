"""Draws the typeface of the plates of the fictional country Chirperland and writes a TTF file.

Own design: characters of 44 x 80 mm, stroke 11 mm, corners cut off like those of a hexagon, no curves.
Capitals are 800 font units high. Small letters show capitals; Write Everywhere takes the text size from the small "j".
O and 0 have the same shape. Q is not used in the numbers and is left out.
Usage: python generate-chirperland-licence-plate-font.py [output folder]
"""
import sys
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

FAMILY = "Chirperland Licence Plate"
CAP_UNITS, ASCENT, DESCENT = 800, 900, -100  # font units; capitals fill 80 % of the line, which the WE text scale relies on
UNITS = CAP_UNITS / 80                       # per mm
WIDTH, GAP, SPACE = 44, 10, 26               # mm; SPACE is added to the gap between two characters
O, I = (14, 10), (7, 5)                      # cut of outer and inner corners, mm along x and y


def box(x0, y0, x1, y1, left=I, right=I):
    return [(x0, y0, left), (x0, y1, left), (x1, y1, right), (x1, y0, right)]


def characters():
    """Outlines in mm, x from the left edge, y from the base line; the first is the outer one, the others are holes.

    Corners are (x, y) or (x, y, cut).
    """
    g = {}
    waist = [(44, 45), (39, 40), (44, 35)]          # right side of B, 3 and 8, from the top to the bottom
    end = [(0, 80, O), (44, 80, O), (44, 58), (33, 58), (33, 69, I), (11, 69, I)]      # upper end of C, G and S
    tail = [(0, 0, O), (0, 22), (11, 22), (11, 11, I), (33, 11, I)]                    # lower end of 3, 5, J and S

    g["O"] = g["0"] = [box(0, 0, 44, 80, O, O), box(11, 11, 33, 69)]
    g["1"] = [[(22, 0), (22, 65), (10, 57), (10, 70), (25, 80), (33, 80), (33, 0)]]
    g["2"] = [[(0, 0), (0, 12), (33, 50), (33, 69, I), (11, 69, I), (11, 57), (0, 57), (0, 80, O), (44, 80, O), (44, 46), (13.7, 11), (44, 11), (44, 0)]]
    g["3"] = [[*tail, (33, 34.5, I), (12, 34.5), (12, 45.5), (33, 45.5, I), (33, 69, I), (11, 69, I), (11, 58), (0, 58), (0, 80, O), (44, 80, O),
               *waist, (44, 0, O)]]
    g["4"] = [[(24, 0), (24, 15), (0, 15), (0, 27), (20, 80), (32, 80), (11.7, 26), (24, 26), (24, 46), (35, 46), (35, 26), (44, 26), (44, 15),
               (35, 15), (35, 0)]]
    g["5"] = [[*tail, (33, 38, I), (2, 38), (2, 80), (42, 80), (42, 69), (13, 69), (13, 49), (44, 49, O), (44, 0, O)]]
    g["6"] = [[(0, 0, O), *end, (11, 48), (44, 48, O), (44, 0, O)], box(11, 11, 33, 37)]
    g["7"] = [[(0, 69), (0, 80), (44, 80), (44, 66), (21, 0), (9, 0), (33, 69)]]
    g["8"] = [[(0, 0, O), (0, 35), (5, 40), (0, 45), (0, 80, O), (44, 80, O), *waist, (44, 0, O)], box(11, 45.5, 33, 69), box(11, 11, 33, 34.5)]
    g["9"] = [[(44 - k[0], 80 - k[1], *k[2:]) for k in contour] for contour in g["6"]]

    g["A"] = [[(0, 0), (0, 66), (17, 80), (27, 80), (44, 66), (44, 0), (33, 0), (33, 22), (11, 22), (11, 0)],
              [(11, 33), (11, 61), (21, 69), (23, 69), (33, 61), (33, 33)]]
    g["B"] = [[(0, 0), (0, 80), (44, 80, O), *waist, (44, 0, O)], box(11, 45.5, 33, 69, None), box(11, 11, 33, 34.5, None)]
    g["C"] = [[(0, 0, O), *end, (11, 11, I), (33, 11, I), (33, 22), (44, 22), (44, 0, O)]]
    g["D"] = [[(0, 0), (0, 80), (44, 80, O), (44, 0, O)], box(11, 11, 33, 69, None)]
    g["E"] = [[(0, 0), (0, 80), (42, 80), (42, 69), (11, 69), (11, 45.5), (36, 45.5), (36, 34.5), (11, 34.5), (11, 11), (42, 11), (42, 0)]]
    g["F"] = [[(0, 0), (0, 80), (42, 80), (42, 69), (11, 69), (11, 45.5), (36, 45.5), (36, 34.5), (11, 34.5), (11, 0)]]
    g["G"] = [[(0, 0, O), *end, (11, 11, I), (33, 11, I), (33, 32), (22, 32), (22, 43), (44, 43), (44, 0, O)]]
    g["H"] = [[(0, 0), (0, 80), (11, 80), (11, 45.5), (33, 45.5), (33, 80), (44, 80), (44, 0), (33, 0), (33, 34.5), (11, 34.5), (11, 0)]]
    g["I"] = [box(16.5, 0, 27.5, 80, None, None)]
    g["J"] = [[*tail, (33, 80), (44, 80), (44, 0, O)]]
    g["K"] = [[(0, 0), (0, 80), (11, 80), (11, 49), (30.5, 80), (43.5, 80), (20.5, 43.5), (44, 0), (31, 0), (13, 33.5), (11, 30.3), (11, 0)]]
    g["L"] = [[(0, 0), (0, 80), (11, 80), (11, 11), (42, 11), (42, 0)]]
    g["M"] = [[(0, 0), (0, 80), (11, 80), (22, 56), (33, 80), (44, 80), (44, 0), (33, 0), (33, 54), (26, 38), (18, 38), (11, 54), (11, 0)]]
    g["N"] = [[(0, 0), (0, 80), (11, 80), (33, 30), (33, 80), (44, 80), (44, 0), (33, 0), (11, 50), (11, 0)]]
    g["P"] = [[(0, 0), (0, 80), (44, 80, O), (44, 32, O), (11, 32), (11, 0)], box(11, 43, 33, 69, None)]
    g["R"] = [[(0, 0), (0, 80), (44, 80, O), (44, 42), (30, 32), (44, 0), (32, 0), (18, 32), (11, 32), (11, 0)], box(11, 43, 33, 69, None)]
    g["S"] = [[*tail, (33, 34.5, I), (0, 34.5, O), *end, (11, 45.5, I), (44, 45.5, O), (44, 0, O)]]
    g["T"] = [[(16.5, 0), (16.5, 69), (0, 69), (0, 80), (44, 80), (44, 69), (27.5, 69), (27.5, 0)]]
    g["U"] = [[(0, 0, O), (0, 80), (11, 80), (11, 11, I), (33, 11, I), (33, 80), (44, 80), (44, 0, O)]]
    g["V"] = [[(16, 0), (0, 80), (11.5, 80), (22, 24), (32.5, 80), (44, 80), (28, 0)]]
    g["W"] = [[(0, 0), (0, 80), (11, 80), (11, 26), (18, 42), (26, 42), (33, 26), (33, 80), (44, 80), (44, 0), (33, 0), (22, 24), (11, 0)]]
    g["X"] = [[(0, 0), (15.5, 40), (0, 80), (12.5, 80), (22, 55), (31.5, 80), (44, 80), (28.5, 40), (44, 0), (31.5, 0), (22, 25), (12.5, 0)]]
    g["Y"] = [[(16.5, 0), (16.5, 36), (0, 80), (12, 80), (22, 52), (32, 80), (44, 80), (27.5, 36), (27.5, 0)]]
    g["Z"] = [[(0, 0), (0, 12), (30, 69), (0, 69), (0, 80), (44, 80), (44, 68), (14, 11), (44, 11), (44, 0)]]
    return g


def cut(corners):
    """The outline with its marked corners cut off. Both sides of such a corner run along x or y."""
    out = []
    for i, (x, y, *size) in enumerate(corners):
        if not size or not size[0]:
            out.append((x, y))
            continue
        for other in (corners[i - 1], corners[(i + 1) % len(corners)]):
            dx, dy = other[0] - x, other[1] - y
            assert (dx == 0) != (dy == 0), f"corner {x}, {y} is not square"
            out.append((x + size[0][0] * (dx > 0) - size[0][0] * (dx < 0), y + size[0][1] * (dy > 0) - size[0][1] * (dy < 0)))
    return out


def signed_area(points):
    return sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(points, points[1:] + points[:1])) / 2


def draw(contours):
    pen = TTGlyphPen(None)
    for i, contour in enumerate(contours):
        points = [(round((x + GAP / 2) * UNITS), round(y * UNITS)) for x, y in cut(contour)]
        if (signed_area(points) > 0) == (i == 0):  # TrueType: outer clockwise, holes counter-clockwise
            points.reverse()
        pen.moveTo(points[0])
        for p in points[1:]:
            pen.lineTo(p)
        pen.closePath()
    return pen.glyph()


def build(folder):
    glyphs, cmap = {".notdef": TTGlyphPen(None).glyph(), "space": TTGlyphPen(None).glyph()}, {32: "space", 160: "space"}
    metrics = {".notdef": (SPACE * 10, 0), "space": (SPACE * 10, 0)}
    names = dict(zip("0123456789", "zero one two three four five six seven eight nine".split()))
    for char, contours in sorted(characters().items()):
        name = names.get(char, char)
        glyphs[name] = glyph = draw(contours)
        glyph.recalcBounds(None)
        metrics[name] = (round((WIDTH + GAP) * UNITS), glyph.xMin)
        cmap[ord(char)] = cmap[ord(char.lower())] = name
    ps = FAMILY.replace(" ", "") + "-Regular"
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(glyphs))
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=ASCENT, descent=DESCENT)
    fb.setupNameTable({
        "copyright": "Copyright 2026 The Chirperland Licence Plate Font Authors",
        "familyName": FAMILY, "styleName": "Regular", "uniqueFontIdentifier": "0.100;" + ps,
        "fullName": FAMILY + " Regular", "version": "Version 0.100", "psName": ps,
        "licenseDescription": "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
        "licenseInfoURL": "https://openfontlicense.org",
    })
    fb.setupOS2(sTypoAscender=ASCENT, sTypoDescender=DESCENT, sTypoLineGap=0,
                usWinAscent=ASCENT, usWinDescent=-DESCENT, sCapHeight=CAP_UNITS, sxHeight=CAP_UNITS, fsType=0)
    fb.setupPost()
    fb.font["head"].fontRevision = 0.1
    fb.font["head"].created = fb.font["head"].modified = 3881347200  # fixed (2026-12-29), so that a second run gives the same file
    fb.font.recalcTimestamp = False
    out = Path(folder) / (ps.removesuffix("-Regular") + ".ttf")
    fb.save(out)
    print(out, len(glyphs), "glyphs")


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent)
