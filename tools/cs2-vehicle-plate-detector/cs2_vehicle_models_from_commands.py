"""Gets vehicles, places and models from cs2-read-and-measure-vehicle-models.mjs, for the scripts that draw. Reads and measures nothing itself."""
import json
import os
import subprocess
import tempfile
from pathlib import Path

import numpy as np

from cs2_vehicle_texture_reader import picture_of_tiles

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
WORK = HERE / "work"
ARTIFACTS = ROOT / "artifacts"
POSITIONS = ROOT / "vehicle-plate-positions" / "vehicle-plate-positions.json"
DETECTED_PLATES = ROOT / "vehicle-plate-positions" / "detected-vehicle-plates.csv"
MODS_CACHE = Path(os.path.expandvars(r"%USERPROFILE%\AppData\LocalLow\Colossal Order\Cities Skylines II\.cache\Mods"))


def ask(requests):
    """One answer for each request, in their order. A failed one has "error" instead of its results."""
    result = subprocess.run(["node", str(HERE / "cs2-read-and-measure-vehicle-models.mjs"), "batch"], input=json.dumps(requests),
                            capture_output=True, encoding="utf-8")
    if result.returncode not in (0, 1) or not result.stdout:  # 1: an answer names what failed
        raise RuntimeError(f"cs2-read-and-measure-vehicle-models.mjs: {result.stderr.strip()}")
    return json.loads(result.stdout)


def read_model(prefab, mod=None):
    """The model as it stands in the game: [(points, triangles, texture coordinates, texture h x w x 3 with values 0-1)] and notes about
    textures; the last two parts are None where there is no texture. mod: Paradox Mods ID, None for a vehicle of the game."""
    ARTIFACTS.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="vehicle-model-", dir=ARTIFACTS) as name:
        folder = Path(name)
        answer, = ask([{"command": "export", "prefab": prefab, "folder": name} | ({"mod": mod} if mod else {})])
        if "error" in answer:
            raise LookupError(f"{prefab}: {answer['error']}")
        model = json.loads((folder / "model.json").read_text(encoding="utf-8"))
        textures, meshes = {}, []
        for i, part in enumerate(model["parts"]):
            points = np.fromfile(folder / f"part-{i}.points", "<f8").reshape(-1, 3)
            triangles = np.fromfile(folder / f"part-{i}.triangles", "<u4").astype(int).reshape(-1, 3)
            uv = picture = None
            if texture := part["texture"]:
                uv = np.fromfile(folder / f"part-{i}.uv", "<f8").reshape(-1, 2)
                if texture["file"] not in textures:
                    image = picture_of_tiles((folder / texture["file"]).read_bytes(), texture["tile"], texture["columns"], texture["rows"])
                    textures[texture["file"]] = np.asarray(image, np.float32) / 255
                picture = textures[texture["file"]]
            meshes.append((points, triangles, uv, picture))
    return meshes, model["notes"]
