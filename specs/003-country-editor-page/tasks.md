# Tasks: Page for Making Countries

**Input**: Design documents from `specs/003-country-editor-page/`, plan accepted on 2026-12-28

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: included, because the constitution (V) and user story 3 ask for them.

**Paths**: `Page/` stands for `country-editor-page/`, `Shared/` for `tests/shared-country-examples/`, `Tests/` for `tests/RealisticLicencePlates.Core.Tests/`, "contract" for `contracts/shared-country-examples-v1.md`, "R3" for that section of `research.md`.

`[P]` = can run in parallel (other files, no open dependency). `[US1]` = user story.

## Phase 1: Setup

- [x] T001 Bring the branch up to the local `main` with the United Kingdom and Ukraine (merged there on 2026-12-28) and run the tests in `Tests/`
- [x] T002 `Page/package.json` and `Page/package-lock.json`: esbuild 0.28.2 for the build only, commands `test` and `build` (`node_modules` is ignored already)

## Phase 2: User Story 3 - Page and mod stay in step (P2, first because all others build on it)

**Goal**: rules in JavaScript that agree with the mod, no screen yet. **Independent test**: both test programs with the shared examples; one-sided changes fail (quickstart, SC-008).

Shared examples and the mod's side:

- [x] T003 [US3] Go through `src/RealisticLicencePlates.Core/Countries/CountryReader.cs`, `CodeListReader.cs` and `ShortPattern.cs` line by line; write `Shared/country-check-examples.json` with an example for each kind of message, the 17 cases of `Tests/BrokenCountryFolderTests.cs` and the rows of R7; files such as the font without "j" into `Shared/files/`
- [x] T004 [P] [US3] `Shared/number-examples.json`: the six fixed numbers of `Tests/NumberMakerTests.cs` and the cases the contract lists; expected values not taken from either side
- [x] T005 [P] [US3] `Shared/calculate-number-checksums.py`, written from the numbering contract and not from the C# code; it writes `Shared/number-checksums-all-seeds.json` and checks itself against `Shared/number-examples.json`
- [x] T006 [US3] `Tests/SharedCountryExamplesTests.cs` reads all three files; then take the moved cases out of `Tests/BrokenCountryFolderTests.cs` and `Tests/NumberMakerTests.cs` and show that none is lost (FR-026 to FR-029)

The page's side, each module with its test in `Page/tests/`:

- [x] T007 [P] [US3] `Page/src/stable-random.js`: FNV-1a, SplitMix64, draws, rounding of the home share like .NET (R5)
- [x] T008 [P] [US3] `Page/src/short-pattern.js` and `Page/src/code-list.js`: read and write both, same mistakes as the mod
- [x] T009 [P] [US3] `Page/src/truetype-font.js`: characters like `TrueTypeCharacterReader.cs`, boxes, widths, kerning, proposal for `capitalToJ` (R3, R4); expected values from fontTools
- [x] T010 [P] [US3] `Page/src/forbidden-rules.js`: reads a rule and says whether the page vouches for it (R6)
- [x] T011 [P] [US3] `Page/src/json-parser.js` and `Page/src/country-description.js`: read `country.json` with the fields and types of our schema; an unknown keyword of the schema fails
- [x] T012 [US3] `Page/src/number-maker.js` with samples (FR-013; `data-model.md`, Sample); after T007, T008 and T010
- [x] T013 [US3] `Page/src/country-checks.js`: three stages (R8), tolerated spellings (R7), findings and verdict (FR-007, FR-009, FR-030; `data-model.md`, Finding); after T008 to T012
- [x] T014 [US3] `Page/tests/shared-country-examples.test.js`: all three shared files, one test per country so that they run side by side; no name of a country in the code (FR-005): in `Page/tests/built-page.test.js`

**Checkpoint**: 100 % agreement on verdicts and files (SC-002), 0 differences in numbers (SC-003).

## Phase 3: User Story 1 - See and check a country without the game (P1, MVP)

**Goal**: open and look. **Independent test**: quickstart, "In the browser", first three points, network off.

- [x] T015 [P] [US1] `Page/src/text-places.js`: places of the characters and squeezing like WE at quality 100 (R3, `data-model.md`, Plate picture); test against values calculated separately
- [x] T016 [P] [US1] `Page/src/zip-reader.js` and `Page/src/open-country.js`: ZIP, folder and built-in country (R10; `data-model.md`, Open country); refuses paths that leave the folder; opens a faulty country as far as it can be read (FR-006); asks if a ZIP holds several countries (FR-004)
- [x] T017 [P] [US1] `Page/src/texts-en.js`: all texts of the page (FR-032)
- [x] T018 [US1] `Page/src/background-work.js`: checks and samples in the background, stopped after 2 seconds, names the rule (R6)
- [x] T019 [US1] `Page/src/plate-preview.js`: draws the five places, "no plate" for a missing one, and says what looks different in the game (FR-011, FR-012); other font if the browser refuses one (R4)
- [x] T020 [US1] `Page/country-editor-page.html`, `Page/country-editor-page.css`, `Page/src/main.js`: opening, plates, samples with their pattern, choice of home region, findings, all following each change (FR-014, FR-015); texts only as text (FR-003)
- [x] T021 [US1] `Page/build-country-editor-page.mjs`: one file in `artifacts/` with schema, vehicle names and every folder of `countries/`, and the rule against connections (R1, FR-001, FR-002); `Page/tests/built-page.test.js` checks that rule and that no address of a server is in it (SC-005)
- [x] T022 [US1] Try the built page in Edge and Chrome from the disk (`quickstart.md`); accepted 2026-12-29

**Checkpoint**: usable alone as a checker for countries written in a text editor.

## Phase 4: User Story 2 - Change numbers and codes, and take the country into the game (P2)

**Goal**: an own country without a text editor. **Independent test**: three own codes from a built-in country, ZIP, opened again.

- [x] T023 [P] [US2] `Page/src/zip-writer.js`, `Page/src/write-country.js` and `Page/src/editable-country.js`: one folder named like the code; content of `country.json` and code lists kept, other files byte for byte (FR-021, FR-022)
- [x] T024 [P] [US2] `plate-templates/neutral-template/generate-neutral-template-plate-images.py`: three plain backgrounds with surface pictures, no country's features
- [x] T025 [US2] Download Source Sans Pro Regular 3.006 with its licence from Adobe's release; `Page/neutral-template/` with `country.json`, pictures, font and `SOURCES.md` (`data-model.md`, Neutral template)
- [x] T026 [US2] Form tabs General, Numbers and Codes in `Page/src/form-general.js`, `form-numbers.js`, `form-codes.js`: every field, both forms of a pattern part by part, further columns, explanations from the schema (FR-016, FR-017), jump from a finding to its field (FR-008)
- [x] T027 [US2] "New country", download with verdict, reminders and steps for the player's folder, question before changes are lost (`data-model.md`, States) in `Page/src/main.js` (FR-020, FR-023 to FR-025, FR-031)
- [x] T028 [US2] `Page/tests/changing-and-round-trip.test.js`: every built-in country, the test country and the template opened and written again; writes the ZIPs to `artifacts/country-editor-page-zips`; `Tests/CountryEditorPageZipTests.cs` reads them with the mod's reader and compares the numbers, skipped with a message if they are missing (SC-004, SC-010)
- [x] T029 [US2] Measure a change with 500 code lines (SC-007); try in Edge and Chrome; accepted 2026-12-29

## Phase 5: User Story 4 - Change the look of the plates (P3)

**Goal**: own sizes, texts, pictures and fonts. **Independent test**: own background and font in a country, text moved.

- [x] T030 [P] [US4] `Page/src/form-plates.js`: designs, text fields, places; which places a design is used in; hint for a plate larger than its place (FR-010)
- [x] T031 [P] [US4] `Page/src/form-files.js`: add, replace and remove pictures and fonts, whether they fit and why not, proposal for `capitalToJ` (FR-018, FR-019)
- [x] T031a [US4] `Page/src/surface-pictures.js`: neutral surface picture for backgrounds without one, hints for missing ones and other sizes (FR-018)
- [x] T032 [US4] Try in Edge and Chrome with an own picture and font; accepted 2026-12-29

## Phase 6: Polish

- [x] T033 Change each of the ten checks and one step of the numbering on one side only: at least one test fails each time; results into `quickstart.md` (SC-008)
- [x] T034 All tests of both sides, final build, the whole list "In the browser" in `quickstart.md`, also in Firefox if at hand
- [ ] T035 One round in the game: SC-001, SC-006, SC-009, SC-010 (`quickstart.md`). SC-009 passed on 2026-12-30, the others are open
- [x] T036 Changes in the shared files (`README.md`, `SOURCES.md`, `docs/country-format-guide.md`)

## Dependencies

T001 → T002 and T003. T003 to T006 before T014. T007 to T011 → T012 → T013 → T014 → phases 3, 4 and 5 in this order. T015 needs T009. T018 needs T013. T019 needs T015. T020 needs T016 to T019; T021 needs T020. T025 needs T024. T028 needs T023 and T025. T033 to T036 last.

User story 3 comes before user story 1 although its priority is lower: a page that judges wrongly is worse than none, and the plan says so.

## Parallel Opportunities

Within the phases: T004 and T005; T007 to T011; T015 to T017; T023 and T024; T030 and T031.

## Implementation Strategy

Phases 1 to 3 are the first version that can be used. After each of the phases 3, 4 and 5 the page is tried in the browser; the next one starts only after that.
