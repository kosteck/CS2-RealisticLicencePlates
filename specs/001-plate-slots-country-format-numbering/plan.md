# Implementation Plan: Plate Slots, Country Format and Numbering

**Branch**: `main` (no feature branch) | **Date**: 2026-12-26 | **Spec**: [spec.md](spec.md)

**Status**: Decisions of 2026-12-26 are included, see [below](#decisions-2026-12-26).

## Summary

One mod reads country folders, checks them and writes the layout files for Write Everywhere (WE) itself: 72 vehicle layouts and one template per country and slot. For each vehicle WE asks the mod two things: which template belongs here, and what number to show. The number is calculated from the vehicle's seed, the name of its prefab and the country's data, and is never stored. A change of the country changes only the answers, so nothing has to be reloaded or imported.

    country folders ──> check ──> WE templates, images, fonts ──> WE
    vehicle positions ─────────> WE vehicle layouts ───────────> WE
    seed + prefab name + country + options ──> template name, number ──> WE

## Technical Context

**Language/Version**: C# 9, .NET Framework 4.8 (set by the game's `Mod.props`); Python 3 for the existing generators

**Primary Dependencies**: Cities: Skylines II 1.7.0f1 (`Game.dll` of 2026-12-03); WE 2.2.2.1225; WE's bridge and the two members of research R3 are called through reflection, so Harmony is not needed (2026-12-26); Newtonsoft.Json 13.0.2, supplied by the game. Tests: xunit.v3 4.0.4 and Newtonsoft.Json 13.0.2 from NuGet, reasons and dates in [docs/decisions.md](../../docs/decisions.md)

**Storage**: country folders (read only), one generated folder in the user folder, the mod's settings file. Nothing of its own in the save

**Testing**: tests on .NET 10 without the game; two test rounds in the game

**Target Platform**: Windows, Cities: Skylines II

**Project Type**: game mod

**Performance Goals**: no visible drop in game speed (SC-008) with 20,600 road vehicles, 1,496 of them on the road (a large test city)

**Constraints**: the text functions run on the main thread, so they read from prepared data and cache the result; WE's limits for names and images (research R4)

**Scale/Scope**: 72 vehicles, 5 slots, 2 countries and 1 test country, each with a short code list

## Constitution Check

Checked before the research and again after the design.

| Principle | Result |
|---|---|
| I. Three layers, countries are data | Pass. Positions name only slots. The default country is read from `countries/default-country.txt`, so the code names no country. A test searches the source code for country codes and names |
| II. Never harm the city | **Deviation, accepted on 2026-12-26**: see Complexity Tracking. Otherwise pass: numbers are calculated, a faulty folder is left out, the city loads without the mod |
| III. Proven, not assumed | Pass. Members are named in research R3 and checked at start. No patch changes the game or WE. What is read from code only is tested first, in round 1 |
| IV. Generated and traceable | Pass. Backgrounds, the German font copy and layouts come from generators; code lists are written by hand; sources and licences are in each country's `SOURCES.md` |
| V. Small steps | Pass. Round 1 tests the way through WE before the rest is built |
| Constraints | Pass. The build is redirected to `artifacts/mod`, because the toolchain would otherwise delete and refill the game's `Mods` folder on every build |

## Design in Short

| Part | Task | Details |
|---|---|---|
| Country reader | read, check, report all errors | [country format](contracts/country-format-v1.md) |
| Number maker | seed, prefab name, country, home region to a number | [algorithm](contracts/numbering-algorithm-v1.md) |
| Layout writer | WE files from designs and positions | research R1, R5 |
| WE connection | check members, register folder, images, fonts | research R1, R3, R4 |
| Text functions | template name per slot; number, row 1, row 2 | research R2, R6 |
| Options | country, home region | [data model](data-model.md) |

**Order at run time**

1. `OnLoad`: load the options, read and check the country folders, write the layout folder. `OnLoad` runs before the prefabs load, and WE may not be ready yet.
2. When the world is ready: find WE, check the members, register layout folder and images.
3. After each city load (`OnGameLoadingComplete`, game mode only): set fonts and replacements, because WE forgets them at every load.
4. Vehicle asks: prefab name (kept per prefab, cleared before each city load), then the number (kept per seed and prefab, cleared when an option changes).

**If WE is missing or a member is gone**: the affected part stays off, the log names the member and the WE version, the game runs on.

## Project Structure

### Documentation (this feature)

```text
specs/001-plate-slots-country-format-numbering/
├── spec.md
├── plan.md
├── research.md
├── research-number-patterns-poland-germany.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── country-format-v1.md
│   └── numbering-algorithm-v1.md
└── tasks.md                     # made by /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── RealisticLicencePlates.Core/     # source files only, no game types; compiled into mod and tests
│   ├── Countries/                   # country format: reading and checking
│   ├── Numbering/                   # algorithm version 1
│   └── WriteEverywhereLayouts/      # writes the WE files
└── RealisticLicencePlates/          # the mod: start, options, text functions, WE connection
countries/
├── default-country.txt
├── PL/
└── DE/                              # trial, short code list
tests/
├── RealisticLicencePlates.Core.Tests/
└── countries/                       # test country with another rear plate, broken folders
vehicle-plate-positions/             # existing; "slot" becomes "kind", values unchanged
plate-templates/                     # existing generators, now write into countries/
fonts/                               # existing
tools/                               # existing
artifacts/                           # build output, not in git
```

**Structure Decision**: One mod project. The core is a folder of source files instead of a second DLL, so the mod ships one DLL and the tests need neither the game nor WE.

## Order of Work

| Step | Result | Who checks |
|---|---|---|
| 1 | Core: number maker, country reader, layout writer, with tests | tests |
| 2 | Technical build: Poland, 72 vehicles, two test backgrounds | **game, round 1** |
| 3 | Poland complete: code list, all patterns, options | tests |
| 4 | Germany as trial, test country, user's folder, format documentation | tests |
| 5 | Full build | **game, round 2** |

Steps 3 and 4 build on the result of round 1. If round 1 fails, the fallback in research R2 or R3 is planned first.

## Risks

| Risk | Handling |
|---|---|
| Behaviour of WE is read from code, not seen | round 1; one fallback each for lettering and switching |
| A WE update removes a member used through reflection | check at start, log entry; request to the author of WE for a bridge method |
| Two plates because of the PoC files | they are moved away before round 1 |
| A car's trailer gets a new number after parking | the game deletes and creates it again; not a fault, noted in the checklist |
| Reduced plates have only 17,379 numbers per voivodeship | 2 of 72 vehicles; the test for SC-004 uses the real mix of vehicles |
| Weights of the patterns are guesses | marked as guesses in `SOURCES.md`; can be changed without code |

## Decisions (2026-12-26)

1. **Fonts**: the mod makes WE's font setting for the player (research R3). Condition: the player is told what to do before removing the mod (FR-024, research R8).
2. **German font**: GL-Nummernschild now, with an added small "j". Normal width only.
3. **Codes**: no statistics and no complete list. Codes may be fictional. This drops the generator for the Polish code list.
4. **Reduced plates**: only MuscleCar01 and MuscleCar03. Long plates now on `mustang22us01VG`, MuscleCar02, 04, 05 and Family SUV.
5. A car's trailer may get a new number after parking.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Principle II: the mod causes an entry in WE's own data in the save (font replacement list) | Without it all plates of a mod use WE's default font. It is the setting a player would make by hand in each city | Import by hand breaks FR-016. A patch in WE changes its behaviour for everyone. Characters as images need about 8 times as many text objects |
| Reflection on two members of WE that are not in its bridge (`FontServer.RegisterFont`, `WETemplateManager.SetModFontReplacement`) | The bridge has no way to use a mod's font without the player | Same as above; a bridge method in WE would replace it |
