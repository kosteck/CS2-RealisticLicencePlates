"""Draws the backgrounds of the neutral template into country-and-vehicle-editor-page/neutral-template/images.

Plain light plates with a thin dark frame, as large as the places on the vehicles; no feature of any country.
Usage: python generate-neutral-template-plate-images.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

TARGET = Path(__file__).resolve().parents[2] / "country-and-vehicle-editor-page" / "neutral-template" / "images"
PX = 2            # pixels per mm
SS = 8            # supersampling
WHITE, BLACK = (240, 240, 236, 255), (18, 18, 18, 255)
EDGE = 2          # light edge outside the frame, mm
FRAME = 4         # inner side of the frame, from the edge of the plate
RADIUS = 8

PLATES = {"PlateLong": (520, 114), "PlateShort": (305, 114), "PlateMotorcycle": (190, 150)}


def background(width, height):
    k = PX * SS
    image = Image.new("RGBA", (width * k, height * k), (*WHITE[:3], 0))
    draw = ImageDraw.Draw(image)
    for inset, colour in ((0, WHITE), (EDGE, BLACK), (FRAME, WHITE)):
        draw.rounded_rectangle((inset * k, inset * k, (width - inset) * k - 1, (height - inset) * k - 1), (RADIUS - inset) * k, colour)
    return image.resize((width * PX, height * PX), Image.LANCZOS)


def main():
    TARGET.mkdir(parents=True, exist_ok=True)
    for name, size in PLATES.items():
        image = background(*size)
        image.save(TARGET / f"{name}.png")
        # MaskMap: R metallic 0, G occlusion 1, B detail 0, A smoothness 1 (scaled by the layout's smoothness)
        Image.new("RGBA", image.size, (0, 255, 0, 255)).save(TARGET / f"{name}_MaskMap.png")
        print("wrote", name, image.size)


if __name__ == "__main__":
    main()
