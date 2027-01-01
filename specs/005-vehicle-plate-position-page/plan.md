# Implementation Plan: Page for Placing Plates on Vehicles

**Date**: 2026-12-30 | **Spec**: [spec.md](spec.md)

**Status**: Accepted on 2026-12-30, with the two libraries in the page and the new names of folder and page

## Summary

The page for making countries gets a second part, "Vehicles", and the look of the visual identity guide. It reads the packages of installed mods in the browser, shows the model with its textures, places plates by a click and gives a position file. The code that reads and measures models is written once in JavaScript; the project's skill uses it through Node.js, and the Python code for it goes away once both have given the same results.

    game's folder ──> list of vehicles ──> model + textures ──> click, sliders ──> position file ──> player's folder
                                                 │                    │
                                                 └── same modules ────┴──> Node.js commands ──> skill ──> curated file

## Technical Context

**Language/Version**: JavaScript (modules, current desktop browsers, Node.js 24.16.0); Python 3 only for the project's pictures; C# only in tests

**Primary Dependencies**: inside the page, new: fzstd 0.1.1 (2024-03-15, MIT) and the decoder of meshoptimizer 1.3.0 (2026-09-25, MIT). For the build as before: esbuild 0.28.2 ([research R1, R2](research.md))

**Storage**: none. The position file is the only way to keep work

**Testing**: test runner of Node.js with packages made by the tests themselves; xunit.v3 for the shared examples; a separate comparison with installed mods; one test round in the game

**Target Platform**: Edge and Chrome on Windows, opened from the disk; Firefox with single packages

**Project Type**: single page beside the game mod, and commands for the project

**Performance Goals**: list within 10 s with 831 mods (SC-002), usual vehicle within 1 s, heaviest within 5 s (SC-004)

**Constraints**: no connections, one file, game's folder only read; position format 1 and the mod unchanged

**Scale/Scope**: about 360 vehicles in 155 packages on the computer used for testing; 409 curated entries carried in the page

## Constitution Check

Checked before the research and again after the design.

| Principle | Result |
|---|---|
| I. Three layers, countries are data | Pass. The position file names no country; the country chosen for the picture is not written anywhere |
| II. Never harm the city | Pass. No code of the mod changes. The mod checks the file itself |
| III. Proven, not assumed | Pass. No game or WE member is used. The layout of packages was worked out from files of game 1.7.0f1 and is checked while reading ([R3](research.md)) |
| IV. Generated and traceable | Pass. Page and table of the game's models come from scripts. Tests make their own packages, so no part of a mod gets into the repository. Curated positions stay 1:1. Licences of both libraries go into the page and into `SOURCES.md` |
| V. Small steps | Pass. Each step below can be tried by itself; done after the round in the game |
| Constraints: few dependencies | Pass. Two small libraries, each for a compression the browser does not know. No library for 3D: the trial needed about 100 lines |

## Design in Short

| Part | What it does | Follows |
|---|---|---|
| Package reader | entries of a package, prefabs, models, bones, textures as stored | `cs2_vehicle_mesh_reader.py`, `cs2_vehicle_texture_reader.py` |
| Vehicle list | newest version of each mod, chosen by tags first, then names of vehicles | `cs2-list-playset-road-vehicles.py`, [R4](research.md) |
| Measuring | depth, tilt, turned plates, warnings | `cs2-measure-vanilla-plate-positions.py`, `cs2-propose-vehicle-plate-positions.py` |
| 3D view | WebGL 2: front, rear and free view; the graphics card decodes the textures | trial page |
| Plate picture | plate of a country on a canvas, same numbers as the preview for countries | `text-places.js` |
| Positions | entries, "same as", steps back, checks like the mod | `VehiclePositionReader.cs` |
| Screen "Vehicles" | list on the left, vehicle on the right | mockup, visual identity guide |
| Commands for the project | the same modules in Node.js | [contract](contracts/vehicle-model-commands-v1.md) |

Reading and measuring run in a background worker of their own, so a heavy package cannot block the screen. Only 3D view, plate picture and screen need a browser.

**Foreign files** (FR-004): sizes and numbers from a package are checked before they are used; a package can at worst fail with a reason. The rule against connections stays as strict as it is: the decoder without WebAssembly is used, so no exception is needed ([R2](research.md)).

## Project Structure

```text
specs/005-vehicle-plate-position-page/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/shared-vehicle-position-examples-v1.md, vehicle-model-commands-v1.md
└── tasks.md                                       # made by /speckit-tasks

country-and-vehicle-editor-page/                   # today country-editor-page/
├── build-country-and-vehicle-editor-page.mjs      # writes artifacts/cs2-realistic-licence-plates-editor.html
├── src/countries/                                 # today's modules, unchanged except for the look
├── src/vehicles/                                  # list, positions, 3D view, screen
├── src/vehicle-models/                            # package reader and measuring; no browser needed, also used by tools/
└── tests/
tools/cs2-vehicle-plate-detector/                  # commands in JavaScript; Python only draws pictures
vehicle-plate-positions/vanilla-vehicle-model-ids.json   # generated: id of a game model -> vehicle with a position
tests/shared-vehicle-position-examples/            # read by page and mod
```

**Structure Decision**: The folder is renamed because it no longer holds only the part for countries. The model code lies with the page, which has the build and the tests; the tools import it from there. The rename is a commit of its own without any other change.

## Order of Work

| Step | Result | Who checks |
|---|---|---|
| 1 | Folder renamed, page works as before | tests |
| 2 | New look for the part for countries, header with both parts, light and dark | **in the browser** |
| 3 | Package reader and measuring in JavaScript with bones, turned plates and warnings; comparison with Python for all curated vehicles on the disk (SC-003) | tests, comparison |
| 4 | "Vehicles": list, textured model, curated plates in place (user story 1) | **in the browser** |
| 5 | Placing, warnings, position file, instructions (user story 2) | **in the browser** |
| 6 | Several vehicles, "same as", opening files, steps back (user story 3); vehicles with a model of the game (user story 4) | **in the browser** |
| 7 | One round in the game | **in the game** |
| 8 | Skill and scripts use the JavaScript code, Python code for reading and measuring removed (user story 5) | comparison, one new vehicle |

The page can be used after step 5. The mod is not copied to the game for this: the version there reads the files already.

## Risks

| Risk | Handling |
|---|---|
| A game update changes the packages | the reader checks what it reads and names the reason; the comparison with installed mods is run after each game update |
| JavaScript and Python measure differently | trial: 77 of 78 places the same, one tie between several tilts, for which there is now a rule ([R5](research.md)). The comparison lists every difference; curated positions are not measured again |
| Bones were not part of the trial | first part of step 3, checked with the eCitaro G3XL and all vehicles compared on 2026-12-29 |
| Very heavy or damaged packages | background worker, limits for sizes; one package failing does not stop the list |
| Graphics card or browser without BC7 | grey model with a note; placing still works |
| Players expect the right place without looking | the page places nothing by itself and shows warnings, not a verdict about looks |
| Skill gets worse by the change | step 8 comes last; until the results agree the old scripts stay |
