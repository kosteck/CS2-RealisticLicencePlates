# Contract: Commands for Vehicle Models, Version 1

`tools/cs2-vehicle-plate-detector/cs2-read-and-measure-vehicle-models.mjs`, used by the skill and the drawing scripts from step 8 on. It imports the modules of the page and has no reading or measuring code of its own. It only reads the folders of the game.

| Command | Input | Output |
|---|---|---|
| `list <mod id>...` | none | per mod: folder, vehicles with type, use, package, own layout of Write Everywhere yes or no, packages that cannot be read |
| `measure <prefab> <side>` | x, y, kind; optional tilt, turn, bodyEndsAt | place, mean gap, warnings |
| `check <prefab> <side>` | x, y, z, kind; optional tilt, turn | warnings for a place that is given whole |
| `find <prefab>` | none | plates found on the mesh, as the detector did; for a model of the game the vehicle it belongs to |
| `export <prefab> <folder>` | none | points, triangles, texture coordinates and packed texture tiles for the drawing scripts |
| `batch` | list of the requests above as JSON on the standard input: `{"command", "prefab", "mod", ...}` | list of answers in the same order, a failed one is `{"error"}` |

`--mod <id>` (in a batch `mod`) names the mod; without it the vehicle is one of the game. `check`, `batch` and `bodyEndsAt` were added when the commands were written (2026-12-30): starting Node.js once per question takes longer than the answer.

- Results are JSON on the standard output, UTF-8; messages go to the error output.
- Exit code 0: all done. 1: at least one vehicle failed, the JSON names it with the reason. 2: wrong use.
- `export` writes only into the folder that is given. Its files are parts of mods: they belong into `artifacts/`, never into git.

## Scripts in `tools/cs2-vehicle-plate-detector/` after step 8

| Script today | Afterwards |
|---|---|
| `cs2_vehicle_mesh_reader.py`, `cs2-decode-geometry-meshopt-streams.mjs` | removed |
| `cs2_vehicle_texture_reader.py` | only decodes exported tiles into a picture |
| `cs2-detect-…`, `cs2-measure-vanilla-…`, `cs2-list-playset-road-vehicles.py` | JavaScript, same results |
| `cs2-propose-vehicle-plate-positions.py` | same options for the skill; gets lists, places and models from the commands |
| Scripts that draw pictures, page of vehicles with and without plates, `cs2-add-approved-…` | stay in Python, take their data from the commands |
| `cs2-compare-detector-with-vehicle-plates-mod.py` | removed |
