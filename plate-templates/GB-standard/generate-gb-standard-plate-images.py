"""Draws the backgrounds of the British plates into countries/GB/images: white in front, yellow at the back.

Sizes in mm. 520 x 111 mm is the common size of car plates; the regulations only fix the characters and the margins.
The narrow plate is as long as a short number such as "AB 12" needs. The motorcycle plate is the common 229 x 178 mm at 83 %,
fitted to the room on the vehicles.
No band at the side (it is optional), no border and no marks of the maker, which nobody could read in the game.
Colours and corner radius are set by eye.
Usage: python generate-gb-standard-plate-images.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

PX = 2            # pixels per mm
SS = 8            # supersampling
WHITE, YELLOW, EDGE = (240, 240, 236), (246, 194, 18), 0.82  # EDGE: brightness of the thin edge
EDGE_WIDTH = 0.8
RADIUS = 6

PLATES = {"GbFrontWhite": (520, 111, WHITE), "GbRearYellow": (520, 111, YELLOW),
          "GbNarrowFrontWhite": (283, 111, WHITE), "GbNarrowRearYellow": (283, 111, YELLOW),
          "GbMotorcycleYellow": (189, 148, YELLOW)}


def background(width, height, colour):
    k = PX * SS
    edge = tuple(round(c * EDGE) for c in colour)
    image = Image.new("RGBA", (width * k, height * k), (*edge, 0))
    d = ImageDraw.Draw(image)
    d.rounded_rectangle((0, 0, width * k - 1, height * k - 1), RADIUS * k, (*edge, 255))
    inset = round(EDGE_WIDTH * k)
    d.rounded_rectangle((inset, inset, width * k - 1 - inset, height * k - 1 - inset), RADIUS * k - inset, (*colour, 255))
    return image.resize((width * PX, height * PX), Image.LANCZOS)


def main():
    folder = Path(__file__).resolve().parents[2] / "countries" / "GB" / "images"
    folder.mkdir(parents=True, exist_ok=True)
    for name, plate in PLATES.items():
        image = background(*plate)
        image.save(folder / f"{name}.png")
        # MaskMap: R metallic 0, G occlusion 1, B detail 0, A smoothness 1 (scaled by the layout's smoothness)
        Image.new("RGBA", image.size, (0, 255, 0, 255)).save(folder / f"{name}_MaskMap.png")
        print("wrote", name, image.size)


if __name__ == "__main__":
    main()
