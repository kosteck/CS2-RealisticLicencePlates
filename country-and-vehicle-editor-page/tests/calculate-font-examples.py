"""Expected values for the font tests of the page, read with fontTools (4.63.0 on 2026-12-28).

    python country-and-vehicle-editor-page/tests/calculate-font-examples.py

Places of the text are calculated here a second time, in exact fractions, from the description in research R3 of specification 003.
"""
import json
import math
from fractions import Fraction
from pathlib import Path

from fontTools.ttLib import TTFont

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
CASES = [
    ("countries/PL", "WD 5LA52"), ("countries/PL", "GA 11111"), ("countries/DE", "WWW MM 8888"),
    ("countries/GB", "LA60 TAV"), ("countries/UA", "AC 5170 CC"), ("countries/US_CA", "8KQR472"), ("tests/countries/TEST", "VP 96633"),
]


def place(font, text, field, capital_to_j):
    cmap, glyf, hmtx, hhea = font.getBestCmap(), font["glyf"], font["hmtx"], font["hhea"]
    assert not {"GPOS", "kern"} & set(font.keys()), "kerning is not calculated here"
    line = hhea.ascent - hhea.descent

    def box(name, scale):
        g = glyf[name]
        if g.numberOfContours == 0:
            return 0, 0, 0, 0
        return math.floor(g.xMin * scale), math.floor(-g.yMax * scale), math.ceil(g.xMax * scale), math.ceil(-g.yMin * scale)

    at_100 = Fraction(100, line)
    j = box(cmap[ord("Á")] if ord("Á") in cmap else cmap[ord("A")], at_100)[3] - box(cmap[ord("j")], at_100)[1]
    height = Fraction(100 * 45, j)
    scale = height / line
    pen, edges, pens = Fraction(0), [], []
    for c in text:
        left, _, right, _ = box(cmap[ord(c)], scale)
        edges += [pen + left - 2, pen + right + 2]
        pens.append(pen)
        pen += Fraction(int(scale * hmtx[cmap[ord(c)]][0] * 10), 10)
    pixel = Fraction(9, 400) * Fraction(field["capitalHeight"]) / (Fraction(10125, 10000) * Fraction(capital_to_j))
    width = (max(edges) - min(edges)) * pixel
    squeeze = min(Fraction(1), (Fraction(field["right"]) - Fraction(field["left"]) + 4) / width)
    centre = (Fraction(field["left"]) + Fraction(field["right"])) / 2
    return {
        "squeeze": float(squeeze),
        "x": [round(float(centre + (p - (max(edges) + min(edges)) / 2) * pixel * squeeze), 4) for p in pens],
        "baseline": round(float(Fraction(field["middle"]) + glyf[cmap[ord("H")]].yMax * scale / 2 * pixel), 4),
    }


def main():
    fonts, places = [], []
    for folder, text in CASES:
        country = json.loads((ROOT / folder / "country.json").read_text("utf-8"))
        for entry in country["fonts"].values():
            path = f"{folder}/{entry['file']}"
            if any(f["file"] == path for f in fonts):
                continue
            font = TTFont(ROOT / path)
            cmap, glyf = font.getBestCmap(), font["glyf"]
            fonts.append({
                "file": path, "ascent": font["hhea"].ascent, "descent": font["hhea"].descent,
                "characters": "".join(chr(c) for c in sorted(cmap) if c < 0x250),
                "capitalToJ": round(glyf[cmap[72]].yMax / glyf[cmap[106]].yMax, 4),
                "A": [font["hmtx"][cmap[65]][0], *(getattr(glyf[cmap[65]], k) for k in ("xMin", "yMin", "xMax", "yMax"))],
            })
        design = country["designs"][country["slots"]["Front"]]
        field = next(t for t in design["texts"] if t["show"] == "number")
        entry = country["fonts"][field["font"]]
        places.append({"folder": folder, "text": text, "font": field["font"], "field": {k: field[k] for k in ("left", "right", "middle", "capitalHeight")},
                       "capitalToJ": entry["capitalToJ"], **place(TTFont(ROOT / folder / entry["file"]), text, field, entry["capitalToJ"])})
    lines = lambda items: ",\n".join("    " + json.dumps(i, ensure_ascii=False) for i in items)
    (HERE / "font-examples.json").write_text('{\n  "fonts": [\n' + lines(fonts) + '\n  ],\n  "places": [\n' + lines(places) + "\n  ]\n}\n", "utf-8", newline="\n")


if __name__ == "__main__":
    main()
