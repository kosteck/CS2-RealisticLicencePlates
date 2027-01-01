# Implementation Plan: Plates of the United States

**Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

**Status**: Accepted on 2027-01-01, with option A for the [places on the vehicles](#decision-on-the-places); split into two releases the same day, California first

## Summary

Four new data folders, `countries/US_CA`, `US_FL`, `US_NY` and `US_TX`, made by one generator for the font and one for the backgrounds. The program and the country format stay as they are. A new command of the project checks the American size on all vehicles, because a plate 152 mm high goes into the body in some places made for 114 mm.

The first release brings `US_CA` alone, with everything the states share: font, generator, size check. The second one adds the other three folders.

## Technical Context

**Language/Version**: data (country format 1); Python 3.13 for the generators; JavaScript (Node.js 24) for the size check; C# only in tests

**Primary Dependencies**: none new. The generators use fontTools and Pillow like the others. A free script font is used to draw one word ([research R5](research.md))

**Storage**: none. Numbers are calculated as for every country

**Testing**: xunit.v3 and the test runner of Node.js with the shared examples; pictures on vehicle models; one test round in the game

**Target Platform**: Cities: Skylines II 1.7.0f1 with Write Everywhere 2.2.x, as today

**Project Type**: data for the game mod, and commands for the project

**Performance Goals**: no change while the city runs; about 0.15 s more once at the start with California, 0.5 s with all four (5 and 18 more templates, estimate)

**Constraints**: no change of program and format (FR-002); numbers of existing countries unchanged (FR-003)

**Scale/Scope**: 4 countries (1 in the first release), 2 backgrounds with surface pictures each, 1 font; 609 places checked

## Constitution Check

Checked before the research and again after the design.

| Principle | Result |
|---|---|
| I. Three layers, countries are data | Pass. Folders only. No country in the code, no vehicle in a country |
| II. Never harm the city | Pass. Nothing new in the game or in a save |
| III. Proven, not assumed | Pass. No new game or WE member. Two things are not seen in the game yet and come first in the round of their release: plates of this size (first), and a built-in country without a front plate (second) ([R6](research.md)) |
| IV. Generated and traceable | Pass, with a condition. Pictures and font come from generators, sources go into `SOURCES.md`. No state has given a licence; the drawings are our own and leave out what is protected ([R2](research.md)). The maintainer accepts the finding for each state before its files are pushed to the public repository (FR-015) |
| V. Small steps | Pass. California first, each step can be looked at by itself |
| Constraints: few dependencies | Pass. None new |

## Design in Short

- **Look, numbers and fields** of each state: [data-model.md](data-model.md).
- **Generators**: `plate-templates/US-standard/` draws all states from one table of colours, texts and outlines; the first release fills in California only. `fonts/american-licence-plate-font/` makes the font.
- **Numbers**: patterns without code lists. Fixed letters and sets of letters are parts of the pattern, which format 1 knows already.
- **New York** is drawn without waterfall, mountains, skyline and lighthouse. The specification allowed to hint at them; the finding on rights speaks against it.
- **Margin**: lettering and drawings of car plates stay 17 mm from the upper and 15 mm from the lower edge, because the body of some vehicles hides that much ([R3](research.md)). The generator refuses a drawing that does not.
- **Size check**: `checkPlace` of the editor takes the size of the plate as an optional value; without it everything stays as today. Its 9 rows are too coarse for the margin, so a new function measures the hidden strip at the upper and lower edge closely. A new command reads the sizes from a country's folder, goes through all places and lists those with a problem. It can be used for any country. Lights are not in the models' data; they are looked for on pictures of all vehicles.
- **Pictures on vehicles**: the preview command has fixed sample numbers of Polish form. It gets real numbers of the country, so that squeezed characters would show.

## Project Structure

```text
specs/006-usa-state-plates/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── checklists/requirements.md
└── tasks.md                                        # made by /speckit-tasks

countries/US_CA/, US_FL/, US_NY/, US_TX/            # country.json, SOURCES.md, fonts/, images/
fonts/american-licence-plate-font/                  # generator, font, licence, README
plate-templates/US-standard/                        # generator of the backgrounds; script font with its licence
tools/cs2-vehicle-plate-detector/
├── cs2-check-plate-size-of-country-on-vehicles.mjs # new
└── cs2-draw-plate-layouts-on-vehicles-preview.py   # numbers of the country instead of fixed ones
country-and-vehicle-editor-page/src/vehicle-models/plate-measuring.js   # optional size in checkPlace, hidden strip
tests/RealisticLicencePlates.Core.Tests/AmericanNumberTests.cs          # new; lists of countries in three other tests
tests/…/BuiltInCountriesTests.cs, country-and-vehicle-editor-page/tests/ # tests that expect a gap in every number, or a front plate in every country
tests/shared-country-examples/                      # checksums and examples made anew
docs/                                               # guide, lists, decisions; README and description
```

**Structure Decision**: one generator for all states, because they differ only in colours, texts and outlines. Each country folder gets its own copy of the font, as with Chirperland: a folder has to be complete by itself.

No `contracts/`: the country format and the numbering do not change.

## Order of Work

**First release: California**

| Step | Result | Who checks |
|---|---|---|
| 1 | Font and California complete: folder, numbers, tests, sources. Size check as a command; it confirms the margin | tests, **pictures: maintainer** |
| 2 | List of problem places; pictures of all vehicles with plates | tests, **list and pictures: maintainer** |
| 3 | Finding on rights for California accepted; only then may its files be pushed | **maintainer** |
| 4 | Guide, lists, README, description | tests, **texts: maintainer** |
| 5 | One round in the game ([quickstart.md](quickstart.md)), then release | **in the game, maintainer** |

**Second release: Texas, New York, Florida**

| Step | Result | Who checks |
|---|---|---|
| 6 | The three folders with outlines, tests and sources; finding on rights for each | tests, **pictures and findings: maintainer** |
| 7 | California opened and changed in the editor to an own state | tests, **in the browser** |
| 8 | Documents, one round in the game, release | **in the game, maintainer** |

Work on the files starts after version 1.0.1 is committed, so that both do not mix. The round in the game of the first release also covers the open points of 1.0.1 (decided on 2027-01-01); the game is started once for both. The second release needs no change of the first one.

## Decision on the Places

The trial found **65 places on 60 vehicles**, of 609 places, where the body comes out through the American plate and hides a strip of it. 19 of the vehicles belong to the game ([R3](research.md)). The specification says that places change only after separate approval.

At most 17 mm at the upper and 15 mm at the lower edge are hidden, never a character of the number.

| Option | Effect |
|---|---|
| **A. Move nothing, keep a margin in the drawing** (chosen on 2027-01-01) | Lettering and drawings stay 17 mm from the upper and 15 mm from the lower edge, so only blank border is hidden. Nothing changes for the other countries |
| B. Move 41 places outwards by 1 to 10 mm | the whole American plate shows there; the plates of all countries lie a little further from the body |
| C. Move 49 places up or down by 1 to 12 mm | also moves the long plates of all countries; in 24 places more of the model's own plate would show. Proposed at first, withdrawn after the pictures |

No place of a vehicle changes in this feature.

## Risks

| Risk | Handling |
|---|---|
| A state objects to its plate | its folder is taken out with the next version; nothing else depends on it |
| Front plates stay after a change to Florida | second release only; first point of its round in the game. If so, it is a fault of the program that any country without a front plate has: a fix of its own, outside this specification |
| Forms in Florida or New York differ from Wikipedia | only data; changing it gives other numbers, nothing is stored |
| The look of the script for "California" is not close enough | pictures in step 1; another free script font |
| Lights hidden by the higher plate | the check does not see them; pictures of all vehicles in step 2 |
| Players miss other states | three more in the second release; guide and editor for the rest. The description promises no date |
