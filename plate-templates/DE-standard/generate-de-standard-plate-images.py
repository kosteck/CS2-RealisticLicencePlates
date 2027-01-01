"""Draws the backgrounds of the German plates into countries/DE/images.

Sizes in mm. The one-line plate follows FZV annex 4 (520 x 110 mm). The two-line plates are fitted to the room on the
vehicles: 190 x 150 instead of about 200 x 200 mm, and the reduced plate (255 x 130 mm) at 88 %.
The seals of the registration office are left out, like the sticker on the Polish plates.
Frame width, corner radius and the details of the blue field are set by eye.
Usage: python generate-de-standard-plate-images.py
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

PX = 2            # pixels per mm
SS = 8            # supersampling
WHITE, BLACK, BLUE, YELLOW = (240, 240, 236, 255), (18, 18, 18, 255), (0, 51, 153, 255), (255, 204, 0, 255)
FRAME = 3.5       # black frame, from the edge
RADIUS = 10

# band: right and lower edge of the blue field (None: full height), centre and radius of the circle of stars, box of the "D"
PLATES = {
    "PlateOneLine": dict(width=520, height=110, band=dict(right=45, bottom=None, circle=(24.5, 32, 13.5), d=(16.5, 70, 32.5, 94))),
    "PlateReduced": dict(width=224, height=114, band=dict(right=37, bottom=57, circle=(20.5, 19.5, 10), d=(14.5, 36, 26.5, 52))),
    "PlateMotorcycle": dict(width=190, height=150, band=dict(right=41, bottom=75, circle=(22.5, 24, 12.5), d=(15, 46, 30, 67))),
}


def background(width, height, band):
    k = PX * SS
    image = Image.new("RGBA", (width * k, height * k), (*BLACK[:3], 0))
    d = ImageDraw.Draw(image)

    def scaled(*values):
        return tuple(round(v * k) for v in values)

    d.rounded_rectangle((0, 0, width * k - 1, height * k - 1), RADIUS * k, BLACK)
    inner = scaled(FRAME, FRAME, width - FRAME, height - FRAME)
    d.rounded_rectangle(inner, (RADIUS - FRAME) * k, WHITE)
    right, bottom = band["right"], band["bottom"] or height - FRAME
    d.rounded_rectangle(scaled(FRAME, FRAME, right, bottom), (RADIUS - FRAME) * k, BLUE,
                        corners=(True, False, False, band["bottom"] is None))

    cx0, cy0, radius = band["circle"]
    for i in range(12):
        a = math.radians(30 * i)
        cx, cy = cx0 + radius * math.sin(a), cy0 - radius * math.cos(a)
        star = [((cx + r * math.sin(math.radians(36 * j))) * k, (cy - r * math.cos(math.radians(36 * j))) * k)
                for j in range(10) for r in [radius / 6 * (1 if j % 2 == 0 else 0.382)]]
        d.polygon(star, YELLOW)

    x0, y0, x1, y1 = band["d"]
    stroke = (y1 - y0) / 6
    for inset, colour in ((0, (255, 255, 255, 255)), (stroke, BLUE)):
        r = min((x1 - x0) * 0.49 - inset * 0.6, ((x1 - x0) / 2 - inset) * 0.98)   # PIL draws a notch above half the width
        d.rounded_rectangle(scaled(x0 + inset, y0 + inset, x1 - inset, y1 - inset), r * k, colour, corners=(False, True, True, False))
    return image.resize((width * PX, height * PX), Image.LANCZOS)


def main():
    folder = Path(__file__).resolve().parents[2] / "countries" / "DE" / "images"
    folder.mkdir(parents=True, exist_ok=True)
    for name, plate in PLATES.items():
        image = background(**plate)
        image.save(folder / f"{name}.png")
        # MaskMap: R metallic 0, G occlusion 1, B detail 0, A smoothness 1 (scaled by the layout's smoothness)
        Image.new("RGBA", image.size, (0, 255, 0, 255)).save(folder / f"{name}_MaskMap.png")
        print("wrote", name, image.size)


if __name__ == "__main__":
    main()
