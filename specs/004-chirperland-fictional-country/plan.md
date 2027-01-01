# Implementation Plan: Chirperland, a Fictional Country

**Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

## Summary

Two new data folders, `countries/CHIRP` and `countries/CHIRP_BAND`, made by two generators: one for the font, one for the backgrounds. The emblem is part of the background; the two groups of characters are the text fields `row1` and `row2`, side by side. The program stays as it is.

## Constitution Check

| Principle | Result |
|---|---|
| I. Countries are data | Pass. Format version 1, no code |
| II. Never harm the city | Pass. Nothing new in the game |
| III. Proven, not assumed | Pass. No new game or WE member. `row1` and `row2` on one line follow from the format, which gives each field its own place; not seen in the game yet |
| IV. Generated and traceable | **Deviation, approved on 2026-12-29.** The emblem is a mark of Paradox Interactive, and no licence that allows publication is confirmed. It is published without an express permission. If Paradox objects, the emblem is changed in one generator (FR-009) |
| V. Small steps | Pass. Offline tests, then one round in the game |

## Design

| Plate | Size, mm | Emblem, height | Characters, height |
|---|---|---|---|
| Long | 520 x 114 | 62, in the middle | 80 |
| Narrow | 305 x 114 | 46, in the middle | 76 |
| Motorcycle | 190 x 150 | 46, at the left | 52 |

- **Colours**: background `#F0F0EC`, frame and characters `#14202B`, emblem `#1596BD`.
- **Font**: characters 44 x 80 mm, stroke 11, 10 mm apart, corners cut by 14 x 10 mm. A-Z without Q, digits, space. All characters are equally wide.
- **Emblem**: traced as four polygons from the logo (link in `countries/CHIRP/SOURCES.md`); the picture itself is not in the repository.
- **Letters**: 20, `ACDEFHJKLMNPRTUVWXYZ`. That gives about 3.9 million numbers on long plates and motorcycles (the format never makes `00`) and 32,400 on narrow ones.
- **Second design**: `CHIRP_BAND`, at first a trial, has a slanted band (`#12395B`) with the emblem in the colour of the plate, 58, 40 and 42 mm high. Its numbers differ from those of `CHIRP`: the code of the country is part of the calculation (numbering contract).

## Files

```text
fonts/chirperland-licence-plate-font/     generator, font, licence, README
plate-templates/CHIRP-standard/           generator of the backgrounds of both
countries/CHIRP/, countries/CHIRP_BAND/   country.json, SOURCES.md, fonts/, images/
tests/RealisticLicencePlates.Core.Tests/ChirperlandNumberTests.cs
```
