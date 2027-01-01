"""Step 3. Draws the detected areas as red frames, one vehicle per mod -> work/detected-plates-<n>.png, for checking by eye."""
import csv
import json
from concurrent.futures import ProcessPoolExecutor

from PIL import Image, ImageDraw

from cs2_vehicle_mesh_renderer import GROUND, render
from cs2_vehicle_models_from_commands import DETECTED_PLATES, WORK, read_model

PPM, COLUMNS, PER_SHEET = 95, 5, 35


def job(row):
    meshes, views = [mesh[:2] for mesh in read_model(row["prefab"], row["id"])[0]], []
    for side in ("front", "rear"):
        _, (x, y, _), width, height, *_ = json.loads(row[side])
        im = render(meshes, side == "front", PPM)
        cx, cy = im.width / 2 - (1 if side == "front" else -1) * x * PPM, im.height - GROUND - y * PPM
        a, b = width * PPM / 2, height * PPM / 2
        ImageDraw.Draw(im).rectangle((cx - a, cy - b, cx + a, cy + b), outline=(255, 0, 0), width=2)
        views.append(im)
    ImageDraw.Draw(views[0]).text((3, 2), row["prefab"][:30], fill="white")
    out = Image.new("RGB", (views[0].width * 2, views[0].height))
    out.paste(views[0], (0, 0))
    out.paste(views[1], (views[0].width, 0))
    return out


def main():
    seen, rows = set(), []
    with open(DETECTED_PLATES, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["front"] != "null" and r["rear"] != "null" and r["id"] not in seen:
                seen.add(r["id"])
                rows.append(r)
    with ProcessPoolExecutor(8) as ex:
        images = list(ex.map(job, rows))
    w, h = images[0].size
    for start in range(0, len(images), PER_SHEET):
        part = images[start:start + PER_SHEET]
        sheet = Image.new("RGB", (w * COLUMNS, h * -(-len(part) // COLUMNS)))
        for k, im in enumerate(part):
            sheet.paste(im, (k % COLUMNS * w, k // COLUMNS * h))
        WORK.mkdir(exist_ok=True)
        sheet.save(WORK / f"detected-plates-{start // PER_SHEET}.png")
    print(len(rows), "vehicles drawn")


if __name__ == "__main__":
    main()
