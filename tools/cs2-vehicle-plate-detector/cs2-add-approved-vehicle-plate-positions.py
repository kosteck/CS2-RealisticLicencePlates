"""Adds approved entries of a proposal to vehicle-plate-positions.json. Run it only after the picture has been looked at and approved.

Usage: python cs2-add-approved-vehicle-plate-positions.py <proposal.json> <prefab> [<prefab> ...] [--replace]
       --replace: an entry that is there already gets the new values
Also writes a file with only these vehicles into artifacts/, for a test in the game before the next build.
"""
import argparse
import datetime
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
POSITIONS = ROOT / "vehicle-plate-positions" / "vehicle-plate-positions.json"
TEST_FILES = ROOT / "artifacts" / "vehicle-files-for-game-test"


def as_text(content):
    return json.dumps(content, ensure_ascii=False, indent=2) + "\n"


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("proposal", type=Path)
    p.add_argument("prefabs", nargs="+")
    p.add_argument("--replace", action="store_true")
    o = p.parse_args()
    before = POSITIONS.read_bytes().decode("utf-8")
    positions = json.loads(before)
    if as_text(positions) != before:
        sys.exit("The positions file is formatted differently than this script writes it; nothing changed.")
    proposed = {v["prefab"]: v for v in json.loads(o.proposal.read_text(encoding="utf-8"))["vehicles"]}
    vehicles = positions["vehicles"]
    place = {v["prefab"]: i for i, v in enumerate(vehicles)}
    approved = list(dict.fromkeys(o.prefabs))
    if missing := [n for n in approved if n not in proposed]:
        sys.exit(f"Not in the proposal: {', '.join(missing)}. There: {', '.join(proposed)}. Nothing changed.")
    if (present := [n for n in approved if n in place]) and not o.replace:
        sys.exit(f"Has an entry already: {', '.join(present)}. Nothing changed; --replace overwrites.")
    if lost := [n for n in approved if (base := proposed[n].get("sameAs")) and base not in place and base not in approved]:
        sys.exit(f"The vehicle to copy from has no entry: {', '.join(lost)}. Nothing changed.")
    end = max((i for i, v in enumerate(vehicles) if "pdxModId" in v), default=-1) + 1  # vehicles of mods stand together
    new = [proposed[n] for n in approved if n not in place]
    for n in approved:
        if n in place:
            vehicles[place[n]] = proposed[n]
    vehicles[end:end] = new
    POSITIONS.write_text(as_text(positions), encoding="utf-8", newline="\n")
    TEST_FILES.mkdir(parents=True, exist_ok=True)
    test_file = TEST_FILES / f"new-vehicles-{datetime.datetime.now():%Y-%m-%d-%H%M%S}.json"
    test_file.write_text(as_text({"$schema": "vehicle-positions-format-v1.schema.json", "formatVersion": 1,
                                  "vehicles": [proposed[n] for n in approved]}), encoding="utf-8", newline="\n")
    print(f"added {len(new)}, replaced {len(approved) - len(new)}, now {len(vehicles)} entries\nfile for the test in the game: {test_file}")


if __name__ == "__main__":
    main()
