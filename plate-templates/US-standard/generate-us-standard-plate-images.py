"""Draws the backgrounds of the plates of states of the USA.

Simplified drawings of our own: names, mottos and colours of the states, no artwork of them (specs/006-usa-state-plates/research.md, R2).
Each state is one entry of STATES. On plates of cars the strips of MARGIN stay blank, because the body of some vehicles hides them (R3);
lettering that reaches into them or leaves the plate is refused.
Usage: python generate-us-standard-plate-images.py
"""
import importlib.util
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
PX = 2            # pixels per mm
SS = 8            # supersampling
CAR, MOTORCYCLE = (305, 152), (178, 102)
MARGIN = {CAR: (17, 15), MOTORCYCLE: (0, 0)}   # blank strip at the upper and at the lower edge, mm
RADIUS = {CAR: 12, MOTORCYCLE: 10}
WHITE, RED, BLUE = (240, 240, 238), (196, 32, 44), (28, 42, 104)
SCRIPT = Path(__file__).parent / "KaushanScript-Regular.ttf"


def lettering(text, font, middle, height, colour):
    """middle: of the ink, mm from the upper edge; height: of the ink. The text is centred on the plate."""
    return dict(text=text, font=font, middle=middle, height=height, colour=colour)


# State -> picture -> size and lettering. The number is written by the mod.
STATES = {
    "US_CA": {
        "UsCaCar": (CAR, [lettering("California", "script", 32, 26, RED), lettering("dmv.ca.gov", "plate", 125.5, 13, BLUE)]),
        "UsCaMotorcycle": (MOTORCYCLE, [lettering("California", "script", 21, 24, RED)]),
    },
}


def fonts():
    path = ROOT / "fonts" / "american-licence-plate-font" / "generate-american-licence-plate-font.py"
    spec = importlib.util.spec_from_file_location("american_licence_plate_font", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return {"plate": module.picture_font, "script": lambda: str(SCRIPT)}


def ink_of(text, file, height):
    """The lettering as a mask, cut to its ink. height in pixels."""
    box = ImageFont.truetype(file(), 1000).getbbox(text)
    font = ImageFont.truetype(file(), round(1000 * height / (box[3] - box[1])))
    box = font.getbbox(text)
    ink = Image.new("L", (box[2] - box[0], box[3] - box[1]))
    ImageDraw.Draw(ink).text((-box[0], -box[1]), text, font=font, fill=255)
    return ink.crop(ink.getbbox())


def check_margin(name, text, size, left, top, right, bottom):
    """All in mm."""
    above, below = MARGIN[size]
    if top < above or bottom > size[1] - below or left < 0 or right > size[0]:
        raise ValueError(f'{name}: "{text}" takes {left:.1f} to {right:.1f} mm across and {top:.1f} to {bottom:.1f} mm down; '
                         f"allowed are 0 to {size[0]} and {above} to {size[1] - below}")


def background(name, size, elements, files):
    k = PX * SS
    width, height = size
    image = Image.new("RGBA", (width * k, height * k), (*WHITE, 0))
    ImageDraw.Draw(image).rounded_rectangle((0, 0, width * k - 1, height * k - 1), RADIUS[size] * k, (*WHITE, 255))
    for element in elements:
        ink = ink_of(element["text"], files[element["font"]], element["height"] * k)
        left, top = round((width * k - ink.width) / 2), round(element["middle"] * k - ink.height / 2)
        check_margin(name, element["text"], size, left / k, top / k, (left + ink.width) / k, (top + ink.height) / k)
        image.paste((*element["colour"], 255), (left, top), ink)
    return image.resize((width * PX, height * PX), Image.LANCZOS)


def write(pictures, folder):
    files = fonts()
    images = {name: background(name, size, elements, files) for name, (size, elements) in pictures.items()}   # all or none
    folder.mkdir(parents=True, exist_ok=True)
    for name, image in images.items():
        image.save(folder / f"{name}.png")
        # MaskMap: R metallic 0, G occlusion 1, B detail 0, A smoothness 1 (scaled by the layout's smoothness)
        Image.new("RGBA", image.size, (0, 255, 0, 255)).save(folder / f"{name}_MaskMap.png")
    print("wrote", folder)


if __name__ == "__main__":
    for code, state in STATES.items():
        write(state, ROOT / "countries" / code / "images")
