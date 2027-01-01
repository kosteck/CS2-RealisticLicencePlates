# Tasks: Plate Slots, Country Format and Numbering

**Input**: Design documents from `specs/001-plate-slots-country-format-numbering/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: included, because the constitution (V) and the success criteria ask for offline tests. They are written before the code they check.

**Paths**: `Core/` stands for `src/RealisticLicencePlates.Core/`, `Mod/` for `src/RealisticLicencePlates/`, `Tests/` for `tests/RealisticLicencePlates.Core.Tests/`.

`[P]` = can run in parallel (other files, no open dependency). `[US1]` = user story.

## Phase 1: Setup

- [x] T001 Create the mod project `Mod/RealisticLicencePlates.csproj` (net48, C# 9, imports `Mod.props` and `Mod.targets`, includes the source files of `Core/`, Newtonsoft.Json from the game with `Private=false`); after the imports set `LocalModsPath` to `artifacts/mod` unless `DeployToGame` is `true`; add `artifacts/`, `bin/` and `obj/` to `.gitignore`
- [x] T002 Create the test project `Tests/RealisticLicencePlates.Core.Tests.csproj` (net10.0, includes the source files of `Core/`); state version, release date and reason for the test framework and Newtonsoft.Json (`docs/decisions.md`)
- [x] T003 Check by evaluating the properties, without a build, that `DeployDir` of `Mod/RealisticLicencePlates.csproj` is inside `artifacts/mod`; list what the post processor may write outside the repo. Done on 2026-12-26; the list is in `quickstart.md`, section "First build"

## Phase 2: Foundational

**Blocks all user stories.**

- [x] T004 [P] Write the country model in `Core/Countries/Country.cs`: `data-model.md` Country, Plate design, Code list and home region, Number pattern
- [x] T005 [P] Convert `vehicle-plate-positions/vehicle-plate-positions.json` with a script from `slot` to `kind` (`data-model.md` Vehicle position.kind), all other values unchanged; adapt `tools/cs2-vehicle-plate-detector/cs2-measure-vanilla-plate-positions.py`, which writes this file, and `vehicle-plate-positions/generate-vehicle-plate-layouts.py`, which reads it
- [x] T006 [P] Tests for reading a correct country and for errors 1 to 5 of the contract in `Tests/CountryReaderTests.cs`
- [x] T007 Read and check country folders in `Core/Countries/CountryReader.cs`: checks 1 to 5 and 10 of `contracts/country-format-v1.md`, all errors of a folder in one result, paths stay inside the folder
- [x] T008 [P] Read the vehicle positions in `Core/WriteEverywhereLayouts/VehiclePositions.cs`: `data-model.md` Vehicle position.prefab (unique) and Vehicle position.kind (`motorcycle` only rear); slot from kind and side as in Plate slot

**Checkpoint**: country and positions can be read and tested without the game.

## Phase 3: User Story 1 - Polish plates without manual setup (P1, MVP)

**Goal**: Polish plates on all 72 vehicles, nothing to import.

**Independent test**: quickstart, offline steps 2 and 3, then round 1 in a city that never had plates.

### Tests

- [x] T009 [P] [US1] Test in `Tests/VehicleLayoutTests.cs`: 72 vehicle layouts, position and tilt equal to those of the PoC (SC-002)
- [x] T010 [P] [US1] Test in `Tests/PlateTemplateTests.cs`: templates of Poland equal to the PoC templates except names and formulas, including `emissiveIntensity` 4 with black and no `updateGroup` on the number (FR-020)

### Implementation

- [x] T011 [P] [US1] Make `plate-templates/PL-standard/generate-pl-standard-plate-images.py` write the backgrounds and mask images to `countries/PL/images/`; image content unchanged
- [x] T012 [P] [US1] Create `countries/PL/country.json` with designs, fonts and slots taken 1:1 from the PoC, one provisional pattern per kind, and `countries/PL/SOURCES.md`; copy the fonts through `fonts/polish-licence-plate-font/generate-polish-licence-plate-font.py`; create `countries/default-country.txt`
- [x] T013 [US1] Write plate templates in `Core/WriteEverywhereLayouts/PlateTemplateWriter.cs`: text scale from research R5, `data-model.md` Plate design
- [x] T014 [US1] Write vehicle layouts in `Core/WriteEverywhereLayouts/VehicleLayoutWriter.cs` with the template name as a formula (research R2)
- [x] T015 [US1] Find WE and check all members of research R3 in `Mod/WriteEverywhereMembers.cs`; log WE's version and each missing member; a missing one switches off only its part
- [x] T016 [US1] Register layout folder and images in `Mod/WriteEverywhereConnection.cs` when the world is ready (research R1, R4)
- [x] T017 [US1] Set fonts and replacements after each city load in `Mod/PlateFontSystem.cs` (`OnGameLoadingComplete`, game mode only, limited retries, log entry), touching only entries of this mod (research R3)
- [x] T018 [US1] Text functions `Mod/PlateTemplateNames.cs` (one per slot) and `Mod/PlateNumber.cs` (`Whole`, `Row1`, `Row2`), at first with fixed text
- [x] T019 [US1] Start of the mod in `Mod/Mod.cs`: everything set in `OnLoad`, not in field initialisers; folder from `asset.path`; writes the generated layouts to `ModsData/RealisticLicencePlates/generated-we-layouts`
- [x] T020 [US1] Options class `Mod/RealisticLicencePlatesSetting.cs` (unique class name, real defaults) with the country as a dropdown; the test folder `tests/countries/TEST` is included with `-p:IncludeTestCountries=true`
- [x] T021 [P] [US1] Create the test country `tests/countries/TEST` with a yellow rear plate and other front plate, for long and narrow slots (FR-019)
- [x] T022 [US1] Build into `artifacts/mod`, compare the content with the file list expected, run all tests; then the checklist of quickstart, round 1. Done on 2026-12-26

**STOP: test round 1 in the game.** Lettering and switching must work, or the fallback from research R2 or R3 is planned first.

- [x] T023 [US1] Write down the results of round 1 with versions; correct the statements that turned out wrong

## Phase 4: User Story 2 - Realistic numbers (P2)

**Goal**: every vehicle has its own number by the rules of the country.

**Independent test**: tests for all 65,536 seeds, then a busy road in the game.

### Tests

- [x] T024 [P] [US2] Tests in `Tests/NumberMakerTests.cs`: fixed examples of `contracts/numbering-algorithm-v1.md`, all seeds match a pattern (SC-003), another home region leaves vehicles from elsewhere unchanged
- [x] T025 [P] [US2] Tests in `Tests/NumberStatisticsTests.cs`: equal numbers with a mix of vehicles like in a large city (SC-004) and leading digits (SC-005); drawn from 20 vehicle prefabs instead of the real mix (an assumption)

### Implementation

- [x] T026 [P] [US2] Hash and random series in `Core/Numbering/StableRandom.cs` exactly as in the contract
- [x] T027 [US2] Number maker in `Core/Numbering/NumberMaker.cs`: `data-model.md` Number pattern, Code list and home region, Plate number; forbidden combinations with at most 100 new tries
- [x] T028 [P] [US2] Polish patterns for all kinds in `countries/PL/country.json` from `research-number-patterns-poland-germany.md`, sections 1.2 to 1.5; no group of only zeros
- [x] T029 [P] [US2] Short hand-picked code list `countries/PL/codes/districts.csv` (about 30 well-known cities and districts, rough weights, voivodeship letter), home region Warszawa, share 0.8; mark the weights as rough guesses in `countries/PL/SOURCES.md`
- [x] T030 [US2] Connect `Mod/PlateNumber.cs` to the number maker: prefab name kept per prefab and cleared before each city load, number kept per seed and prefab and cleared when an option changes
- [x] T031 [US2] Home region in `Mod/RealisticLicencePlatesSetting.cs`: entries and label from the country, hidden without a list, remembered per country, unknown value falls back to the default with a log entry (`data-model.md` Options)
- [x] T032 [US2] Check that three-letter codes with 8 characters stay inside the text field of the long Polish plate, with the preview tool `tools/cs2-vehicle-plate-detector/cs2-draw-plate-layouts-on-vehicles-preview.py`. Not needed any more: the patterns chosen on 2026-12-26 have at most 7 characters, and 8 characters looked fine in the PoC

**Checkpoint**: Polish numbers complete, checked offline.

## Phase 5: User Story 3 - Another country as data only (P3)

**Goal**: Germany as a folder, no change to the code.

**Independent test**: the commit with `countries/DE` changes nothing under `src/` (SC-006).

- [x] T033 [P] [US3] Download GL-Nummernschild-Mtl from the author's repository at commit `c108a385ad67eab0e4e7cc9e1f5c3b9072bdbbd2` to `fonts/gl-nummernschild/original/`, with `LICENSE.txt`; check letters, digits, umlauts and the embedding flag. Done 2026-12-26; the font went straight to `countries/DE/fonts/`, because nothing has to be changed in it (T034)
- [x] T034 [US3] Script `fonts/gl-nummernschild/add-small-j-to-gl-nummernschild.py`: adds "j" with the shape of the capital J, renames the copy, keeps the original notice, writes to `countries/DE/fonts/`; add the font to `SOURCES.md`. Not needed: version 2.026 already has a "j" as high as the capitals, so no script was written and the font is shipped unchanged
- [x] T035 [P] [US3] Generator for the German backgrounds `plate-templates/DE-standard/generate-de-standard-plate-images.py` (long, short, two rows), output in `countries/DE/images/`, no seals, sources in `countries/DE/SOURCES.md`
- [x] T036 [US3] `countries/DE/country.json` and `countries/DE/codes/districts.csv`: patterns, forbidden combinations and 12 trial codes from `research-number-patterns-poland-germany.md`, section 2
- [x] T037 [P] [US3] Test in `Tests/BuiltInCountriesTests.cs`: every built-in country passes the check, all seeds match, no forbidden combination appears, and the source code under `src/` contains no country code or name
- [x] T038 [US3] Switching in the running city in `Mod/RealisticLicencePlatesSetting.cs`: start from `Apply()` after comparing old and new values, not from setters. Already done with phase 4

**Checkpoint**: Germany and TEST selectable, no code change for Germany.

## Phase 6: User Story 4 - Own country folder (P4)

**Goal**: own folders appear in the options, faulty ones are explained.

**Independent test**: copy a country with another colour, then break it in five ways (SC-007).

- [x] T039 [P] [US4] Tests in `Tests/BrokenCountryFolderTests.cs` for errors 1 to 10 of the contract that check folder, file and reason; each breaks a copy of `countries/PL`, so no broken folders are kept in the repository
- [x] T040 [US4] Remaining checks 6 to 9 of the contract in `Core/Countries/CountryReader.cs`, including the characters of fonts, read by `Core/Countries/TrueTypeCharacterReader.cs`
- [x] T041 [US4] Read `ModsData/RealisticLicencePlates/countries` in `Mod/Mod.cs`; built-in wins over an own folder with the same code; both named in the log
- [x] T042 [US4] Guide for authors `docs/country-format-guide.md`: fields, largest plate size per slot (FR-003), a small complete example, common errors (FR-010)
- [x] T048 [US4] JSON Schema `countries/country-format-v1.schema.json`, copied by the mod next to the player's countries; `Tests/CountrySchemaTests.cs` keeps it equal to the program
- [x] T049 [US4] Note in the options that names the country folders left out

## Phase 7: Polish and Release Preparation

- [x] T043 Change five vehicles from reduced to long plates in `vehicle-plate-positions/vanilla-plate-heights-chosen-by-eye.json` and `vehicle-plate-positions/vehicle-plate-positions.json`; measure depth and tilt again; adapt FR-004 and the expected values of T009 to the changed vehicles only
- [x] T044 [P] Removal text of research R8 in `README.md`, in the description in `Mod/Properties/PublishConfiguration.xml` and as a label in `Mod/RealisticLicencePlatesSetting.cs` (FR-024). Written 2026-12-26 as a draft; `Tests/RemovalAdviceTests.cs` keeps the texts equal. Taken out of the options on 2026-12-28, README and description stay; a button that opens the log folder came instead
- [x] T045 [P] Remove the names `PolishLicencePlates` and `PlateSlot_*` from the generators and documents; the tests of T009 and T010 have their own copy of the reference values. Done 2026-12-26
- [x] T046 Full build into `artifacts/mod`, all tests, comparison of the file list; then the checklist of quickstart, round 2

**STOP: test round 2 in the game**, including game speed (SC-008).

- [x] T047 Write down the results, update the project documents and `SOURCES.md`

## Coverage

| Requirement | Tasks |
|---|---|
| FR-001, FR-002 | T008, T014 |
| FR-003, FR-010 | T042 |
| FR-004 | T005, T009, T043 |
| FR-005 to FR-008 | T004, T007, T013 |
| FR-009 | T006, T007, T039, T040 |
| FR-011 to FR-014 | T024 to T030 |
| FR-015, FR-022, FR-023 | T029, T031, T036 |
| FR-016 | T015 to T017, T019 |
| FR-017, FR-018 | T020, T038, T041 |
| FR-019 | T021, T033 to T036 |
| FR-020 | T010 |
| FR-021, FR-024 | T022 (round 1), T044 |
| SC-001 | T022 (round 1), T046 (round 2) |
| SC-002 to SC-005 | T009, T024, T025, T037 |
| SC-006, SC-007, SC-008 | T037, T039, T046 (round 2) |

## Dependencies

- Setup → Foundational → US1 → **round 1** → US2 → US3 → US4 → Polish → **round 2**.
- US2 can start with T024 to T029 before round 1: these parts do not depend on WE. The same goes for T033 to T035.
- US3 needs the number maker (T027) and the options (T020). US4 needs the reader (T007).
- T043 was done together with T005 on 2026-12-26 (long plates for five models).

## Parallel Examples

- Phase 2: T004, T005 and T006 together.
- US1: T009, T010, T011, T012 and T021 together, after T004 to T008.
- While round 1 is prepared: T024 to T026, T028, T029, T033 and T035.

## Implementation Strategy

MVP is phases 1 to 3: Polish plates without import, with fixed text, checked in round 1. It settles whether the way through WE works before the rest is built. US2 to US4 follow and are tested together in round 2, because starting the game takes many minutes.
