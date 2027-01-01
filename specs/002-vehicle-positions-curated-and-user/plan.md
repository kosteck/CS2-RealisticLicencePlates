# Implementation Plan: Vehicle Positions, Curated and from the Player

**Date**: 2026-12-28 | **Spec**: [spec.md](spec.md)

**Status**: Accepted on 2026-12-28. Written the same day.

## Summary

The mod reads one curated file and any number of files from the player's folder, checks each entry, lets the player's entry win and then follows "same as" links. The result is the same list of vehicle positions as today, so layouts and numbers work unchanged. A button in the options does all this again and asks Write Everywhere (WE) to reload.

    curated file, player's files ──> check ──> one entry per prefab ──> "same as" ──> layouts ──> WE
                                                                              button: once more ──> WE reloads

## Technical Context

**Language/Version**: C# 9, .NET Framework 4.8; Python 3 for two scripts

**Primary Dependencies**: none new. Cities: Skylines II 1.7.0f1, WE 2.2.1227.0 through reflection, Newtonsoft.Json 13.0.2 from the game, xunit.v3 4.0.4 for tests

**Storage**: curated file in the mod's folder; `ModsData/RealisticLicencePlates/vehicles` (read only, except the JSON Schema the mod puts there). Nothing in the save

**Testing**: offline tests; one test round in the game

**Target Platform**: Windows, Cities: Skylines II

**Project Type**: game mod

**Performance Goals**: no visible drop in game speed (SC-008); a reload within 2 minutes (SC-002)

**Constraints**: a reload in WE covers the layouts of all mods (research R1)

**Scale/Scope**: 72 vehicles and 56 props curated; player's files with up to a few hundred entries

## Constitution Check

Checked before the research and again after the design.

| Principle | Result |
|---|---|
| I. Three layers, countries are data | Pass. Positions name no country |
| II. Never harm the city | Pass. Nothing is written into the save, numbers stay calculated, a faulty entry is left out. The entry for WE's fonts accepted in 001 does not change |
| III. Proven, not assumed | Pass. One new WE member, `TemplatesManagementBridge.ForceReloadLayouts` (2.2.1227.0, read 2026-12-28), checked at start; without it only the button is hidden. The constitution allows reloading through the bridge. What is read from code only is tested first |
| IV. Generated and traceable | Pass. The 72 values stay 1:1. The source of the 56 prop names goes into `SOURCES.md` |
| V. Small steps | Pass. User story 2 can be dropped without touching the others |

## Design in Short

| Part | Change |
|---|---|
| Position reader (core) | new: reads files of both sources, checks, merges, follows `sameAs`; [format](contracts/vehicle-positions-format-v1.md), [data](data-model.md) |
| `vehicle-plate-positions.json` | gets `formatVersion` and `vehicles`; 72 entries unchanged, 56 entries `sameAs` added (replaced by a rule on 2026-12-28, see research R3) |
| Layout writer, number maker | unchanged |
| Mod start | makes the player's folder and puts the JSON Schema there, as for countries |
| WE members | `ForceReloadLayouts` added |
| Options | button "Reload vehicle files"; the note about mistakes also covers vehicle files; note about K45WE_VehiclePlates |
| Guide | `docs/vehicle-positions-guide.md` with an example and how to find the name of a prefab |
| Scripts | the two scripts of research R4 read and write the new form |

**Button, step by step**: read and check all files; write the layouts, deleting those no longer needed; replace the kinds of number; call WE. If reading fails altogether, the old state stays and the log says why. If WE is not there yet, only the files are written and WE reads them later.

## Project Structure

```text
specs/002-vehicle-positions-curated-and-user/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/vehicle-positions-format-v1.md
└── tasks.md                                   # made by /speckit-tasks

src/RealisticLicencePlates.Core/WriteEverywhereLayouts/
├── VehiclePositions.cs                        # existing, becomes the result only
└── VehiclePositionReader.cs                   # new
src/RealisticLicencePlates/                    # Mod, options, WE members: extended
vehicle-plate-positions/
├── vehicle-plate-positions.json               # new form
└── vehicle-positions-format-v1.schema.json    # new
docs/vehicle-positions-guide.md                # new
tests/RealisticLicencePlates.Core.Tests/       # VehiclePositionReaderTests.cs new
```

**Structure Decision**: No new project. The reader is part of the core, so all rules are tested without the game.

## Order of Work

| Step | Result | Who checks |
|---|---|---|
| 1 | Format, reader, 72 entries carried over | tests, comparison of the layouts before and after |
| 2 | Player's folder, notes in the options, guide (user story 1) | tests |
| 3 | `sameAs` entries for 56 props (user story 3) | tests |
| 4 | Button (user story 2) and note about the other mod (user story 4) | build |
| 5 | Full build | **game, one round**, part A first |

One round instead of two, because a start of the game takes long and the parts do not depend on each other.

## Risks

| Risk | Handling |
|---|---|
| Reloading leaves old plates or text objects behind | part A of the round; if so, user story 2 goes to the backlog and the button is taken out |
| Lettering of all mods disappears for up to a minute during a reload | the description of the button says so; players who set up nothing never need it |
| Props differ from the vehicle in shape or origin | those get an entry of their own or lose theirs |
| Many props with plates cost speed | measured in part C; a limit if needed |
| The notes in the options may not change while the options are open | looked at in part A; otherwise the text says "open the options again" |
