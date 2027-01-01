"""Reads the public list of all mods with the tag "Vehicle" from Paradox Mods, without an account. About ten small requests, kept for a day in work/."""
import json
import time
import urllib.request

from cs2_vehicle_models_from_commands import WORK

SEARCH = "https://api.paradox-interactive.com/mods?metadata=yes"   # the search of mods.paradoxplaza.com, seen 2026-12-28
CATALOGUE = WORK / "paradox-mods-vehicle-catalogue.json"
PAGE_SIZE, MAX_PAGES, PAUSE_SECONDS, KEEP_SECONDS = 100, 40, 1, 24 * 3600


def search(page):
    body = {"gameNames": ["cities_skylines_2"], "tags": ["Vehicle"], "orderBy": "desc", "sortBy": "created", "page": page, "pageSize": PAGE_SIZE,
            "searchQuery": "", "osList": [], "excludedTags": [], "states": []}
    request = urllib.request.Request(SEARCH, json.dumps(body).encode(), {"content-type": "application/json", "user-agent": "vehicle-list-script"})
    with urllib.request.urlopen(request, timeout=30) as answer:
        return json.load(answer)


def download():
    mods, page, total = {}, 0, 1
    while page * PAGE_SIZE < total and page < MAX_PAGES:
        if page:
            time.sleep(PAUSE_SECONDS)
        answer = search(page)
        total = answer["totalCount"]
        mods.update((m["modId"], m) for m in answer["mods"])
        page += 1
    # A mod published in between shifts the pages, so a few may be missing. More than that is a fault.
    if len(mods) < total * 0.98:
        raise ValueError(f"only {len(mods)} of {total} mods received")
    return {"read": time.time(), "mods": list(mods.values())}


def catalogue(refresh=False):
    """Returns (time it was read, mods). Falls back to an older copy if the site cannot be reached."""
    kept = json.loads(CATALOGUE.read_text(encoding="utf-8")) if CATALOGUE.exists() else None
    if refresh or kept is None or time.time() - kept["read"] > KEEP_SECONDS:
        try:
            new = download()
        except (OSError, ValueError, KeyError) as e:
            if kept is None:
                raise
            print("Paradox Mods could not be read, using the older list:", e)
        else:
            kept = new
            CATALOGUE.parent.mkdir(exist_ok=True)
            CATALOGUE.write_text(json.dumps(kept, ensure_ascii=False), encoding="utf-8", newline="\n")
    return kept["read"], kept["mods"]
