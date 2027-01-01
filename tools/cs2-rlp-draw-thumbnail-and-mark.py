"""Draws the Paradox Mods thumbnail (JPG, 1080 x 1080) and the mark of the mod (SVG) from the data and fonts of the countries.

Usage: python tools/cs2-rlp-draw-thumbnail-and-mark.py [output folder]      (default: docs/cs2-rlp-visual-identity)
Needs Pillow, fontTools and Windows (the title is set in Segoe UI Bold). Colours and rules: docs/cs2-rlp-visual-identity/cs2-rlp-visual-identity-guide.md
"""
import json
import sys
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO = Path(__file__).resolve().parent.parent
SIZE = 1080
BACKGROUND, INK, PLATE, YELLOW = "#474d53", "#16191c", "#f0f1ec", "#f7c313"
PLATES = (("DE", "oneLine", "B  RL 2026", 44), ("GB", "rear", "LK75 RLP", 136), ("PL", "long", "KR 482KV", 44))  # country, design, number, left edge
PLATE_WIDTH, FIRST_TOP, GAP = 900, 60, 44
TITLE, TITLE_SIZE, TITLE_BOTTOM = ("Realistic", "Licence Plates"), 116, 44
SHADE_HEIGHT, SHADE = 330, 0.78  # the picture gets darker towards the lower edge, behind the title


def plate(country, design, number):
    """One plate with a single line of text, 6 pixels per millimetre."""
    scale, folder = 6, REPO / "countries" / country
    data = json.loads((folder / "country.json").read_text(encoding="utf-8"))
    design = data["designs"][design]
    image = Image.open(folder / design["background"]).convert("RGBA")
    image = image.resize((round(design["width"] * scale), round(design["height"] * scale)), Image.LANCZOS)
    text = design["texts"][0]
    file = str(folder / data["fonts"][text["font"]]["file"])
    box = ImageFont.truetype(file, 1000).getbbox("H")
    font = ImageFont.truetype(file, round(text["capitalHeight"] * scale * 1000 / (box[3] - box[1])))
    left, top, right, bottom = font.getbbox(number)
    ink = Image.new("RGBA", (right - left + 8, bottom - top + 8))
    ImageDraw.Draw(ink).text((4 - left, 4 - top), number, font=font, fill=text["colour"])
    room = round((text["right"] - text["left"]) * scale)
    if ink.width > room:
        ink = ink.resize((room, ink.height), Image.LANCZOS)
    centre = (text["left"] + text["right"]) / 2 * scale
    image.alpha_composite(ink, (round(centre - ink.width / 2), round(text["middle"] * scale - ink.height / 2)))
    return image


def with_shadow(picture, layer, offset, blur, strength):
    """Puts a full-size transparent layer and its shadow on the picture."""
    alpha = layer.getchannel("A").point(lambda a: round(a * strength))
    moved = Image.new("L", picture.size)
    moved.paste(alpha, offset)
    picture.paste("black", (0, 0), moved.filter(ImageFilter.GaussianBlur(blur)))
    picture.paste(layer, (0, 0), layer)


def thumbnail():
    picture, top = Image.new("RGB", (SIZE, SIZE), BACKGROUND), FIRST_TOP
    for country, design, number, left in PLATES:
        image = plate(country, design, number)
        image = image.resize((PLATE_WIDTH, round(image.height * PLATE_WIDTH / image.width)), Image.LANCZOS)
        layer = Image.new("RGBA", picture.size)
        layer.paste(image, (left, top))
        with_shadow(picture, layer, (0, 8), 10, 0.5)
        top += image.height + GAP
    shade = Image.new("L", (1, SHADE_HEIGHT))
    shade.putdata([round(255 * SHADE * y / SHADE_HEIGHT) for y in range(SHADE_HEIGHT)])
    picture.paste("black", (0, SIZE - SHADE_HEIGHT), shade.resize((SIZE, SHADE_HEIGHT)))
    font, layer = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", TITLE_SIZE), Image.new("RGBA", picture.size)
    for i, line in enumerate(reversed(TITLE)):
        baseline = SIZE - TITLE_BOTTOM - 13 - i * round(TITLE_SIZE * 1.06)
        ImageDraw.Draw(layer).text((SIZE / 2, baseline), line, font=font, fill="white", anchor="ms")
    with_shadow(picture, layer, (3, 5), 5, 0.65)
    return picture


def mark():
    """The left end of a plate: yellow band and the R of the Polish plate font, a little bolder so that it holds at 16 px."""
    font = TTFont(REPO / "countries/PL/fonts/PolishLicencePlate.ttf")
    glyphs, names = font.getGlyphSet(), font.getBestCmap()
    bounds = BoundsPen(glyphs)
    glyphs[names[ord("H")]].draw(bounds)
    scale, path = 100 / bounds.bounds[3], SVGPathPen(glyphs, lambda v: f"{v:.1f}")
    glyphs[names[ord("R")]].draw(TransformPen(path, (scale, 0, 0, -scale, 0, 100)))
    return f"""<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Realistic Licence Plates" viewBox="0 0 128 128">
  <rect width="128" height="128" rx="24" fill="{PLATE}"/>
  <rect x="4" y="4" width="120" height="120" rx="20" fill="{INK}"/>
  <rect x="12" y="12" width="104" height="104" rx="14" fill="{PLATE}"/>
  <path d="M26 12H42V116H26A14 14 0 0 1 12 102V26A14 14 0 0 1 26 12Z" fill="{YELLOW}"/>
  <path transform="translate(48.5 26) scale(0.76)" d="{path.getCommands()}" fill="{INK}" stroke="{INK}" stroke-width="4"/>
</svg>
"""


if __name__ == "__main__":
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / "docs/cs2-rlp-visual-identity"
    out.mkdir(parents=True, exist_ok=True)
    thumbnail().save(out / "cs2-rlp-paradox-mods-thumbnail.jpg", quality=93)
    (out / "cs2-rlp-mark.svg").write_text(mark(), encoding="utf-8", newline="\n")
