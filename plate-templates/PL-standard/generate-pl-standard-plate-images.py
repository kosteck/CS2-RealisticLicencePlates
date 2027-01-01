"""Draws the backgrounds of the Polish plates into countries/PL/images.

Dimensions in mm from Dz.U. 2024 poz. 1709: figures 1, 2 (frame), 8 (EU band), 9, 10, 14 (character placement).
The validation sticker is left out on purpose.
Usage: python generate-pl-standard-plate-images.py
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

PX = 2            # pixels per mm in the atlas
SS = 8            # supersampling
WHITE, BLACK, BLUE, YELLOW = (240, 240, 236, 255), (18, 18, 18, 255), (0, 51, 153, 255), (255, 204, 0, 255)

# band: right and lower edge of the blue field, centre and radius of the circle of stars, top left corner of "PL"
CAR_BAND = dict(right=47, bottom=None, circle=(27, 35, 15), pl=(13.5, 70))
MOTORCYCLE_BAND = dict(right=42, bottom=77, circle=(24.5, 28, 13), pl=(11, 49))

PLATES = {
    "PlateLong": dict(width=520, height=114, band=CAR_BAND),
    "PlateShort": dict(width=305, height=114, band=CAR_BAND),
    "PlateMotorcycle": dict(width=190, height=150, band=MOTORCYCLE_BAND),
}


def background(width, height, band):
    k = PX * SS
    image = Image.new("RGBA", (width * k, height * k), (*WHITE[:3], 0))
    d = ImageDraw.Draw(image)

    def box(x0, y0, x1, y1, radius, colour):
        d.rounded_rectangle((x0 * k, y0 * k, x1 * k - 1, y1 * k - 1), radius * k, colour)

    box(0, 0, width, height, 10, WHITE)
    box(1.5, 1.5, width - 1.5, height - 1.5, 8.5, BLACK)          # frame: 4 mm of paint in a 7 mm rim
    box(5.5, 5.5, width - 5.5, height - 5.5, 4.5, WHITE)
    right, bottom = band["right"], band["bottom"] or height - 5.5
    box(5.5, 5.5, right, bottom, 4.5, BLUE)                  # blue reaches the frame, no white gap (2.5)
    d.rectangle((30 * k, 5.5 * k, right * k - 1, bottom * k - 1), BLUE)
    if band["bottom"]:
        d.rectangle((5.5 * k, 30 * k, right * k - 1, bottom * k - 1), BLUE)
    cx0, cy0, radius = band["circle"]
    for i in range(12):
        a = math.radians(30 * i)
        cx, cy = cx0 + radius * math.sin(a), cy0 - radius * math.cos(a)
        star = [(cx + r * math.sin(math.radians(36 * j)), cy - r * math.cos(math.radians(36 * j)))
                for j in range(10) for r in [radius / 6 * (1 if j % 2 == 0 else 0.382)]]
        d.polygon([(x * k, y * k) for x, y in star], YELLOW)
    x, y = band["pl"]                                        # "PL": 27 x 20 mm, stroke 4 mm
    white = (255, 255, 255, 255)

    def rect(x0, y0, x1, y1, colour=white):
        d.rectangle(((x + x0) * k, (y + y0) * k, (x + x1) * k - 1, (y + y1) * k - 1), colour)

    r = 11.25 / 2
    rect(0, 0, 13.5 - r, 11.25)
    d.ellipse(((x + 13.5 - 2 * r) * k, y * k, (x + 13.5) * k - 1, (y + 2 * r) * k - 1), white)
    rect(4, 4, 13.5 - r, 7.25, BLUE)
    d.ellipse(((x + 13.5 - r - 1.625) * k, (y + 4) * k, (x + 13.5 - r + 1.625) * k - 1, (y + 7.25) * k - 1), BLUE)
    rect(0, 0, 4, 20)
    rect(15.75, 0, 19.75, 20)
    rect(15.75, 16, 27, 20)
    return image.resize((width * PX, height * PX), Image.LANCZOS)


def main():
    folder = Path(__file__).resolve().parents[2] / "countries" / "PL" / "images"
    folder.mkdir(parents=True, exist_ok=True)
    for name, plate in PLATES.items():
        image = background(**plate)
        image.save(folder / f"{name}.png")
        # MaskMap: R metallic 0, G occlusion 1, B detail 0, A smoothness 1 (scaled by the layout's smoothness)
        Image.new("RGBA", image.size, (0, 255, 0, 255)).save(folder / f"{name}_MaskMap.png")
        print("wrote", name, image.size)


if __name__ == "__main__":
    main()
