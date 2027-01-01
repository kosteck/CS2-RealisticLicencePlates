"""Makes an HTML page of all road vehicles on Paradox Mods: which have plates, which do not, and in which playsets they are.

Usage: python cs2-make-page-of-vehicles-with-and-without-plates.py [--refresh]     writes to artifacts/ (personal playset data, not in git)

--refresh reads the list of Paradox Mods again even if the kept one is less than a day old.
Prefabs are known only for mods on this computer; the others are sorted by their tags.
Only mods with the tag "Vehicle" are read. On 2026-12-28 none of the other 624 mods on disk held a road vehicle.
"""
import base64
import collections
import csv
import datetime
import io
import json
import sys
from pathlib import Path

from PIL import Image

from cs2_paradox_mods_vehicle_catalogue import catalogue
from cs2_vehicle_models_from_commands import DETECTED_PLATES, HERE, MODS_CACHE, POSITIONS, ROOT, ask

TEMPLATE = HERE / "cs2-vehicles-with-and-without-plates-page-template.html"
PAGE = ROOT / "artifacts" / "cs2-vehicles-with-and-without-plates.html"
THUMBNAIL_WIDTH = 176
KNOWN_WRONG = ("Dacia Duster", "Kangoo")   # detected in the wrong place, see README.md

# All 103 mods on disk with road vehicles had one of these tags (2026-12-28).
ROAD_TAGS = {"PersonalCar", "CarTractor", "CarTrailer", "DeliveryTruck", "PostVan", "PoliceCar", "FireEngine", "Ambulance", "GarbageTruck", "Hearse",
             "MaintenanceVehicle", "PublicTransportBus", "PublicTransportTaxi"}
OTHER_TAGS = {"Train", "Ship", "Aircraft", "Airplane", "PublicTransportTrain", "PublicTransportTram", "PublicTransportSubway", "PublicTransportShip",
              "PublicTransportAirplane", "TrainTrack", "TramTrack", "SubwayTrack", "Building", "Prop", "Net", "Code Mod"}


def read_json(name):
    return json.loads((MODS_CACHE / name).read_text(encoding="utf-8-sig", errors="replace"))


def thumbnail(folder):
    try:
        with Image.open(Path(folder) / ".metadata" / "thumbnail.png") as image:
            image = image.convert("RGB")
            image.thumbnail((THUMBNAIL_WIDTH, THUMBNAIL_WIDTH))
            out = io.BytesIO()
            image.save(out, "JPEG", quality=78)
    except OSError:
        return None
    return "data:image/jpeg;base64," + base64.b64encode(out.getvalue()).decode()


def status(prefab, mod_id, is_trailer, supported, measured):
    """supported: has plates; found: the detector found every plate, not checked by anyone; vanilla: uses a model of the game; open: the rest."""
    if prefab in supported:
        return "supported"
    row = measured.get((mod_id, prefab))
    if row is None:
        return "open"
    if row["status"] == "vanilla":
        return "vanilla"
    has_front, has_rear = (json.loads(row[side]) is not None for side in ("front", "rear"))
    is_known_wrong = any(name in row["mod"] for name in KNOWN_WRONG)
    return "found" if has_rear and (has_front or is_trailer) and not is_known_wrong else "open"


def type_from_tags(tags):
    """None: no road vehicle. Authors do not always set a tag for the kind of vehicle."""
    road = sorted(ROAD_TAGS & tags - {"CarTractor"}) or sorted(ROAD_TAGS & tags)
    return ", ".join(road) if road else None if OTHER_TAGS & tags else "Unclear"


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    supported = {v["prefab"]: v for v in json.loads(POSITIONS.read_text(encoding="utf-8"))["vehicles"]}
    with open(DETECTED_PLATES, encoding="utf-8", newline="") as f:
        measured = {(r["id"], json.loads(f'"{r["prefab"]}"')): r for r in csv.DictReader(f)}
    config = read_json("playset_config.json")
    playsets = {p["id"]: p["presentation"].get("name") or p["id"] for p in config["playsets"]}
    enabled, subscribed = collections.defaultdict(list), set()
    for playset in config["playsets"]:
        for mod in playset["mods"]:
            subscribed.add(mod["sourceId"])
            if mod["isEnabled"]:
                enabled[mod["sourceId"]].append(playset["id"])

    read, public = catalogue("--refresh" in sys.argv[1:])
    info = {i["id"]: i for i in read_json("pdx_mods_cache.json")["items"] if any(t["id"] == "Vehicle" for t in i.get("tags", []))}
    on_disk = {i: found for i, found in zip(info, ask([{"command": "list", "mod": i} for i in info])) if found["folder"]}
    for found in on_disk.values():
        for one in found["unreadable"]:
            print("unreadable package:", one["package"], one["reason"], file=sys.stderr)
    scanned = {i: found for i, found in on_disk.items() if found["vehicles"]}

    mods, in_mods = [], set()
    for mod_id, found in scanned.items():
        vehicles = []
        for vehicle in sorted(found["vehicles"], key=lambda v: v["prefab"].lower()):
            prefab, is_trailer = vehicle["prefab"], vehicle["type"] == "CarTrailerPrefab"
            in_mods.add(prefab)
            vehicles.append({"prefab": prefab, "type": "Trailer" if is_trailer else ", ".join(vehicle["roles"]) or "Vehicle",
                             "status": status(prefab, mod_id, is_trailer, supported, measured)})
        mods.append({"id": mod_id, "name": info[mod_id]["displayName"].strip(), "author": info[mod_id].get("author") or "unknown",
                     "picture": thumbnail(found["folder"]), "updated": (info[mod_id].get("latestUpdate") or "")[:10], "subscribed": mod_id in subscribed, "playsets": enabled[mod_id], "vehicles": vehicles})
    positions_of_mod = collections.defaultdict(list)
    for prefab, v in supported.items():
        positions_of_mod[str(v.get("pdxModId"))].append(prefab)
    for mod in public:
        mod_id, kind = mod["modId"], type_from_tags(set(mod["tags"]))
        if mod_id in on_disk or kind is None:
            continue
        with_plates = [{"prefab": p, "type": kind, "status": "supported"} for p in positions_of_mod[mod_id]]
        mods.append({"id": mod_id, "name": mod["displayName"].strip(), "author": mod["author"] or "unknown", "picture": mod.get("displayImagePath"),
                     "updated": (mod.get("updated") or "")[:10], "subscribed": mod_id in subscribed, "playsets": enabled[mod_id],
                     "vehicles": with_plates or [{"prefab": None, "type": kind, "status": "unknown"}]})
    game = sorted((p for p, v in supported.items() if p not in in_mods and "pdxModId" not in v and not p.startswith("Prop_")), key=str.lower)
    missing = sorted(p for p, v in supported.items() if p not in in_mods and "pdxModId" in v)

    data = {"made": datetime.datetime.now().strftime("%Y-%m-%d %H:%M"),
            "catalogue": datetime.datetime.fromtimestamp(read).strftime("%Y-%m-%d %H:%M"), "command": f'python "{Path(__file__).resolve()}" --refresh', "playsets": playsets, "active": config["activePlaysetId"], "mods": mods, "game": game}
    # "<" is escaped so that no name can end the script element
    text = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    PAGE.parent.mkdir(exist_ok=True)
    PAGE.write_text(TEMPLATE.read_text(encoding="utf-8").replace("/*DATA*/null", text), encoding="utf-8", newline="\n")
    counts = collections.Counter(v["status"] for m in mods for v in m["vehicles"])
    print(f"{len(mods)} mods, {sum(m['subscribed'] for m in mods)} of them in a playset; vehicles {dict(counts)} (unknown: one per mod); {len(game)} of the game with plates")
    if missing:
        print("has a position, but its mod is not on this computer:", ", ".join(missing))
    print(PAGE)


if __name__ == "__main__":
    main()
