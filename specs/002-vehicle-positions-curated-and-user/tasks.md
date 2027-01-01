# Tasks: Vehicle Positions, Curated and from the Player

**Input**: Design documents from `specs/002-vehicle-positions-curated-and-user/`, plan accepted on 2026-12-28

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: included, because the constitution (V) and SC-003, SC-004 and SC-007 ask for them.

**Paths**: `Core/` stands for `src/RealisticLicencePlates.Core/WriteEverywhereLayouts/`, `Mod/` for `src/RealisticLicencePlates/`, `Tests/` for `tests/RealisticLicencePlates.Core.Tests/`, "contract" for `contracts/vehicle-positions-format-v1.md`.

`[P]` = can run in parallel (other files, no open dependency). `[US1]` = user story.

## Phase 1: Setup

- [x] T001 Save the 72 vehicle layouts the current code writes as the reference for the comparison (outside git)

## Phase 2: Foundational

**Blocks all user stories.**

- [x] T002 Convert `vehicle-plate-positions/vehicle-plate-positions.json` to `formatVersion` and `vehicles`, the 72 entries unchanged (FR-006); adapt `tools/cs2-vehicle-plate-detector/cs2-measure-vanilla-plate-positions.py` and `cs2-draw-plate-layouts-on-vehicles-preview.py` in the same folder
- [x] T003 Tests for the contract in `Tests/VehiclePositionReaderTests.cs`: the three forms, limits, unknown fields, unsafe names, whole file against single entry, player before curated, files merged, `sameAs` across sources, over several steps, in a circle and without a target
- [x] T004 Read, check, merge and follow `sameAs` in `Core/VehiclePositionReader.cs` (`data-model.md` PositionFile, PositionEntry, PositionMistake, VehicleCatalogue); reduce `Core/VehiclePositions.cs` to the result (`data-model.md` VehiclePosition)
- [x] T005 Move the existing tests to the new reader; compare the 72 layouts with T001 (SC-003)

**Checkpoint**: same layouts as before, all rules tested without the game.

## Phase 3: User Story 1 - Plates on a vehicle the mod does not know (P1, MVP)

**Goal**: files in the player's folder count. **Independent test**: quickstart, part B.

- [x] T006 [P] [US1] JSON Schema in `vehicle-plate-positions/vehicle-positions-format-v1.schema.json` and a test in `Tests/VehiclePositionSchemaTests.cs` that it has the same fields as the reader
- [x] T007 [US1] `Mod/Mod.cs`: make `ModsData/RealisticLicencePlates/vehicles`, put the schema there, read both sources, log mistakes and which file replaces a curated entry; `Mod/RealisticLicencePlates.csproj`: ship the schema
- [x] T008 [US1] `Mod/RealisticLicencePlatesSetting.cs`: note with the names of the files that have mistakes; the button for the log folder shows for both kinds of mistakes
- [x] T009 [P] [US1] Guide `docs/vehicle-positions-guide.md` with an example and how to find the name of a prefab (FR-010); a test reads the example; links in `README.md` and `Mod/Properties/PublishConfiguration.xml`

## Phase 4: User Story 3 - Plates on prop versions (P3)

**Goal**: 56 props follow their vehicles. **Independent test**: quickstart, part C.

- [x] T010 [US3] 56 `sameAs` entries in `vehicle-plate-positions/vehicle-plate-positions.json` (FR-015), source of the names in `SOURCES.md`, test in `Tests/VehicleLayoutTests.cs` (SC-007). Replaced on 2026-12-28 by the rule in `VehiclePositionReader.cs` (FR-015, FR-016)

## Phase 5: User Story 2 - Try a position without restarting the game (P2)

**Goal**: the button. **Independent test**: quickstart, part A. Goes to the backlog if part A fails.

- [x] T011 [US2] `Mod/WriteEverywhereMembers.cs`: `TemplatesManagementBridge.ForceReloadLayouts`; without it only the button is hidden
- [x] T012 [US2] `Mod/Mod.cs`, `Mod/PlateNumber.cs`: read again, write the layouts, replace the kinds, call WE; a failure keeps the old state
- [x] T013 [US2] `Mod/RealisticLicencePlatesSetting.cs`: button "Reload vehicle files" with a description that names the wait and the vanishing lettering

## Phase 6: User Story 4 - Note about a second plate mod (P4)

- [x] T014 [US4] `Mod/RealisticLicencePlatesSetting.cs` and `Mod/Mod.cs`: note while `K45WE_VehiclePlates` is loaded (FR-018, research R6)

## Phase 7: Polish

- [x] T015 All tests, compile check, full build into `artifacts/mod`; compare with the last build which files changed
- [x] T016 Check that the installed WE has all members the mod uses, without starting the game
- [x] T017 Make the test files for the game round (`quickstart.md`, parts A and B)
- [x] T018 One test round in the game (`quickstart.md`)
- [x] T019 Write down the results

## Dependencies

T001 → T002 → T003 → T004 → T005 → everything else. T007 before T008, T012 and T014. T011 before T012 before T013. T010 needs only T005.

User story 3 comes before user story 2 here although its priority is lower: it is data only, and the order of the plan says so.

## Parallel Opportunities

T006, T009 and T010 touch different files and can be done side by side after T005.

## Implementation Strategy

Phases 1 to 3 are usable on their own. Phases 5 and 6 can each be left out without touching the others.
