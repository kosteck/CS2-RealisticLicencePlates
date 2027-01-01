"""Draws the Polish plate typefaces (car and motorcycle) from the dimensions in Dz.U. 2024 poz. 1709 and writes TTF files.

Capitals are always 800 font units high: 1 mm on the plate = 10 units for car plates, 17.8 for motorcycle plates.
Car: letters 47 x 80 mm, stroke 9; digits 43 x 80 mm, stroke 10. Motorcycle: letters and digits 28 x 45 mm, stroke 7 (figure 7).
Narrow glyphs sit in full-width substitute rectangles (figure 27).
Terminal cuts of C, G, J, S, 2, 3 and 5 have no angle in the act: they are cut radially at the edge of the glyph rectangle.
The act gives no measures for 3, 5 and 8 of the motorcycle face: they follow the construction of the car digits.
Q does not appear on Polish plates and is not drawn.
Usage: python generate-polish-licence-plate-font.py [output folder]
"""
import math
import sys
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

CAP_UNITS, ASCENT, DESCENT = 800, 900, -100  # font units; capitals fill 80 % of the line, which the WE text scale relies on

# Table of figure 7 (letter: its measures a, b, c, d) and figure 27 (I, J, L, 1: offset in the substitute rectangle).
CAR = dict(H=80.0, letter_w=47.0, digit_w=43.0, S=9.0, D=10.0,
           A=(9.25, 15), B=(23, 21, 23.5), C=25, D_=26, F=(38, 35.5), G=(24.5, 22.5, 23, 28), I=19, J=(7, 30, 19), K=14,
           L=(2, 43), M=(9, 18), P=22.5, S_=(24.75, 22.25, 25.5), W=(9, 18, 37), Y=40,
           d1=(6, 25, 56), d2=22, d4=20, d5=(26, 2.5, 40.5, 32.2), d6=29.5, d8=(20, 58, 21.5, 26.5))
MOTORCYCLE = dict(H=45.0, letter_w=28.0, digit_w=28.0, S=7.0, D=7.0,
                  A=(7.2, 8.5), B=(14, 12.5, 13.5), C=15, D_=15, F=(23, 19), G=(15, 13, 13.5, 15), I=10.5, J=(2, 21, 13), K=11,
                  L=(0, 28), M=(7, 14), P=13, S_=(15, 13, 14), W=(6, 14, 22), Y=22.5,
                  d1=(4, 16, 31), d2=14.5, d4=11, d5=(15, 1.6, 26.4, 18.5), d6=16, d8=(12.5, 32.5, 13.5, 13.5))

# name: (measures, gap between glyphs, gap between area code and number), mm
FAMILIES = {
    "Polish Licence Plate": (CAR, 13.0, 42.0),                       # one-row plate, figure 9
    "Polish Licence Plate Reduced": (CAR, 7.0, 35.0),                # reduced plate, figure 10
    "Polish Licence Plate Motorcycle": (MOTORCYCLE, 14.0, 28.0),     # two rows, figure 14; its space is never used
}


def arc(cx, cy, r, a0, a1):
    """Quadratic segments from angle a0 to a1 (degrees)."""
    n = max(1, math.ceil(abs(a1 - a0) / 22.5))
    step = math.radians((a1 - a0) / n)
    out = [("p", cx + r * math.cos(math.radians(a0)), cy + r * math.sin(math.radians(a0)))]
    for i in range(n):
        a = math.radians(a0) + step * i
        rc = r / math.cos(step / 2)
        out.append(("c", cx + rc * math.cos(a + step / 2), cy + rc * math.sin(a + step / 2)))
        out.append(("p", cx + r * math.cos(a + step), cy + r * math.sin(a + step)))
    return out


def path(*items):
    out = []
    for item in items:
        for p in item if isinstance(item, list) else [("p", *item)]:
            if out and p[0] == "p" == out[-1][0] and math.dist(p[1:], out[-1][1:]) < 0.02:
                continue
            out.append(p)
    if math.dist(out[0][1:], out[-1][1:]) < 0.02:
        out.pop()
    return out


def rect(x0, y0, x1, y1):
    return path((x0, y0), (x0, y1), (x1, y1), (x1, y0))


def stadium(cx, r, y_low, y_high):
    return path(arc(cx, y_high, r, 180, 0), arc(cx, y_low, r, 0, -180))


def solve(f, lo, hi):
    """Bisection for an increasing or decreasing f."""
    sign = f(lo) < 0
    for _ in range(80):
        mid = (lo + hi) / 2
        if (f(mid) < 0) == sign:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def acosd(v):
    return math.degrees(math.acos(v))


def slanted_width(span, height, stroke):
    """Horizontal width w of a diagonal stroke that covers `span` in total over `height`."""
    return solve(lambda w: w - stroke * math.hypot(1, (span - w) / height), 0, span)


def letters(c):
    W, H, S = c["letter_w"], c["H"], c["S"]
    m, top_bar = W / 2, H - S
    g = {}

    a, b = c["A"]
    run = (m - a / 2) / H
    top = (m - a) / run
    A_outer = path((0, 0), (m - a / 2, H), (m + a / 2, H), (W, 0), (W - a, 0),
                   (W - a - run * b, b), (a + run * b, b), (a, 0))
    A_hole = path((a + run * (b + S), b + S), (m, top), (W - a - run * (b + S), b + S))
    g["A"] = [A_outer, A_hole]
    g["V"] = [path((0, H), (m - a / 2, 0), (m + a / 2, 0), (W, H), (W - a, H), (m, H - top), (a, H))]

    # B: upper bowl touches the top, lower bowl the bottom and the right edge
    x1, r1, r2 = c["B"]
    y1, x2, y2 = H - r1, W - r2, r2
    t = solve(lambda q: math.dist((x1 + r1 * math.cos(q), y1 + r1 * math.sin(q)), (x2, y2)) - r2,
              math.radians(-90), 0)
    px, py = x1 + r1 * math.cos(t), y1 + r1 * math.sin(t)
    t2 = math.degrees(math.atan2(py - y2, px - x2))
    g["B"] = [path((0, 0), (0, H), arc(x1, y1, r1, 90, math.degrees(t)), arc(x2, y2, r2, t2, -90)),
              path((S, y1 - r1 + S), (S, top_bar), arc(x1, y1, r1 - S, 90, -90)),
              path((S, S), (S, 2 * r2 - S), arc(x2, y2, r2 - S, 90, -90))]

    r = c["C"]
    e = acosd((W - r) / r)
    g["C"] = [path(arc(r, H - r, r, e, 180), arc(r, r, r, 180, 360 - e),
                   arc(r, r, r - S, 360 - e, 180), arc(r, H - r, r - S, 180, e))]
    r = c["D_"]
    g["D"] = [path((0, 0), (0, H), arc(W - r, H - r, r, 90, 0), arc(W - r, r, r, 0, -90)),
              path((S, S), (S, top_bar), arc(W - r, H - r, r - S, 90, 0), arc(W - r, r, r - S, 0, -90))]
    low, high = (H - S) / 2, (H + S) / 2
    g["E"] = [path((0, 0), (0, H), (W, H), (W, top_bar), (S, top_bar), (S, high), (W, high), (W, low),
                   (S, low), (S, S), (W, S), (W, 0))]
    f, b = c["F"]
    g["F"] = [path((0, 0), (0, H), (W, H), (W, top_bar), (S, top_bar), (S, b + S), (f, b + S), (f, b),
                   (S, b), (S, 0))]
    e = 22.5
    a, b, r, d = c["G"]
    g["G"] = [path(arc(a, H - r, r, e, 90), arc(b, H - b, b, 90, 180), arc(b, b, b, 180, 270),
                   arc(a, b, b, 270, 360), (W, d + S), (a, d + S), (a, d), (W - S, d),
                   arc(a, b, b - S, 360, 270), arc(b, b, b - S, 270, 180),
                   arc(b, H - b, b - S, 180, 90), arc(a, H - r, r - S, 90, e))]
    g["H"] = [path((0, 0), (0, H), (S, H), (S, high), (W - S, high), (W - S, H), (W, H), (W, 0),
                   (W - S, 0), (W - S, low), (S, low), (S, 0))]
    g["I"] = [rect(c["I"], 0, c["I"] + S, H)]
    j, a, r = c["J"]
    e = -acosd(-(a - r) / r)
    g["J"] = [path((j + a - S, H), (j + a, H), arc(j + a - r, r, r, 0, e), arc(j + a - r, r, r - S, e, 0))]

    k = c["K"]
    slope = (H / 2) / (W - k)
    w = S * math.hypot(1, 1 / slope)
    ny = H - slope * (W - w - S)
    g["K"] = [path((0, 0), (0, H), (S, H), (S, ny), (W - w, H), (W, H), (k, H / 2), (W, 0), (W - w, 0),
                   (S, H - ny), (S, 0))]
    x, a = c["L"]
    g["L"] = [path((x, 0), (x, H), (x + S, H), (x + S, S), (x + a, S), (x + a, 0))]

    a, b = c["M"]
    n = m - a / 2 - S
    s = solve(lambda q: H - b - n * q - S * math.hypot(1, q), 0, 6)
    g["M"] = [path((0, 0), (0, H), (S, H), (m, H - s * (m - S)), (W - S, H), (W, H), (W, 0), (W - S, 0),
                   (W - S, b + n * s), (m + a / 2, b), (m - a / 2, b), (S, b + n * s), (S, 0))]
    v = solve(lambda q: q - S * math.hypot(1, (H - q) / (W - 2 * S)), 0, H)
    g["N"] = [path((0, 0), (0, H), (S, H), (W - S, v), (W - S, H), (W, H), (W, 0), (W - S, 0),
                   (S, H - v), (S, 0))]
    g["O"] = [stadium(m, m, m, H - m), stadium(m, m - S, m, H - m)]
    r = c["P"]
    x, y, b = W - r, H - r, H - 2 * r
    g["P"] = [path((0, 0), (0, H), arc(x, y, r, 90, -90), (S, b), (S, 0)),
              path((S, b + S), (S, top_bar), arc(x, y, r - S, 90, -90))]
    w = slanted_width(W, H, S)
    run = (W - w) / H
    t = solve(lambda q: x + r * math.cos(q) - (W - run * (y + r * math.sin(q))),
              math.radians(-89), math.radians(-20))
    g["R"] = [path((0, 0), (0, H), arc(x, y, r, 90, math.degrees(t)), (W, 0), (W - w, 0),
                   (run * (H - b), b), (S, b), (S, 0)),
              path((S, b + S), (S, top_bar), arc(x, y, r - S, 90, -90))]

    a, b, r = c["S_"]
    e = acosd((W - a) / r)
    half = [arc(a, H - r, r, e, 90), arc(b, H - b, b, 90, 270), arc(a, b, b - S, 90, -90),
            arc(b, r, r - S, 270, 180 + e)]
    turned = [[(k, W - x, H - y) for k, x, y in part] for part in half]
    g["S"] = [path(*half, *turned)]
    left, right = (W - S) / 2, (W + S) / 2
    g["T"] = [path((0, top_bar), (0, H), (W, H), (W, top_bar), (right, top_bar), (right, 0), (left, 0), (left, top_bar))]
    g["U"] = [path((0, H), arc(m, m, m, 180, 360), (W, H), (W - S, H), arc(m, m, m - S, 360, 180), (S, H))]

    a, b, span = c["W"]
    x0, peak, l = (W - span) / 2, H - b, m - a / 2
    s = solve(lambda q: peak - (l - x0 - a) * q - S * math.hypot(1, q), 0, 8)
    # inner edge of the left stem x = a + x0 * (H - y) / H meets the diagonal y = peak + s * (x - l)
    y = solve(lambda q: q - peak - s * (a + x0 * (H - q) / H - l), 0, H)
    x = a + x0 * (H - y) / H
    g["W"] = [path((0, H), (x0, 0), (x0 + a, 0), (m, s * (m - x0 - a)), (W - x0 - a, 0), (W - x0, 0), (W, H), (W - a, H),
                   (W - x, y), (m + a / 2, peak), (l, peak), (x, y), (a, H))]
    w = slanted_width(W, H, S)
    n = m / (W - w) * H
    g["X"] = [path((0, 0), ((W - w) / 2, H / 2), (0, H), (w, H), (m, n), (W - w, H), (W, H),
                   ((W + w) / 2, H / 2), (W, 0), (W - w, 0), (m, H - n), (w, 0))]
    a = c["Y"]
    w = S * math.hypot(1, left / (H - a))
    g["Y"] = [path((left, 0), (left, a), (0, H), (w, H), (m, H - (m - w) * (H - a) / left), (W - w, H), (W, H),
                   (right, a), (right, 0))]
    w = slanted_width(W, H - 2 * S, S)
    g["Z"] = [path((0, 0), (0, S), (W - w, top_bar), (0, top_bar), (0, H), (W, H), (W, top_bar), (w, S), (W, S), (W, 0))]
    return g


def digits(c):
    W, H, D = c["digit_w"], c["H"], c["D"]
    m = W / 2
    g = {"0": [stadium(m, m, m, H - m), stadium(m, m - D, m, H - m)]}

    x0, a, b = c["d1"]
    dx, dy = a - D, H - b
    n = math.hypot(dx, dy)
    cx, cy = dy / n * D, b - dx / n * D
    g["1"] = [path((x0, b), (x0 + dx, H), (x0 + a, H), (x0 + a, 0), (x0 + dx, 0),
                   (x0 + dx, cy + (dx - cx) * dy / dx), (x0 + cx, cy))]

    r = c["d2"]
    cx, cy, ri = W - r, H - r, r - D
    dist, ang = math.hypot(cx, cy - D), math.degrees(math.atan2(cy - D, cx))
    th = ang - math.degrees(math.asin(ri / dist))
    a = th - 90
    ox, oy = cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))
    e = acosd(-cx / r)
    g["2"] = [path((0, 0), (0, D), arc(cx, cy, ri, a, e), arc(cx, cy, r, e, a),
                   (ox - (oy - D) / math.tan(math.radians(th)), D), (W, D), (W, 0))]

    r = (H + D) / 4
    cx = W - r
    e, waist = acosd(max(-cx / r, -.92)), math.degrees(math.asin((H / 2 - r) / r))
    g["3"] = [path(arc(cx, H - r, r, e, -waist), arc(cx, r, r, waist, -e), arc(cx, r, r - D, -e, 90),
                   arc(cx, H - r, r - D, -90, e))]

    a, x = c["d4"], W - D
    b = a + D
    w = D * math.hypot(x, H - b) / (H - b)
    g["4"] = [path((x, 0), (x, a), (0, a), (0, b), (x, H), (W, H), (W, 0)),
              path((w, b), (x, b + (x - w) * (H - b) / x), (x, b))]

    r, left, right, drop = c["d5"]
    cx, cy = W - r, r
    e = acosd(-cx / r)
    g["5"] = [path((left, H), (right, H), (right, H - D), (left + D, H - D), arc(cx, cy, r, acosd((left + D - cx) / r), -e),
                   arc(cx, cy, r - D, -e, 120), (left, H - drop))]

    cy, r, ri = c["d6"], m, m - D
    dist, ang = math.hypot(W - m, H - cy), math.degrees(math.atan2(H - cy, W - m))
    th = ang - math.degrees(math.asin(ri / dist))
    w = D / math.sin(math.radians(th))
    g["6"] = [path((W, H), (W - w, H), arc(m, cy, r, th + 90, 180), arc(m, m, r, 180, 360),
                   arc(m, cy, r, 0, th + 90 - acosd(ri / r))),
              stadium(m, ri, m, cy)]
    g["9"] = [[(k, W - x, H - y) for k, x, y in contour] for contour in g["6"]]

    w = slanted_width(W, H - D, D)
    g["7"] = [path((0, H - D), (0, H), (W, H), (W, H - D), (w, 0), (0, 0), (W - w, H - D))]

    # 8: upper bowl radius u with centres at H - u and uy, lower bowl radius l with centres at l and ly
    u, uy, l, ly = c["d8"]
    t = solve(lambda q: math.hypot(u * math.cos(q), uy + u * math.sin(q) - ly) - l, math.radians(-90), 0)
    a = math.degrees(t)
    b = math.degrees(math.atan2(uy + u * math.sin(t) - ly, u * math.cos(t)))
    g["8"] = [path(arc(m, H - u, u, 180, 0), arc(m, uy, u, 0, a), arc(m, ly, l, b, 0),
                   arc(m, l, l, 0, -180), arc(m, ly, l, 180, 180 - b), arc(m, uy, u, 180 - a, 180)),
              stadium(m, u - D, uy, H - u), stadium(m, l - D, l, ly)]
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
        pts = [(c, (round((x + shift) * units), round(y * units))) for c, x, y in contour]
        pen.moveTo(pts[0][1])
        off = []
        for c, p in pts[1:] + pts[:1]:
            if c == "c":
                off.append(p)
            elif off:
                pen.qCurveTo(*off, p)
                off = []
            else:
                pen.lineTo(p)
        pen.closePath()
    return pen.glyph()


def build(family, measures, gap, group_gap, folder):
    units = CAP_UNITS / measures["H"]  # per mm
    glyphs, metrics, cmap = {".notdef": TTGlyphPen(None).glyph(), "space": TTGlyphPen(None).glyph()}, {}, {32: "space", 160: "space"}
    space = round((group_gap - gap) * units)
    metrics[".notdef"] = metrics["space"] = (space, 0)
    names = dict(zip("0123456789", "zero one two three four five six seven eight nine".split()))
    for source, width in ((letters(measures), measures["letter_w"]), (digits(measures), measures["digit_w"])):
        for char, contours in source.items():
            name = names.get(char, char)
            glyph = draw(contours, gap / 2, units)
            glyphs[name] = glyph
            glyph.recalcBounds(None)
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
        "copyright": "Copyright 2026 The Polish Licence Plate Font Authors",
        "familyName": family, "styleName": "Regular", "uniqueFontIdentifier": "0.100;" + ps,
        "fullName": family + " Regular", "version": "Version 0.100", "psName": ps,
        "description": "Drawn from the dimensions in the Polish regulation Dz.U. 2024 poz. 1709.",
        "licenseDescription": "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
        "licenseInfoURL": "https://openfontlicense.org",
    })
    fb.setupOS2(sTypoAscender=ASCENT, sTypoDescender=DESCENT, sTypoLineGap=0,
                usWinAscent=ASCENT, usWinDescent=-DESCENT, sCapHeight=CAP_UNITS, sxHeight=CAP_UNITS, fsType=0)
    fb.setupPost()
    fb.font["head"].fontRevision = 0.1
    out = Path(folder) / (ps.removesuffix("-Regular") + ".ttf")
    fb.save(out)
    print(out, len(glyphs), "glyphs")


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent
    for name, parameters in FAMILIES.items():
        build(name, *parameters, target)
