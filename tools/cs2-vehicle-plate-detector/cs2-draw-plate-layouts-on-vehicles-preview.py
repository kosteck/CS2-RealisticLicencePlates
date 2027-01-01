"""Draws the plates of a country on the vehicle meshes, with sizes and places as in the mod and wide numbers of the country.

Usage: python cs2-draw-plate-layouts-on-vehicles-preview.py <country folder> <output.png> <prefab> [<prefab> ...]
       e.g. countries/PL preview.png Car01 Motorbike01
"""
import json
import math
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from cs2_vehicle_mesh_renderer import GROUND, render
from cs2_vehicle_models_from_commands import POSITIONS, read_model

PPM, FINE = 230, 2000  # pixels per metre: vehicle, plate
PER_ROW = 8
CLEARANCE = 0.006  # m, in front of the model's own plate, as in the mod
SLOTS = {("standard", "front"): "Front", ("standard", "rear"): "Rear", ("narrow", "front"): "NarrowFront",
         ("narrow", "rear"): "NarrowRear", ("motorcycle", "rear"): "Motorcycle"}


def sample_numbers(folder):
    """One wide number of the country for each kind of plate."""
    result = subprocess.run(["node", str(Path(__file__).with_name("cs2-write-sample-numbers-of-country.mjs")), str(folder)], capture_output=True, encoding="utf-8")
    if result.returncode:
        raise RuntimeError(result.stderr.strip())
    return json.loads(result.stdout)


def plate(folder, kind, side, numbers):
    """The plate at FINE pixels per metre, or None if the country has none for this place."""
    country = json.loads((folder / "country.json").read_text(encoding="utf-8"))
    name = country["slots"].get(SLOTS[kind, side])
    if name is None:
        return None
    design = country["designs"][name]
    image = Image.open(folder / design["background"]).convert("RGBA")
    image = image.resize((round(design["width"] * FINE / 1000), round(design["height"] * FINE / 1000)), Image.LANCZOS)
    for text in design["texts"]:
        number = numbers[kind]
        write(image, number["whole" if text["show"] == "number" else text["show"]], text, folder / country["fonts"][text["font"]]["file"])
    return image


def write(image, characters, text, font_file):
    box = ImageFont.truetype(str(font_file), 1000).getbbox("H")
    font = ImageFont.truetype(str(font_file), round(text["capitalHeight"] * FINE / (box[3] - box[1]) * 4))  # drawn 4 times larger
    box = font.getbbox(characters)
    ink = Image.new("L", (box[2], box[3]))
    ImageDraw.Draw(ink).text((0, 0), characters, font=font, fill=255)
    ink = ink.crop(ink.getbbox())
    w = min(ink.width / 4, (text["right"] - text["left"] + 4) * FINE / 1000)  # 4 mm of reserve as in the mod
    ink = ink.resize((round(w), round(ink.height / 4)), Image.LANCZOS)
    middle, centre = text["middle"] * FINE / 1000, (text["left"] + text["right"]) / 2 * FINE / 1000
    image.paste(text["colour"], (round(centre - ink.width / 2), round(middle - ink.height / 2)), ink)


def vehicle(folder, position, numbers):
    """Front view above rear view; a view without a plate stays empty."""
    prefab = position["prefab"]
    meshes, _ = read_model(prefab, position.get("pdxModId"))
    column = None
    for side in ("front", "rear"):
        if not position.get(side):
            continue
        front = side == "front"
        view = render(meshes, front, PPM)
        image = plate(folder, position["kind"], side, numbers)
        if image:
            tilt = math.radians(position[side]["tiltUpDegrees"])
            turn = math.radians(position[side].get("turnRightDegrees", 0))  # only makes the plate narrower here, its slight slant is left out
            image = image.resize((round(image.width * PPM / FINE * math.cos(turn)), round(image.height * PPM / FINE * math.cos(tilt))), Image.LANCZOS)
            x = view.width / 2 - (1 if front else -1) * (position[side]["position"][0] + CLEARANCE * math.cos(tilt) * math.sin(turn)) * PPM
            y = view.height - GROUND - (position[side]["position"][1] + CLEARANCE * math.sin(tilt)) * PPM
            view.paste(image, (round(x - image.width / 2), round(y - image.height / 2)), image)
        column = column or Image.new("RGB", (view.width, view.height * 2), "white")
        column.paste(view, (0, 0 if front else view.height))
    ImageDraw.Draw(column).text((6, 4), prefab, fill="black", font=ImageFont.load_default(20))
    return column


def draw(folder, out, positions):
    """One picture of all vehicles. positions: entries with places of their own."""
    with ProcessPoolExecutor(4) as pool:
        columns = list(pool.map(vehicle, [Path(folder)] * len(positions), positions, [sample_numbers(folder)] * len(positions)))
    save_sheet(columns, out)


def model(prefab, mod):
    """Front above rear without plates, with a height scale (m) for choosing places by eye. Also notes about textures."""
    meshes, notes = read_model(prefab, mod)
    views = [render(meshes, front, PPM) for front in (True, False)]
    column = Image.new("RGB", (views[0].width, views[0].height * 2))
    for i, view in enumerate(views):
        ink = ImageDraw.Draw(view)
        for tenth in range(2, 13):
            y, whole = view.height - GROUND - tenth / 10 * PPM, tenth % 5 == 0
            for x in (0, view.width):
                ink.line((x - 24, y, x + 24, y), fill="red" if whole else "yellow", width=2)
            ink.text((28, y - 7), f"{tenth / 10:g}", fill="red" if whole else "yellow", font=ImageFont.load_default(14))
        column.paste(view, (0, i * view.height))
    ImageDraw.Draw(column).text((6, 4), prefab, fill="black", font=ImageFont.load_default(20))
    return column, notes


def draw_models(out, prefabs, mods):
    """One picture of the models without plates. mods: the Paradox Mods ID of each. Returns prefab -> notes about textures."""
    with ProcessPoolExecutor(4) as pool:
        columns, notes = zip(*pool.map(model, prefabs, mods))
    save_sheet(columns, out)
    return dict(zip(prefabs, notes))


def save_sheet(columns, out):
    w, h = columns[0].size
    sheet = Image.new("RGB", (w * min(len(columns), PER_ROW), h * math.ceil(len(columns) / PER_ROW)), "white")
    for i, column in enumerate(columns):
        sheet.paste(column, (i % PER_ROW * w, i // PER_ROW * h))
    sheet.save(out)


def main(folder, out, prefabs):
    entries = {v["prefab"]: v for v in json.loads(POSITIONS.read_text(encoding="utf-8"))["vehicles"]}
    draw(folder, out, [entries[p] for p in prefabs])


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
