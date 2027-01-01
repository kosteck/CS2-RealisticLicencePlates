"""Draws the plates of the test country TEST: white in front, yellow at the back, no real country's design.

Usage: python generate-test-country-plate-images.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

PX = 2  # pixels per mm
WHITE, YELLOW, BLACK = (240, 240, 236, 255), (240, 190, 20, 255), (18, 18, 18, 255)
PLATES = {"TestFrontWhite": (440, 114, WHITE), "TestRearYellow": (520, 114, YELLOW),
          "TestNarrowFrontWhite": (280, 114, WHITE), "TestNarrowRearYellow": (305, 114, YELLOW),
          "TestMotorcycleYellow": (190, 150, YELLOW)}


def main():
    folder = Path(__file__).parent / "TEST" / "images"
    folder.mkdir(parents=True, exist_ok=True)
    for name, (width, height, colour) in PLATES.items():
        size = width * PX, height * PX
        image = Image.new("RGBA", size, (*colour[:3], 0))
        ImageDraw.Draw(image).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), 20, colour, BLACK, 6)
        image.save(folder / f"{name}.png")
        Image.new("RGBA", size, (0, 255, 0, 255)).save(folder / f"{name}_MaskMap.png")


if __name__ == "__main__":
    main()
