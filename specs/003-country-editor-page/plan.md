# Implementation Plan: Page for Making Countries

**Date**: 2026-12-28 | **Spec**: [spec.md](spec.md)

**Status**: Accepted on 2026-12-28, including esbuild as a tool for the build

## Summary

A single HTML file, opened with a double click, reads a country, checks it like the mod, shows plates and numbers calculated like in the game, lets the author change everything in a form and writes a ZIP. The rules the page shares with the mod are written a second time in JavaScript. Both versions are tested against the same example files.

    folder, ZIP, built-in, template ──> open country ──> checks, numbers, places of the text ──> list, samples, preview
                                             ▲
                                           form                              open country ──> ZIP ──> player's folder

## Technical Context

**Language/Version**: JavaScript (modules, current desktop browsers); Python 3 for one image generator and one test script; C# only in tests

**Primary Dependencies**: none inside the page. For the build: esbuild 0.28.2 (2026-08-08, MIT) on Node.js 24.16.0 ([research R2](research.md))

**Storage**: none. The ZIP is the only way to keep work

**Testing**: test runner of Node.js for the page, xunit.v3 4.0.4 for the mod, both with `tests/shared-country-examples/`; one test round in the game

**Target Platform**: Edge, Chrome and Firefox on Windows, opened from the disk

**Project Type**: single page beside the game mod

**Performance Goals**: a change shows within 1 second with 500 code lines (SC-007)

**Constraints**: no connections (FR-002); country format 1 and numbering 1 unchanged (FR-030)

**Scale/Scope**: five built-in countries at most for now, about 200 kB each; one screen with five tabs

## Constitution Check

Checked before the research and again after the design.

| Principle | Result |
|---|---|
| I. Three layers, countries are data | Pass. Built-in countries are read from `countries/` by the build; a test looks for country names in the page's code. Format unchanged |
| II. Never harm the city | Pass. No code of the mod changes. The mod checks each folder itself, whatever the page said |
| III. Proven, not assumed | Pass. How WE places text is read from 2.2.1227.0, with date ([R3](research.md)), and compared with the game (SC-006). No new game or WE member is used |
| IV. Generated and traceable | Pass. Page, template pictures and checksums come from scripts. Source and licence of the template's font go into a `SOURCES.md` beside the template |
| V. Small steps | Pass. Each step below can be tried by itself. Offline tests cover checks, numbers and ZIP |
| Constraints: few dependencies | Pass. One tool for the build, nothing in the page |

## Design in Short

| Part | What it does | Follows |
|---|---|---|
| Reader and checks | three stages as in the mod; mistakes, hints, unknown ([data](data-model.md)) | `CountryReader.cs`, `CodeListReader.cs`, `ShortPattern.cs` |
| Schema | explanations, ranges and choices of the form | `country-format-v1.schema.json`, put in by the build |
| Rules in `forbidden` | read first, vouched for or not ([R6](research.md)) | - |
| Numbers | version 1, all in 64 bit | numbering contract |
| Fonts | characters, sizes, kerning, proposal for `capitalToJ` | `TrueTypeCharacterReader.cs`, WE |
| Text places | position and squeezing in millimetres, without a browser | WE, `PlateTemplateWriter.cs` |
| ZIP | read and write | - |
| Screen | tabs General, Numbers, Codes, Plates, Files on the left; plates, samples and findings on the right, always visible (mockup of 2026-12-28) | - |
| Texts | English, all in one file (FR-032) | - |

Checks and numbers run in the background, so a slow rule cannot block the screen. Everything except the screen runs without a browser and is tested that way.

**Foreign countries** (FR-003): texts are only ever set as text, never as HTML, and the rule against connections also forbids code from outside. Pictures are shown as pictures.

## Project Structure

```text
specs/003-country-editor-page/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/shared-country-examples-v1.md
└── tasks.md                                       # made by /speckit-tasks

country-editor-page/
├── package.json, package-lock.json
├── build-country-editor-page.mjs                  # writes artifacts/cs2-realistic-licence-plates-country-editor.html
├── country-editor-page.html, country-editor-page.css
├── src/                                           # one module per part above
├── tests/
└── neutral-template/                              # country.json, images, font, SOURCES.md
plate-templates/neutral-template/                  # generator of the template's pictures
tests/shared-country-examples/                     # read by both sides
tests/RealisticLicencePlates.Core.Tests/           # reads the shared examples instead of its own lists
```

**Structure Decision**: The page has a folder of its own, because the mod does not need it to be built. The examples lie under `tests/`, because they belong to both. The built page is not in git, like the mod's build. The template is not in `countries/`, where the mod would offer it.

## Order of Work

| Step | Result | Who checks |
|---|---|---|
| 0 | United Kingdom and Ukraine are merged, this branch is brought up to date | tests |
| 1 | Shared examples; the C# tests read them, no case lost. Checksums from Python agree with C# | tests of the mod |
| 2 | Reader, checks, numbers, fonts and text places in JavaScript, still without a screen (user story 3) | tests of the page |
| 3 | Screen that opens and shows a country (user story 1) | **in the browser** |
| 4 | Changing numbers and codes, ZIP, neutral template (user story 2) | **in the browser** |
| 5 | Changing the look, own pictures and fonts (user story 4) | **in the browser** |
| 6 | One round in the game, test of one-sided changes (SC-008) | **in the game** |

The mod needs no new version for this: the one of that time reads the folders already.

## Risks

| Risk | Handling |
|---|---|
| Page and mod drift apart | shared examples, checksums for all seeds, a test for each kind of error (SC-008) |
| A check of the mod that no example covers | step 1 goes through `CountryReader.cs` line by line; each kind of message gets an example |
| Preview differs from the game by more than 3 mm | the rounding of WE is imitated; measured in step 6. If it fails: correct the calculation, or another limit |
| A later version of WE places text differently | the version is noted in research R3; the page says that the game decides |
| Browser refuses a font the mod takes | said on the page, verdict unchanged |
| Changing a built-in country needs a new run of the checksum script | the failing test names the command |
