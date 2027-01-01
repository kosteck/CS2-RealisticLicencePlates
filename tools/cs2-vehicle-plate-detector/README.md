# CS2 vehicle plate detector

Finds where number plates sit on vehicle models. Reads the installed game and mods, writes nothing there.
Models are read and measured by the code of the page (`country-and-vehicle-editor-page/src/vehicle-models`), used here through Node.js; Python only draws.
Needs Node.js 24 (`npm --prefix country-and-vehicle-editor-page ci` in the repository root) and Python 3.13 (`pip install -r requirements.txt`). Game outside the default Steam folder: set `CS2_GAME_FOLDER`.

    node cs2-list-playset-road-vehicles.mjs "<name of a playset>"
    node cs2-detect-vehicle-plate-positions.mjs
    python cs2-draw-detected-plates-contact-sheet.py

| Script | Output |
|---|---|
| `cs2-read-and-measure-vehicle-models.mjs` | JSON on the standard output: vehicles of a mod, places, warnings; or a model as files for drawing. Commands: `specs/005-vehicle-plate-position-page/contracts/vehicle-model-commands-v1.md` |
| `cs2-list-playset-road-vehicles.mjs` | `work/road-vehicles.csv` (local paths, not in git) |
| `cs2-detect-vehicle-plate-positions.mjs` | `vehicle-plate-positions/detected-vehicle-plates.csv` |
| `cs2-draw-detected-plates-contact-sheet.py` | `work/detected-plates-<n>.png`, detected areas in red |
| `cs2-draw-plate-layouts-on-vehicles-preview.py` | preview of a country's plates on models, with numbers of that country |
| `cs2-check-plate-size-of-country-on-vehicles.mjs` | how the plates of a country, in their own size, fit all vehicles with positions: what the body hides at the upper and lower edge, and places without a body behind. Also `artifacts/cs2-rlp-plate-size-check-<country>.json` |
| `cs2-write-sample-numbers-of-country.mjs` | JSON on the standard output: the widest of 200 numbers of a country for each kind of plate, for that preview |
| `cs2-draw-vanilla-vehicles-height-grid.py` | vanilla vehicles with a height scale, for choosing plate heights |
| `cs2-make-page-of-vehicles-with-and-without-plates.py` | `artifacts/cs2-vehicles-with-and-without-plates.html` (playset data, not in git): all mods with road vehicles on Paradox Mods, with or without plates, in or out of a playset; IDs can be picked and copied, unwanted mods hidden, one by one or all selected at once (both lists are kept in the browser). Reads the public list of Paradox Mods with `cs2_paradox_mods_vehicle_catalogue.py`, at most once a day (`--refresh`: now). Uses `detected-vehicle-plates.csv` as it is; run the detector for newer mods |
| `cs2-write-vanilla-vehicle-model-ids.mjs` | `vehicle-plate-positions/vanilla-vehicle-model-ids.json`: which vehicle of the game a model belongs to, for mods that repaint one (Node.js) |
| `cs2-propose-vehicle-plate-positions.py` | `artifacts/cs2-rlp-vehicle-proposal/`: proposed positions for the mods with the given IDs, a picture with our plates and one of the textured models without them, with a height scale |
| `cs2-add-approved-vehicle-plate-positions.py` | adds approved entries of the proposal to `vehicle-plate-positions.json`, makes a file for a test in the game |
| `cs2-measure-vanilla-plate-positions.mjs` | depth and tilt for the chosen heights, written to `vehicle-plate-positions.json` (`--check`: only says what would change) |

`cs2-installed-vehicle-files.mjs` finds the files of mods and game for the Node.js scripts, `cs2_vehicle_models_from_commands.py` gets models from the commands for the scripts that draw.

`detected-vehicle-plates.csv` holds candidates and depends on the mods you have, so it is not in git; the second command makes it. Only checked vehicles go to `vehicle-plate-positions.json`, new ones with the skill `/cs2-rlp-add-vehicle-plate-positions`.

Base colour textures of mods are unpacked for drawing by `cs2_vehicle_texture_reader.py` (adapted from the skill `cs2-vehicle-asset-review`), without the vehicle's colour; models of the game stay grey.
Meshes for left-hand traffic are left out.
