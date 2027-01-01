"""Makes vehicle files for the test in the game (specification 002, quickstart.md, parts A and B).

Put them into ModsData/RealisticLicencePlates/vehicles.
Usage: python make-vehicle-files-for-game-test.py   writes to artifacts/vehicle-files-for-game-test
"""
import copy
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "artifacts" / "vehicle-files-for-game-test"
POSITIONS = ROOT / "vehicle-plate-positions" / "vehicle-plate-positions.json"


def write(name, *entries):
    content = {"$schema": "vehicle-positions-format-v1.schema.json", "formatVersion": 1, "vehicles": list(entries)}
    (OUT / name).write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    curated = {v["prefab"]: v for v in json.loads(POSITIONS.read_text(encoding="utf-8"))["vehicles"]}

    raised = copy.deepcopy(curated["Car07"])
    raised["comment"] = "Test: both plates 0.5 m too high"
    for side in ("front", "rear"):
        raised[side]["position"][1] = round(raised[side]["position"][1] + 0.5, 3)
    write("1-car07-plates-too-high.json", raised)

    # Painted plates found by cs2-review-vehicle-asset.py on 2026-12-28, moved out by 2 cm. The tilt is a guess.
    write("2-dacia-duster-new-vehicle.json", {
        "prefab": "Dacia Duster", "kind": "standard", "pdxModId": 136103,
        "front": {"position": [0.0, 0.63, 2.20], "tiltUpDegrees": 0},
        "rear": {"position": [0.0, 0.95, -2.11], "tiltUpDegrees": 0},
    })
    write("3-van01-no-plates.json", {"prefab": "Van01", "plates": False})

    faulty = copy.deepcopy(curated["Bus01"])
    faulty["front"]["position"][0] = 99
    write("4-bus01-with-mistake.json", faulty)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
