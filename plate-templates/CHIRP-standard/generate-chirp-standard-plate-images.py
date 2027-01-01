"""Draws the backgrounds of the plates of the fictional country Chirperland.

Light plates with the emblem of the game (the hexagon of the logo of Cities: Skylines II): CHIRP has it between the two groups of
characters, CHIRP_BAND on a slanted dark blue band at the left.
The emblem is a mark of Paradox Interactive: see countries/CHIRP/SOURCES.md.
Usage: python generate-chirp-standard-plate-images.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
PX = 2            # pixels per mm
SS = 8            # supersampling
WHITE, INK, BLUE, NAVY = (240, 240, 236, 255), (20, 32, 43, 255), (21, 150, 189, 255), (18, 57, 91, 255)
EDGE = 2          # light edge outside the frame, mm
FRAME = 5         # inner side of the frame, from the edge of the plate
RADIUS = 9

# The four parts of the emblem, traced from the logo; units of its picture at double size, y down
EMBLEM = [[(229, 119), (229, 193), (149, 239), (149, 322), (95, 291), (85, 273), (85, 212), (95, 196)],
          [(246, 119), (379, 194), (390, 212), (390, 275), (246, 193)],
          [(85, 304), (229, 386), (229, 461), (95, 385), (85, 367)],
          [(326, 257), (379, 288), (390, 306), (390, 367), (379, 385), (246, 461), (246, 386), (326, 341)]]
EMBLEM_CENTRE, EMBLEM_HEIGHT = (237.5, 290), 342

# emblem: x and y of the centre, height. band: right edge at the top and at the bottom
PLATES = {
    "PlateLong": dict(size=(520, 114), emblem=(260, 57, 62)),
    "PlateShort": dict(size=(305, 114), emblem=(152.5, 57, 46)),
    "PlateMotorcycle": dict(size=(190, 150), emblem=(38, 75, 46)),
}
BAND_PLATES = {
    "PlateLong": dict(size=(520, 114), emblem=(39, 57, 58), band=(92, 66)),
    "PlateShort": dict(size=(305, 114), emblem=(29, 57, 40), band=(62, 48)),
    "PlateMotorcycle": dict(size=(190, 150), emblem=(28, 75, 42), band=(64, 40)),
}


def background(size, emblem, band=None):
    k = PX * SS
    width, height = size
    image = Image.new("RGBA", (width * k, height * k), (*WHITE[:3], 0))
    draw = ImageDraw.Draw(image)

    def plate(inset, colour):
        draw.rounded_rectangle((inset * k, inset * k, (width - inset) * k - 1, (height - inset) * k - 1), (RADIUS - inset) * k, colour)

    plate(0, WHITE)
    plate(EDGE, NAVY if band else INK)
    if band:                                     # the left part of the frame's area stays dark
        inner = Image.new("L", image.size, 0)
        mask = ImageDraw.Draw(inner)
        mask.rounded_rectangle((FRAME * k, FRAME * k, (width - FRAME) * k - 1, (height - FRAME) * k - 1), (RADIUS - FRAME) * k, 255)
        mask.polygon([(0, 0), (band[0] * k, 0), (band[1] * k, height * k), (0, height * k)], 0)
        image.paste(WHITE, mask=inner)
    else:
        plate(FRAME, WHITE)

    x, y, high = emblem
    scale = high / EMBLEM_HEIGHT
    for part in EMBLEM:
        draw.polygon([((x + (px - EMBLEM_CENTRE[0]) * scale) * k, (y + (py - EMBLEM_CENTRE[1]) * scale) * k) for px, py in part], WHITE if band else BLUE)
    return image.resize((width * PX, height * PX), Image.LANCZOS)


def write(plates, folder):
    folder.mkdir(parents=True, exist_ok=True)
    for name, plate in plates.items():
        image = background(**plate)
        image.save(folder / f"{name}.png")
        # MaskMap: R metallic 0, G occlusion 1, B detail 0, A smoothness 1 (scaled by the layout's smoothness)
        Image.new("RGBA", image.size, (0, 255, 0, 255)).save(folder / f"{name}_MaskMap.png")
    print("wrote", folder)


if __name__ == "__main__":
    write(PLATES, ROOT / "countries" / "CHIRP" / "images")
    write(BAND_PLATES, ROOT / "countries" / "CHIRP_BAND" / "images")
