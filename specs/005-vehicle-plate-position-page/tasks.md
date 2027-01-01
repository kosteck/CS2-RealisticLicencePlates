# Tasks: Page for Placing Plates on Vehicles

**Input**: Design documents from `specs/005-vehicle-plate-position-page/`, plan accepted on 2026-12-30

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: included, because the constitution (V) and FR-028 to FR-030 ask for them.

**Paths**: `Page/` stands for `country-and-vehicle-editor-page/`, `Models/` for `Page/src/vehicle-models/`, `Vehicles/` for `Page/src/vehicles/`, `Shared/` for `tests/shared-vehicle-position-examples/`, `Tests/` for `tests/RealisticLicencePlates.Core.Tests/`, `Tools/` for `tools/cs2-vehicle-plate-detector/`. "R3" is that section of `research.md`, "Trial" a small page made before the specification (not in git).

`[P]` = can run in parallel (other files, no open dependency). `[US1]` = user story.

## Phase 1: Setup (plan, step 1)

- [x] T001 New branch from the local `main`; run `npm --prefix country-editor-page test` and the tests in `Tests/` and note the counts
- [x] T002 Rename only: `country-editor-page/` to `Page/`, its build script, HTML and CSS to `…country-and-vehicle-editor-page…`, the result to `artifacts/cs2-realistic-licence-plates-editor.html`, modules of today to `Page/src/countries/` (general ones, such as `zip-reader.js` and `json-parser.js`, stay in `Page/src/`). Adjust `package.json`, tests, `Tests/CountryEditorPageZipTests.cs`, `plate-templates/neutral-template/generate-neutral-template-plate-images.py`, `SOURCES.md` and the commands in `CLAUDE.md`; documents of 003 and 004 are history and stay. Same counts as in T001; own commit
- [x] T003 `Page/package.json` and `package-lock.json`: fzstd 0.1.1 and meshoptimizer 1.3.0, exact versions; the build in `Page/build-country-and-vehicle-editor-page.mjs` takes `meshopt_decoder_reference.js` by its path and puts both licence notices into the page (R1, R2). `Page/tests/built-page.test.js` still finds no `unsafe` and no exception in the security rule, and no address other than in the notices (FR-001, FR-002); entries in `SOURCES.md`

## Phase 2: Foundation

### Look (plan, step 2)

- [x] T004 `Page/country-and-vehicle-editor-page.html` and `.css`: header with mark, parts "Countries" and "Vehicles", bar with actions, two columns; colours, lettering and rules of `docs/cs2-rlp-visual-identity/cs2-rlp-visual-identity-guide.md`, light and dark. "Vehicles" is hidden until T022. Each part keeps its state when the other one is shown (FR-006)
- [x] T005 `Page/src/countries/`: classes and marks for the new look, no change of functions; all tests as before. Contrast of text and focus outline calculated for both colour sets
- [x] T006 Try in Edge and Chrome, light, dark and narrow (`quickstart.md`, step 2); accepted 2026-12-30.

### Reading and measuring (plan, step 3)

- [x] T007 [P] `Page/tests/make-vehicle-package.js`: makes small packages in memory for the tests: ZIP, prefab, render prefab with bones, model packed with the encoder of meshoptimizer and the zstd of Node.js, surface and tiles of a texture. Made-up vehicle, no part of a mod (FR-030)
- [x] T008 `Models/vehicle-package.js`: entries, prefabs and ids from a `File`, only the needed parts; packages of other mods named in `package.deps`; checks of R3, each failing with a reason (FR-004). From the Trial and `Tools/cs2_vehicle_mesh_reader.py`
- [x] T009 `Models/vehicle-model.js`: points, triangles, texture coordinates, all submeshes; bones and the place of each mesh on the vehicle; left-hand traffic versions left out (R3; `data-model.md`, Model). Tests: a lying and a shifted model stand right
- [x] T010 `Models/vehicle-texture.js`: base colour from `.VTTexture` and `.VTSurface` as packed tiles; missing or unreadable gives a note, not a failure (`data-model.md`, Texture)
- [x] T011 [P] `Models/plate-measuring.js`: surface, depth and tilt, turned plates, rule for ties, warnings (R5; `data-model.md`, Place and Warnings; thresholds of `Tools/cs2-propose-vehicle-plate-positions.py`). Tests on simple shapes: wall, slope, hole, edge, round bumper. The rule for ties also goes into `Tools/cs2-measure-vanilla-plate-positions.py`
- [x] T012 `Page/tests/compare-with-installed-mods.mjs` with the command `compare-with-installed-mods`: models, textures and places of all curated vehicles on the disk against the Python code; lists every difference, in parts that run side by side, each about a minute. Not part of the usual tests. Result into `quickstart.md` (FR-028, SC-003)

**Checkpoint**: at most 1 mm and 0.5 degrees apart, eCitaro G3XL (148541) included; `vehicle-plate-positions.json` unchanged. Otherwise stop here.

## Phase 3: User Story 1 - Find a vehicle and see it (P1; plan, step 4)

**Goal**: list and textured model with curated plates. **Independent test**: quickstart, steps 4 to 6, points 1 to 5.

- [x] T013 [P] [US1] `Models/vehicle-list.js`: newest version of each mod, tags from `pdx_mods_cache.json`, start of each prefab, number of mods not opened, one mod by its ID, way without the game's list with progress and stop (R4, FR-008; `data-model.md`, Mod and Vehicle)
- [x] T014 [P] [US1] `Vehicles/position-entries.js`: curated entries, "same as" resolved, props that follow their vehicle, state of a vehicle (`data-model.md`, Position and State); the build puts `vehicle-plate-positions.json` into the page
- [x] T015 [US1] `Vehicles/vehicle-worker.js`: list, model and measuring in a background worker, the newest request wins, a failure names package and reason
- [x] T016 [US1] `Vehicles/game-folder.js`: folder dialog, any folder from the game's to `pdx_mods`, wrong folder explained; single package by dialog or dropping (FR-007, FR-010). The folder is opened for reading only (FR-003)
- [x] T017 [US1] `Vehicles/vehicle-view-3d.js`: front, rear and free view, light, turning and zoom, also by keyboard; tiles decoded by the graphics card, grey without; memory freed on change (R6, FR-011)
- [x] T018 [US1] `Vehicles/plate-picture.js`: plate of the chosen country on a canvas with the numbers of `text-places.js`, laid on the model in true size with tilt and turn (FR-012). Compared with the preview of the countries' part
- [x] T019 [US1] `Vehicles/vehicle-screen.js`: list with thumbnails, search and states, vehicle with views, country for the picture, notes (FR-009, FR-013); names of mods only as text. Texts in `Page/src/texts-en.js` (FR-005)
- [x] T019a [US1] Switch between light, dark and system in the header, `Page/src/page.js`; starts with the system and is remembered where the browser allows it
- [x] T020 [P] [US1] `Page/tests/vehicle-list-and-model.test.js`: packages of T007, also damaged ones, two versions, missing dependency, same prefab name twice
- [x] T021 [US1] Measure: list within 10 s, usual vehicle within 1 s, LiAZ-5256 (171752) within 5 s (SC-002, SC-004); 0 connections (SC-006)
- [x] T022 [US1] Show the part "Vehicles"; try in Edge and Chrome (`quickstart.md`, steps 4 to 6, points 1 to 5; accepted 2026-12-30).
- [x] T022a [US1] Author of the mod in the list and in the search

**Checkpoint**: useful alone: shows what has plates and how they sit.

## Phase 4: User Story 2 - Place the plates and use them in the game (P1; plan, step 5)

**Goal**: a position file made by clicking. **Independent test**: a vehicle without plates, file in the player's folder.

- [x] T023 [P] [US2] `Shared/position-check-examples.json` after `contracts/shared-vehicle-position-examples-v1.md`: go through `src/RealisticLicencePlates.Core/WriteEverywhereLayouts/VehiclePositionReader.cs` line by line; `Tests/SharedVehiclePositionExamplesTests.cs` reads it; moved cases leave `Tests/VehiclePositionReaderTests.cs`, none is lost (FR-029)
- [x] T024 [US2] `Vehicles/position-checks.js`: same verdicts as the mod for one file together with the curated one (R8, FR-024; ranges: `data-model.md`, Place.x, Place.y, Place.z, Place.tilt, Place.turn); test with `Shared/`
- [x] T025 [US2] `Vehicles/place-by-click.js`: ray through the pixel, spot on the body, side of the vehicle, measuring; a click beside the body does nothing (FR-014, FR-018)
- [x] T026 [US2] `Vehicles/form-place.js`: kind, side left out, no plates; height, sideways, depth, tilt and turn as slider and number; depth and tilt follow the body until the player fixes them (FR-015, FR-016; `data-model.md`, Place). Trailers and motorcycles start without a front plate
- [x] T027 [US2] Warnings in the view and in the form, per side, never blocking (FR-017)
- [x] T028 [US2] `Vehicles/write-positions.js` and the download dialog in `vehicle-screen.js`: format 1, rounding and `source` of `data-model.md`; path of the player's folder, steps up to "Reload vehicle files", note that an entry replaces the curated one also after updates; question before changes are lost (FR-022, FR-025, FR-026)
- [x] T029 [US2] `Page/tests/placing-and-writing.test.js`; the test writes files to `artifacts/vehicle-position-files-of-page`, `Tests/VehiclePositionFilesOfPageTests.cs` reads them with the mod's reader, skipped with a message if they are missing
- [x] T030 [US2] Try in Edge and Chrome (`quickstart.md`, points 6, 7 and 11; the points work, the time for SC-001 was not taken).
- [x] T030a [US2] After the first trial: outline of the plate at the mouse in the size of the chosen country and kind, moving the vehicle in the free view, date and time in the file name

**Checkpoint**: first version players could use.

## Phase 5: User Story 3 - Several vehicles, variants and existing files (P2; plan, step 6)

**Goal**: whole mods and existing files. **Independent test**: mod with variants, download, open, change one.

- [x] T031 [US3] `Vehicles/position-history.js`: one step back, a drag is one step, back to the curated position takes the entry out of the file (FR-021; `data-model.md`, What the page keeps)
- [x] T032 [US3] "Same places as" for other vehicles, those of the same mod first, searchable; no circles (FR-019) in `Vehicles/form-place.js`
- [x] T033 [US3] Opening a position file, in `vehicle-screen.js` and `position-entries.js`: vehicles that are not installed are listed too, faulty entries named, the rest taken; unchanged entries and their information kept (FR-022, FR-023). The download then holds the old and the new entries, and the dialog says to put it in the place of the opened file
- [x] T034 [US3] `Page/tests/several-vehicles-and-round-trip.test.js`: curated file and all files of `Shared/` without mistakes opened and written: 0 differences for the mod (SC-007)

## Phase 6: User Story 4 - Vehicles that use a model of the game (P3; plan, step 6)

- [x] T035 [P] [US4] `Tools/cs2-write-vanilla-vehicle-model-ids.mjs` writes `vehicle-plate-positions/vanilla-vehicle-model-ids.json` from the game's packages: ids and names only, with the game version; same input, same file (R7)
- [x] T036 [US4] Offer "same places as" the vehicle of the game; for an unknown model say so and leave the choice by hand; vehicles with own and game models show the own parts with a note (FR-020) in `Vehicles/vehicle-screen.js`; test
- [x] T037 [US4] Try stories 3 and 4 in Edge and Chrome, Firefox if at hand (`quickstart.md`, points 8 to 10, 12 and 13).

## Phase 7: In the game (plan, step 7)

- [x] T038 All tests of both sides, final build, nothing changed in `src/` or in the format (FR-031), list for the round in the game with at least five vehicles, among them a bus and a trailer
- [x] T039 Round in the game (`quickstart.md`, step 7; SC-005).

## Phase 8: User Story 5 - One code for the page and the project's own work (P3; plan, step 8)

**Goal**: no reading and measuring in Python. **Independent test**: comparison of T012 and one new vehicle with the skill.

- [x] T040 [US5] `Tools/cs2-read-and-measure-vehicle-models.mjs`: `list`, `measure`, `export` after `contracts/vehicle-model-commands-v1.md`; vehicles of the game too
- [x] T041 [US5] `Models/plate-finder.js`: port of `Tools/cs2-detect-vehicle-plate-positions.py` for `find`; same result for all rows of `vehicle-plate-positions/detected-vehicle-plates.csv` whose mod version is on the disk. Not used by the page (FR-018)
- [x] T042 [US5] Scripts in `Tools/` after the table in the contract: take data from the commands, same options and pictures; `cs2_vehicle_texture_reader.py` only decodes tiles (R9)
- [x] T043 [US5] Compare old and new on the last three batches of vehicles: proposals and pictures; adjust `.claude/skills/cs2-rlp-add-vehicle-plate-positions/SKILL.md` and `Tools/README.md`
- [x] T044 [US5] One new vehicle with the skill before the old code is removed.
- [x] T045 [US5] Remove the Python code for reading and measuring and the comparison with it; expected results of T012 for made-up vehicles stay as tests (FR-027). meshoptimizer 0.22 goes from `Tools/package.json`

## Phase 9: Polish

- [X] T045a `/design:design-critique` on the page, both parts, light and dark, after phase 6 when all functions are there; among others whether warnings catch the eye enough and whether the view needs a larger size.
- [X] T045b All twelve findings, four filters, icons, tips, one field for the country, name and path of the opened folder. Tried in Edge and Chrome
- [X] T045c T045b looked at again: accepted on 2026-12-30, after new names for the two buttons that drop own places.
- [x] T046 [P] `docs/vehicle-positions-guide.md` (page first, by hand after it), `docs/country-format-guide.md`, `README.md`: names, commands, no public link
- [x] T047 State and commands in the project documents (left for later: saving into the player's folder)

## Dependencies

T001 → T002 → T003 → rest. T004 → T005 → T006. T007 and T008 → T009, T010 → T012; T011 → T012. The look (T004 to T006) and the models (T007 to T012) do not touch the same files and can go side by side after T003.

T012 → phase 3. T013 → T015 → T016; T014, T017, T018 → T019 → T020 to T022. T019 also needs T006. T023 → T024; T025 to T028 → T029 → T030. T031 → T032, T033 → T034. T035 → T036 → T037 → T038 → T039. T040, T041 → T042 → T043 → T044 → T045 → T046, T047.

Phase 8 may wait: today's skill works until then, and new vehicles can be added at any time.

## Parallel Opportunities

After T003: look and models. T007 and T011; T013 and T014; T017 with either; T023 beside T025; T035 beside phase 5.

## Implementation Strategy

Phases 1 to 4 are the first version players could use. One commit per task or small group, on the branch.
