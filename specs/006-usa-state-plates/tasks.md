# Tasks: Plates of the United States

**Input**: Design documents from `specs/006-usa-state-plates/`, plan accepted on 2027-01-01 with option A (no place of a vehicle moves) and split into two releases

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md; no contracts, because no format changes

**Tests**: included, because the constitution (V) asks for them and SC-001 to SC-004 can be checked without the game.

**Paths**: `Page/` stands for `country-and-vehicle-editor-page/`, `Tests/` for `tests/RealisticLicencePlates.Core.Tests/`, `Shared/` for `tests/shared-country-examples/`, `Tools/` for `tools/cs2-vehicle-plate-detector/`, `Font/` for `fonts/american-licence-plate-font/`, `Images/` for `plate-templates/US-standard/`. "R3" is that section of `research.md`. "Patterns: California" is the part California of the section Patterns in `data-model.md`; The four countries, Designs, Backgrounds and Rules are read the same way.

`[P]` = can run in parallel (other files, no open dependency). `[US1]` = user story. **Maintainer** = waits for the maintainer's look or decision.

**No push before the finding**: the repository is public, so a push is a publication. Files of a state (`countries/US_*`, its part of `Images/`) are pushed only after the maintainer accepted the finding on rights for that state (FR-015): T020 for California, T035 for the others. Local commits are fine.

# First release: California

## Phase 1: Setup

- [x] T001 Start only when version 1.0.1 is committed: `git status` shows nothing of it in `src/` and `Tests/`. Its row in `docs/decisions.md` goes with 1.0.1, the two rows of this specification with T003 (`ec1421b`, 2027-01-01)
- [x] T002 Branch `version-1.0.1-and-usa-plates-specification`, which also holds 1.0.1; run `npm --prefix country-and-vehicle-editor-page test` and the tests in `Tests/`, note the counts (538 and 451). Keep a copy of `Shared/number-checksums-all-seeds.json` in `artifacts/` for SC-004
- [x] T003 Commit the documents: `specs/006-usa-state-plates/` and the two rows in `docs/decisions.md` (**Maintainer** agrees to the commit)

## Phase 2: Foundation (plan, step 1)

**Purpose**: what all states share.

- [x] T004 `Font/generate-american-licence-plate-font.py` with `README.md` and `OFL.txt`: own design, all characters 25.4 x 65.1 mm and 9.5 mm apart, also `1` and `I`; A-Z, digits, space, period, small "j" (R4). Scale and command line as in `fonts/chirperland-licence-plate-font/`. The small letters for "dmv.ca.gov" are shapes for the picture only and do not go into the TTF (R5). Two runs give the same file
- [x] T005 `Images/generate-us-standard-plate-images.py`: one table of colours, texts and drawings for each state, and the code that draws them; only what California needs, further states add rows. 2 pixels per millimetre, surface picture each, names as in `data-model.md`, Designs. It **refuses** lettering or a drawing of a car plate inside the margin (`data-model.md`, Backgrounds: Margin; FR-006) and names state and element
- [x] T006 [P] `Tools/cs2-draw-plate-layouts-on-vehicles-preview.py`: numbers of the country instead of the fixed Polish samples, made by `Page/src/countries/number-maker.js` through Node.js and not by a further copy of the rules. For each kind of plate the widest of the first 200 seeds, so that squeezed characters show. For `countries/PL` and `countries/GB` only the numbers on the pictures differ from before; entry in `Tools/README.md`
- [x] T007 [P] `Tests/BuiltInCountriesTests.cs`, `Every_seed_gives_an_allowed_number_for_every_kind`: a number without a gap has the whole number in `Row1` and an empty `Row2`, as `NumberMaker.cs` and the format say. Today the test expects a gap in every number, which California does not have

**Checkpoint**: font and generator run, all tests pass, no country has changed.

## Phase 3: User Story 1 - A city in California (P1)

**Goal**: "USA – California" can be chosen, and its plates sit well on all vehicles. **Independent test**: quickstart, "Without the game" with `US_CA`, then the round in the game of the first release.

### California (plan, step 1)

- [x] T008 [US1] Script font for "California" (candidate: Kaushan Script, R5): compare the look with at most two others, check the licence, put the file unchanged with its licence text beside the generator in `Images/`. Name, source and size of the file go to the **Maintainer** before the download
- [x] T009 [US1] California in the table of `Images/generate-us-standard-plate-images.py`: car and motorcycle (`data-model.md`, Designs: Car, California; Designs: Motorcycle; Backgrounds: California), no stickers (FR-008); writes to `countries/US_CA/images/`
- [x] T010 [US1] `countries/US_CA/country.json` and `fonts/` (copy of the font with its licence): names, slots and no home region (`data-model.md`, The four countries: `US_CA`), text fields (Designs: Car, California; Designs: Motorcycle), numbers (Patterns: California), `forbidden` (Rules: `forbidden`). `standard` and `narrow` are the same. Format 1 as it is, nothing in `src/` (FR-002)
- [x] T011 [P] [US1] `countries/US_CA/SOURCES.md`: own drawing, font, script font, forms with their sources and the guesses among them (R1), finding on rights (R2), the sentence that the plate is not official and not approved by the state (FR-014, FR-015)
- [x] T012 [US1] `Tests/AmericanNumberTests.cs`: the rules of Patterns: California written out once more as regular expressions, all 65,536 seeds for each kind (SC-001); shares of the patterns within one percentage point; no forbidden combination; on average fewer than 1 % of 1,000 vehicles share a number (SC-003), counted as in `Tests/NumberMakerTests.cs`, and once more for motorcycles only, drawn from **all four** curated models (with a single model equal seeds alone give about 1.5 %, R1). Further states only add rows
- [x] T013 [US1] `US_CA` in the lists that name the countries: `Tests/CountryReaderTests.cs` (line 16), `Tests/CountrySchemaTests.cs` (lines 43 to 49), `Page/tests/lists-of-supported-vehicles-and-countries.test.js` (line 17), "unchanged US_CA" in `Shared/country-check-examples.json`, numbers with and without a gap in `Shared/number-examples.json`, a number in `Page/tests/calculate-font-examples.py`
- [x] T014 [US1] `Page/tests/built-page.test.js`: no character squeezed at all for the countries with the American font (`squeeze` is 1, SC-002); the other countries keep their limit of 0.85. The existing test that opens every built-in country in the page covers California without mistakes
- [x] T015 [US1] `docs/supported-countries.md` by its script, checksums by `Shared/calculate-number-checksums.py`; compared with the copy of T002, the lines of the six countries and of `TEST` are the same (SC-004, FR-003). All tests of both sides

### Size on the vehicles (plan, steps 1 and 2)

- [x] T016 [US1] `Page/src/vehicle-models/plate-measuring.js`: `checkPlace` takes an optional size of the plate; without it everything as today. New function for the hidden strip at the upper and lower edge: rows at most 1 mm apart over the whole plate, edges included; a row counts as hidden if the body lies more than 6 mm in front of the place on over 2 % of its width (R3). `Page/tests/plate-measuring.test.js`: a body that hides 12 mm at the upper edge gives 12 mm, a narrow bar between two rows of `checkPlace` is found, and the size changes the warnings only where it is given
- [x] T017 [US1] `Tools/cs2-check-plate-size-of-country-on-vehicles.mjs <country folder>`: **all** curated places that have a plate in this country, size from its `country.json`; lists vehicle, mod, side, millimetres in front, strip at the upper and lower edge, and places without a body behind (FR-017). Marks those that are worse than with the usual size; names vehicles that could not be read. Result also as JSON in `artifacts/`. Entry in `Tools/README.md`
- [x] T018 [US1] Run it for `countries/US_CA`. Compare with the trial: 65 places on 60 vehicles, at most 17 mm at the top and 14 mm at the bottom; explain every difference. The result confirms the margin or corrects it in `data-model.md`, in the generator and in the texts that name it. Then the plates flat and large and on the vehicles named in `quickstart.md`, in `artifacts/`, to the **Maintainer**: typeface, script and proportions are settled here
- [x] T019 [US1] Pictures with `Tools/cs2-draw-plate-layouts-on-vehicles-preview.py` of **all** vehicles with curated places, in sheets in `artifacts/`; those of T018 with a problem, the vehicles of the game and the American models first. Note every plate that covers a light, hangs in the air or stands out beyond the body. **Maintainer** goes through list and pictures; accepted exceptions one by one into `quickstart.md` (FR-017, SC-006). No place changes in this feature: a vehicle that does not pass becomes a task of its own

### Rights (plan, step 3)

- [x] T020 [US1] **Maintainer** accepts the finding on rights for California (FR-015); date and result into `countries/US_CA/SOURCES.md`. Before that, no push of its files

**Checkpoint**: California complete without the game. Commit.

## Phase 4: Documents, game and release (plan, steps 4 and 5)

- [x] T021 [P] `docs/country-format-guide.md`: taken code (line 25), American sizes beside the table "Places and sizes", the hint about larger plates, the margin, long own plates that stay visible at the sides, `US_CA` as the one to copy for another state (FR-016)
- [x] T022 [P] `README.md` and the description in `src/RealisticLicencePlates/Properties/PublishConfiguration.xml`: California, American size, limit on vehicles with long own plates; no promise about further states (FR-016). Shown to the **Maintainer** before the commit
- [x] T023 [P] `SOURCES.md`, `LICENSE` (American font and script font), `docs/development-guide.md` (commands of the new generators and of the size check)
- [x] T024 Everything under "Without the game" in `quickstart.md`; each generator twice with the same result. `git diff` against the start of the branch: nothing in `src/` except the description, nothing in `vehicle-plate-positions/`, in `countries/country-format-v1.schema.json`, `countries/default-country.txt` and in the folders of the six countries, pictures included (FR-002, FR-003)
- [x] T025 Full build into `artifacts/mod`, list for the round in the game from `quickstart.md`, first release, with the vehicles of T019
- [x] T026 **Maintainer**: installing the build is agreed on for this version, the game is closed; round in the game on a copy of the save. One round together with the open points of 1.0.1 (decided on 2027-01-01)
- [x] T027 Results of the round into `quickstart.md`, corrections through the generators, then T024 again
- [ ] T028 Version and `ChangeLog` in `PublishConfiguration.xml`, state of the documents, commit. Publishing (`PublishNewVersion`), push and tag are done by the **Maintainer** or at the maintainer's word

**First release done.**

# Second release: Texas, New York, Florida

## Phase 5: User Story 2 - Texas, New York and Florida (P2; plan, step 6)

**Goal**: three more states, each known at a glance. **Independent test**: the sheet without names (SC-005), then the round in the game of the second release.

- [ ] T029 [US2] `Images/generate-us-standard-plate-images.py`: outlines of Texas, New York and Florida with few points, drawn after Natural Earth or maps of the U.S. Census Bureau; check and note the licence first (R5). The outline must not look like a character (FR-007)
- [ ] T030 [US2] The three states in the same generator: Texas with star (`data-model.md`, Backgrounds: Texas), New York with stripes and **without** waterfall, mountains, skyline and lighthouse (Backgrounds: New York, R2), Florida with an orange of our own (Backgrounds: Florida); car (Designs: Car, Texas and New York; Designs: Car, Florida) and motorcycle (Designs: Motorcycle). An option writes one sheet with the plates of all states, with or without their names, to `artifacts/` (SC-005)
- [ ] T031 [P] [US2] `countries/US_TX/`, `countries/US_NY/` and `countries/US_FL/`: `country.json` (`data-model.md`, The four countries; Patterns: Texas, New York, Florida; Rules: `forbidden`), `fonts/`, `SOURCES.md` as in T011, for New York with Vehicle and Traffic Law 402-A. Florida without `Front` and `NarrowFront`
- [ ] T032 [US2] Tests that expect a plate in every place: `Page/tests/built-page.test.js` (view of each country, squeezing) and the test "plate of every built-in country" in `Page/tests/vehicle-list-and-model.test.js`. They go through the places the country has; a new check says which built-in countries have no front plate, so that a forgotten slot still shows
- [ ] T033 [US2] The three states in `Tests/AmericanNumberTests.cs` and in the lists of T013; further checks: row 1 and row 2 on every car plate that has a drawing in the middle; the font is the same file in all four folders and in `Font/` (FR-009). Then as T015, now with California among the unchanged countries; size check of T017 for each state: the same places as California, Florida without the front
- [ ] T034 [US2] Pictures for the **Maintainer**: all four states on the same vehicles, and the sheet without names (SC-005, FR-007)
- [ ] T035 [US2] **Maintainer** accepts the finding on rights for each of the three states, one by one (FR-015); date and result into its `SOURCES.md`. A state without acceptance is taken out: folder, part of the generator, lists, texts. Before that, no push of its files

**Checkpoint**: four states complete without the game. Commit.

## Phase 6: User Story 3 - A state of one's own (P3; plan, step 7)

**Goal**: an author can make a fifth state. **Independent test**: a fifth state from California, made in the editor, is read by the mod.

- [ ] T036 [US3] In the browser with the built editor (`npm --prefix country-and-vehicle-editor-page run build`): open `US_CA`, true proportions, no mistakes, hint on the size; change code, name, picture and pattern, download the ZIP, open it again. Result into `quickstart.md`
- [ ] T037 [US3] The ZIP of T036 is read with the reader of the mod without mistakes, by the way of `Tests/CountryEditorPageZipTests.cs`; the folder is kept in `artifacts/` for the round in the game

## Phase 7: Documents, game and release (plan, step 8)

- [ ] T038 [P] `docs/country-format-guide.md` (taken codes, a country without front plates), `README.md`, the description in `PublishConfiguration.xml`, `SOURCES.md` (outlines): the three states (FR-016). Shown to the **Maintainer** before the commit
- [ ] T039 As T024 and T025, with the list of the second release and the fifth state of T037
- [ ] T040 **Maintainer**: round in the game as in T026. First point: **do the front plates go away after a change from Poland to Florida?** If not, it is a fault of the program with any country without a front plate: a fix of its own, and Florida waits for it
- [ ] T041 Results into `quickstart.md`, corrections through the generators, checks again; then version, `ChangeLog` and release as in T028

## Dependencies

First release: T001 → T002 → T003 → rest. T004 → T005 → T009. T008 → T009 → T010 → T012, T013, T014 → T015. T006 and T007 → T015. T010, T016 → T017 → T018 → T019 → T020. T018 also needs T006 and T015. T018 → T021, T022, T023. T020 to T023 → T024 → T025 → T026 → T027 → T028.

Second release: T028 → T029 → T030 → T031 → T032, T033 → T034 → T035. T028 → T036 → T037. T035, T037, T038 → T039 → T040 → T041. T034 → T038.

T020 can come as soon as T009 and T011 are done, T035 as soon as T030 and T031 are; the earlier, the less work is lost.

## Parallel Opportunities

T006 and T007 beside T004 and T005. T011 beside T012. T016 and T017 beside T008 to T015, tried with any country. T021, T022 and T023. In the second release the three folders of T031, and phase 6 beside phase 5.

Not side by side: T013 and T033 (same lists), T005, T009, T029 and T030 (same generator).

## Implementation Strategy

The first release is complete by itself and waits for nothing of the second one. T018 measures the margin before the maintainer looks at the plates, so that they are not drawn twice. Each release has one round in the game, which may also hold other changes. One commit per checkpoint, on the branch, with the maintainer's agreement.

## Coverage

| Requirement | First release | Second release |
|---|---|---|
| FR-001 | T010 | T031 |
| FR-002, FR-003, SC-004 | T015, T024 | T033, T039 |
| FR-004, FR-005 | T009, T010 | T030, T031 |
| FR-006, FR-008 | T005, T009, T018 | T030, T034 |
| FR-007 | no drawing between the characters | T029, T034, T040 |
| FR-009 | T004 | T033 |
| FR-010 to FR-013, SC-001, SC-003 | T010, T012 | T031, T033 |
| FR-014, FR-015 | T004, T005, T008, T011, T020 | T029, T031, T035 |
| FR-016 | T015, T021, T022 | T038 |
| FR-017, SC-006 | T016 to T019 | T033 (same size) |
| SC-002 | T014 | T032 |
| SC-005 | needs several states | T030, T034 |
| SC-007 | T026 | T040 |
