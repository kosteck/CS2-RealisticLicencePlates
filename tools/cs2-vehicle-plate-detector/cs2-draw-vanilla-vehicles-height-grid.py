"""Draws vanilla vehicles from front and rear with a height scale, for choosing where a plate belongs.

Usage: python cs2-draw-vanilla-vehicles-height-grid.py <output.png> <prefab> [<prefab> ...]
Middle 1.1 m of the vehicle only. Red ticks every 10 cm, labels in metres; the two vertical lines are 520 mm apart, the width
of a long plate. Thin black lines are mesh edges: they often outline the place of a plate that is only painted on.
"""
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image, ImageDraw

from cs2_vehicle_mesh_renderer import GROUND, render
from cs2_vehicle_models_from_commands import read_model

PPM, TOP, HALF_WIDTH = 400, 1.35, .55  # pixels per metre, visible area in metres


def views(prefab):
    meshes, out = [mesh[:2] for mesh in read_model(prefab)[0]], []
    ends = [f(f(P[:, 2]) for P, _ in meshes) for f in (max, min)]
    for front in (True, False):
        im = render(meshes, front, PPM)
        draw, s = ImageDraw.Draw(im), 1 if front else -1
        ground = im.height - GROUND
        for P, I in meshes:
            n = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
            facing = abs(n[:, 2]) > .3 * np.linalg.norm(n, axis=1)
            near = abs(P[I][:, :, 2].mean(1) - ends[0 if front else 1]) < .45
            for t in P[I[facing & near]]:
                q = [(im.width / 2 - s * x * PPM, ground - y * PPM) for x, y, _ in t]
                draw.line([*q, q[0]], fill=(40, 40, 40))
        for k in range(1, 14):
            y = ground - k * PPM // 10
            left = im.width / 2 - HALF_WIDTH * PPM
            draw.line((left, y, left + 30, y), fill=(230, 0, 0), width=2)
            draw.line((im.width / 2 - 8, y, im.width / 2 + 8, y), fill=(230, 0, 0), width=2)
            draw.text((left + 3, y - 12), f"{k / 10:.1f}", fill=(230, 0, 0))
        for x in (-.26, .26):
            draw.line((im.width / 2 + x * PPM, 0, im.width / 2 + x * PPM, im.height), fill=(0, 200, 220))
        im = im.crop((int(im.width / 2 - HALF_WIDTH * PPM), int(ground - TOP * PPM), int(im.width / 2 + HALF_WIDTH * PPM), ground))
        ImageDraw.Draw(im).text((40, 2), f"{prefab} {'front' if front else 'rear'}", fill="yellow")
        out.append(im)
    return out


def main(out, prefabs):
    with ProcessPoolExecutor(6) as ex:
        columns = list(ex.map(views, prefabs))
    w, h = columns[0][0].size
    sheet = Image.new("RGB", (w * len(columns), h * 2))
    for i, column in enumerate(columns):
        for j, view in enumerate(column):
            sheet.paste(view, (i * w, j * h))
    sheet.save(out)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
