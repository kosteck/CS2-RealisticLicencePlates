"""Makes two country folders for the test in the game: OWN is fine, with blue plates, BROKEN has two mistakes.

Both are copies of countries/PL. Put them into ModsData/RealisticLicencePlates/countries.
Usage: python make-country-folders-for-game-test.py   writes to artifacts/country-folders-for-game-test
"""
import json
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "artifacts" / "country-folders-for-game-test"


def copy_of_poland(code, name):
    folder = OUT / code
    if folder.exists():
        shutil.rmtree(folder)
    shutil.copytree(ROOT / "countries" / "PL", folder)
    path = folder / "country.json"
    country = json.loads(path.read_text(encoding="utf-8"))
    country["code"], country["name"] = code, name
    return path, country


def write(path, country):
    path.write_text(json.dumps(country, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def main():
    path, country = copy_of_poland("OWN", "Own country (test)")
    write(path, country)
    for file in (path.parent / "images").glob("*.png"):
        if file.stem.endswith("_MaskMap"):
            continue
        image = Image.open(file).convert("RGBA")
        image.putdata([(150, 200, 240, p[3]) if min(p[:3]) > 200 else p for p in image.get_flattened_data()])
        image.save(file)

    path, country = copy_of_poland("BROKEN", "Broken country (test)")
    country["designs"]["long"]["texts"][0]["colour"] = "black"
    write(path, country)
    (path.parent / "fonts" / "PolishLicencePlate.ttf").unlink()
    print("wrote", OUT)


if __name__ == "__main__":
    main()
