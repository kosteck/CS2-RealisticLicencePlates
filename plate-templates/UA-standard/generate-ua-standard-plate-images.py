"""Draws the backgrounds of the Ukrainian plates into countries/UA/images.

Sizes in mm, from order No. 166 of the Ministry of Internal Affairs of 2 March 2021, annex 2 (edition of 16 December 2025):
- one line: 520 x 112
- reduced: 300 x 150 at 76 %, to fit the 114 mm the vehicles leave
- motorcycle: the two-row plate of 140 x 114 at 131.5 %, about as large as the other countries' motorcycle plates
Frame width, corner radius and the details of the blue field are set by eye.
Usage: python generate-ua-standard-plate-images.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

COUNTRY = Path(__file__).resolve().parents[2] / "countries" / "UA"
FONT = COUNTRY / "fonts" / "UkrainianLicensePlateFont-Regular.ttf"
PX = 2            # pixels per mm
SS = 8            # supersampling
WHITE, BLACK, BLUE = (240, 240, 236, 255), (18, 18, 18, 255), (0, 51, 153, 255)
FLAG_BLUE, FLAG_YELLOW = (0, 120, 215, 255), (255, 215, 0, 255)
EDGE = 2          # white edge outside the frame
FRAME = 5.5       # inner side of the black frame, from the edge of the plate
RADIUS = 10

# band: right and lower edge of the blue field (None: full height), box of the flag, box of "UA"
PLATES = {
    "PlateOneLine": dict(width=520, height=112, band=dict(right=42, bottom=None, flag=(11, 21, 37, 38), ua=(10, 71, 38, 89))),
    "PlateReduced": dict(width=228, height=114, band=dict(right=35, bottom=58, flag=(10, 11, 30.5, 24.5), ua=(9.5, 37, 31, 51))),
    "PlateMotorcycle": dict(width=184, height=150, band=dict(right=41, bottom=76, flag=(11, 14, 35.5, 30), ua=(10.5, 50, 36, 67))),
}


def lettering(text, width, height, colour):
    """The text in the font of the plates, stretched to the given size in pixels."""
    font = ImageFont.truetype(str(FONT), height * 2)
    ink = Image.new("L", (round(font.getlength(text)) + height, height * 4))
    ImageDraw.Draw(ink).text((height // 2, height // 2), text, font=font, fill=255)
    ink = ink.crop(ink.getbbox()).resize((width, height), Image.LANCZOS)
    image = Image.new("RGBA", ink.size, colour)
    image.putalpha(ink)
    return image


def background(width, height, band):
    k = PX * SS
    image = Image.new("RGBA", (width * k, height * k), (*WHITE[:3], 0))
    d = ImageDraw.Draw(image)

    def scaled(*values):
        return tuple(round(v * k) for v in values)

    d.rounded_rectangle((0, 0, width * k - 1, height * k - 1), RADIUS * k, WHITE)
    d.rounded_rectangle(scaled(EDGE, EDGE, width - EDGE, height - EDGE), (RADIUS - EDGE) * k, BLACK)
    d.rounded_rectangle(scaled(FRAME, FRAME, width - FRAME, height - FRAME), (RADIUS - FRAME) * k, WHITE)
    d.rounded_rectangle(scaled(FRAME, FRAME, band["right"], band["bottom"] or height - FRAME), (RADIUS - FRAME) * k, BLUE,
                        corners=(True, False, False, band["bottom"] is None))

    x0, y0, x1, y1 = band["flag"]
    d.rectangle(scaled(x0, y0, x1, (y0 + y1) / 2), FLAG_BLUE)
    d.rectangle(scaled(x0, (y0 + y1) / 2, x1, y1), FLAG_YELLOW)
    x0, y0, x1, y1 = scaled(*band["ua"])
    image.alpha_composite(lettering("UA", x1 - x0, y1 - y0, (255, 255, 255, 255)), (x0, y0))
    return image.resize((width * PX, height * PX), Image.LANCZOS)


def main():
    folder = COUNTRY / "images"
    folder.mkdir(parents=True, exist_ok=True)
    for name, plate in PLATES.items():
        image = background(**plate)
        image.save(folder / f"{name}.png")
        # MaskMap: R metallic 0, G occlusion 1, B detail 0, A smoothness 1 (scaled by the layout's smoothness)
        Image.new("RGBA", image.size, (0, 255, 0, 255)).save(folder / f"{name}_MaskMap.png")
        print("wrote", name, image.size)


if __name__ == "__main__":
    main()
