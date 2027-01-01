"""Proposes plate positions for the vehicles of given mods and draws them. Changes nothing in the positions file.

Usage: python cs2-propose-vehicle-plate-positions.py <Paradox Mods ID> [<ID> ...] [corrections]
Output: artifacts/cs2-rlp-vehicle-proposal/proposal.json (format of the positions file), preview.png and models-without-plates.png
(with a height scale, also for vehicles on which nothing was found).
The proposal is made anew each time, so give all corrections again:

  --only PREFAB                 only this prefab (repeatable)
  --set PREFAB SIDE VALUES      e.g. --set "Dacia Duster" rear y=0.95,x=0   centre of the plate in metres; depth and tilt are measured
                                on the body unless z= or tilt= is given too; turn=-18 turns the plate 18 degrees to the vehicle's left
  --no-plate PREFAB SIDE        no plate on this side
  --kind PREFAB KIND            standard (default), narrow or motorcycle (default for motorcycles)
  --same-as PREFAB BASE         takes the places of another prefab
"""
import argparse
import importlib
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor

from cs2_vehicle_models_from_commands import ARTIFACTS, POSITIONS, ROOT, ask

preview = importlib.import_module("cs2-draw-plate-layouts-on-vehicles-preview")

OUT = ARTIFACTS / "cs2-rlp-vehicle-proposal"
SIDES = ("front", "rear")
KINDS = ("standard", "narrow", "motorcycle")
NARROW_PLACE = .45  # m; a place below this width was made for short plates
LOOSE, STEEP = .02, 25  # m, degrees; places chosen by eye beyond this are probably wrong


def read_options(args):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("ids", nargs="+", type=int)
    p.add_argument("--only", action="append", default=[])
    p.add_argument("--set", nargs=3, action="append", default=[], metavar=("PREFAB", "SIDE", "VALUES"))
    p.add_argument("--no-plate", nargs=2, action="append", default=[], metavar=("PREFAB", "SIDE"))
    p.add_argument("--kind", nargs=2, action="append", default=[], metavar=("PREFAB", "KIND"))
    p.add_argument("--same-as", nargs=2, action="append", default=[], metavar=("PREFAB", "BASE"))
    o = p.parse_args(args)
    corrections = {}
    for prefab, side, values in o.set:
        parsed = [re.fullmatch(r"\s*(x|y|z|tilt|turn)=(-?\d+(?:\.\d+)?)\s*", v) for v in values.split(",")]
        if None in parsed:
            p.error(f"--set: cannot read {values!r}, expected e.g. y=0.95,x=0")
        corrections[prefab, side] = {m[1]: float(m[2]) for m in parsed}
    for _, side in [*corrections, *o.no_plate]:
        if side not in SIDES:
            p.error(f"side must be front or rear, not {side!r}")
    for _, kind in o.kind:
        if kind not in KINDS:
            p.error(f"kind must be one of {', '.join(KINDS)}, not {kind!r}")
    return o, corrections


def numbers_of(place):
    x, y, z = place["position"]
    return {"x": x, "y": y, "z": z, "tilt": place["tiltUpDegrees"], "turn": place.get("turnRightDegrees", 0)}


def fit(side, warnings, notes):
    """Notes about a place that is covered by the body or hangs over an edge."""
    found = {w["warning"]: w for w in warnings}
    if "noBody" in found:
        notes.append(f"{side}: {found['noBody']['share']:.0%} of the plate has no body behind it")
    if "covered" in found:
        notes.append(f"{side}: the body sticks out {found['covered']['millimetres']:.0f} mm in front of {found['covered']['share']:.0%} of the plate")


def propose(row, options, corrections, curated):
    """(entry or None, notes) for one prefab."""
    mod_id, prefab_type, prefab = row["mod"], row["type"], row["prefab"]
    entry, notes = {"prefab": prefab, "pdxModId": int(mod_id)}, []
    if row["hasOwnLayout"]:
        notes.append("the mod brings its own Write Everywhere layout: check for double plates")
    if prefab in curated:
        notes.append("HAS AN ENTRY ALREADY: " + json.dumps(curated[prefab], ensure_ascii=False))
    given = {side: values for (p, side), values in corrections.items() if p == prefab}
    base = next((b for p, b in options.same_as if p == prefab), None)
    if base:
        if base not in curated:
            return None, [*notes, f"NOT POSSIBLE: {base} has no position"]
        return entry | {"sameAs": base}, notes
    vehicle = {"prefab": prefab, "mod": mod_id}
    answer, = ask([{"command": "find"} | vehicle])
    if "error" in answer:
        return None, [*notes, f"NOT POSSIBLE: {answer['error']}"]
    if answer["usesModelOfGame"]:
        base = answer["vehicleOfGame"]
        if base not in curated:
            return None, [*notes, f"NOT POSSIBLE: model of the game without a position, mesh {answer['gameModels']}. If the vehicle is known: --same-as"]
        return entry | {"sameAs": base}, notes
    motorcycle, trailer = prefab_type == "MotorcyclePrefab", prefab_type == "CarTrailerPrefab"
    kind = next((k for p, k in options.kind if p == prefab), "motorcycle" if motorcycle else "standard")
    entry |= {"kind": kind, "source": None}
    found = answer["plates"]
    asked = {}  # places chosen by eye: depth and tilt are measured
    for side in SIDES:
        if side in given and [prefab, side] not in options.no_plate:
            values, old = given[side], found[side]["position"] if side in found else [0.0, None, None]
            if values.get("y", old[1]) is None:
                return None, [*notes, f"NOT POSSIBLE: {side}: nothing was found here, so y= is needed"]
            asked[side] = {"command": "measure", "side": side, "kind": kind, "x": values.get("x", old[0]), "y": values.get("y", old[1])} | vehicle
            asked[side] |= {name: values[name] for name in ("tilt", "turn") if name in values}
    measured = dict(zip(asked, ask(list(asked.values())) if asked else []))
    for side in SIDES:
        if [prefab, side] in options.no_plate:
            notes.append(f"{side}: no plate, as asked for")
            continue
        detected = found.get(side)
        if side in given:
            if "error" in measured[side]:
                return None, [*notes, f"NOT POSSIBLE: {side}: {measured[side]['error']}"]
            place, values = measured[side]["place"], given[side]
            position, tilt, gap = [place[axis] for axis in "xyz"], place["tilt"], place["gap"]
            if "z" in values:
                position = [asked[side]["x"], place["y"], values["z"]]
            entry[side] = {"position": position, "tiltUpDegrees": tilt}
            if turn := values.get("turn"):
                entry[side]["turnRightDegrees"] = turn
            if gap > LOOSE or abs(tilt) > STEEP:
                notes.append(f"{side}: poor fit (mean gap to the body {gap * 1000:.0f} mm, tilt {tilt:g}): look at the height again")
        elif detected and not (side == "front" and (trailer or kind == "motorcycle")):
            width = detected["width"]
            entry[side] = {"position": detected["position"], "tiltUpDegrees": detected["tilt"], "measuredSizeMeters": [width, detected["height"]]}
            if width < NARROW_PLACE and kind == "standard":
                notes.append(f"{side}: the place is only {width:.2f} m wide, a long plate is 0.52 m")
        else:
            if not (side == "front" and (trailer or kind == "motorcycle")):
                notes.append(f"{side}: NOTHING FOUND")
            continue
        entry[side]["position"] = [float(q) for q in entry[side]["position"]]  # "0.0" in the file, as in the entries already there
        entry[side]["tiltUpDegrees"] = float(entry[side]["tiltUpDegrees"])
    sides = [side for side in SIDES if side in entry]
    if not sides:
        return None, [*notes, "NOT POSSIBLE without --set"]
    checked = ask([{"command": "check", "side": side, "kind": kind} | numbers_of(entry[side]) | vehicle for side in sides])
    for side, one in zip(sides, checked):
        fit(side, one["warnings"], notes)
    entry["source"] = f"height chosen by eye ({', '.join(asked)}), depth and tilt measured" if asked else "measured"
    return entry, notes


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    options, corrections = read_options(sys.argv[1:])
    curated = {v["prefab"]: v for v in json.loads(POSITIONS.read_text(encoding="utf-8"))["vehicles"]}
    rows = []
    ids = list(dict.fromkeys(options.ids))
    for mod_id, found in zip(ids, ask([{"command": "list", "mod": mod_id} for mod_id in ids])):
        if found["folder"] is None:
            print(f"{mod_id}: NOT ON DISK, subscribe to it in the game first")
        elif not found["vehicles"]:
            print(f"{mod_id}: no road vehicle in this mod")
        for one in found["unreadable"]:
            print(f"{mod_id}: NOT READABLE: {one['package']}: {one['reason']}")
        rows += [v | {"mod": mod_id} for v in found["vehicles"] if v["type"] != "BicyclePrefab" and (not options.only or v["prefab"] in options.only)]
    names = {v["prefab"] for v in rows}
    asked = {*options.only, *(p for p, _ in corrections), *(p for p, _ in options.no_plate + options.kind + options.same_as)}
    if asked - names:
        sys.exit(f"Not in these mods: {', '.join(sorted(asked - names))}. There: {', '.join(sorted(names))}")
    if not rows:
        sys.exit("Nothing to propose.")
    with ThreadPoolExecutor(4) as ex:
        results = list(ex.map(lambda row: propose(row, options, corrections, curated), rows))
    entries, drawn = [], []
    for row, (entry, notes) in zip(rows, results):
        print(f"\n{row['mod']} {row['prefab']} ({', '.join([row['type'], '+'.join(row['roles'])]).rstrip(', ')})")
        if entry:
            entries.append(entry)
            if "sameAs" in entry:
                print(f"  same as {entry['sameAs']}")
                base = curated[entry["sameAs"]]
                while "sameAs" in base:
                    base = curated[base["sameAs"]]
                if "kind" in base and base not in drawn:
                    drawn.append(base)
            else:
                drawn.append(entry)
                for side in SIDES:
                    if side in entry:
                        x, y, z = entry[side]["position"]
                        print(f"  {side:5} {entry['kind']}, x {x:g}, y {y:g}, z {z:g}, tilt {entry[side]['tiltUpDegrees']:g}"
                              + (f", turn {entry[side]['turnRightDegrees']:g}" if "turnRightDegrees" in entry[side] else ""))
        for note in notes:
            print("  !", note)
    OUT.mkdir(parents=True, exist_ok=True)
    models = [row for row, (entry, notes) in zip(rows, results) if "sameAs" not in (entry or {}) and (entry or "NOT POSSIBLE without --set" in notes)]
    if models:
        picture = OUT / "models-without-plates.png"
        found = preview.draw_models(picture, [row["prefab"] for row in models], [row["mod"] for row in models])
        print(f"\nmodels:   {picture} ({', '.join(found)})")
        for prefab, notes in found.items():
            for note in notes:
                print(f"  ! {prefab}: {note}")
    if not entries:
        sys.exit("\nNo proposal.")
    (OUT / "proposal.json").write_text(json.dumps({"formatVersion": 1, "vehicles": entries}, ensure_ascii=False, indent=2) + "\n",
                                       encoding="utf-8", newline="\n")
    preview.draw(ROOT / "countries" / "PL", OUT / "preview.png", drawn)
    print(f"\nproposal: {OUT / 'proposal.json'}\npicture:  {OUT / 'preview.png'} ({', '.join(v['prefab'] for v in drawn)})")


if __name__ == "__main__":
    main()
