# Data Model: Plate Slots, Country Format and Numbering

The exact file format is in [contracts/country-format-v1.md](contracts/country-format-v1.md). This file describes what the things are and how they relate.

## Plate slot

Fixed list in the program: `Front`, `Rear`, `NarrowFront`, `NarrowRear`, `Motorcycle`. Each belongs to one **vehicle kind**, and the kind decides which number a vehicle gets:

| Slot | Vehicle kind | Room for a plate (largest PoC plate) |
|---|---|---|
| `Front`, `Rear` | `standard` | 520 x 114 mm |
| `NarrowFront`, `NarrowRear` | `narrow` | 305 x 114 mm |
| `Motorcycle` | `motorcycle` | 190 x 150 mm |

A vehicle has exactly one kind, so front and rear plates always show the same number. The real room may be larger on some vehicles; it is taken from the measured sizes in `vehicle-plate-positions.json` when the documentation for FR-003 is written.

## Vehicle position

Prefab name, kind, front and/or rear with position, tilt and measured size. Source: `vehicle-plate-positions.json`, values unchanged. `slot: Long / Short / Motorcycle` becomes `kind: standard / narrow / motorcycle`; the side gives the slot.

Rules: the prefab name is unique; `motorcycle` has only a rear plate; no country is named.

## Country

| Field | Meaning |
|---|---|
| format version | 1 |
| code | short name, unique, also the folder name |
| name | shown in the options, one text or one per language |
| fonts | file and the ratio of capitals to "j" ([research R5](research.md)) |
| designs | see below |
| slots | which design each slot uses; a missing slot has no plate |
| code lists | zero or more |
| home region | optional: which code list, label, default code, share |
| numbers | a list of patterns per vehicle kind |

Origin: built in, or user's folder. A built-in country wins over one from the user's folder with the same code.

## Plate design

Size in mm, background image, optional mask image, and text fields. A text field shows the whole number, row 1 or row 2, with a font, a box, the height of the capitals and a colour. Several slots can use one design.

## Code list and home region

An entry has a name, a weight above 0 (default 1), one or more codes, and optionally further values (e.g. the voivodeship letter that Polish reduced plates show instead of the district). A list means nothing to the program. The home region marks one list; its share (0 to 1) is the part of the vehicles that come from the chosen entry. The others draw from the whole list by weight and can hit the home entry too.

## Number pattern

A list of parts (fixed text, digits, number range, letters, code, gap, row break) and a weight. A pattern may be limited to codes of certain lengths. A country can forbid combinations, also across the gap.

## Plate number (calculated, never stored)

Input: seed of the vehicle, name of the prefab, vehicle kind, the country's data, chosen home region. Output: row 1 and row 2 (empty for one row) and the code. Rules in [contracts/numbering-algorithm-v1.md](contracts/numbering-algorithm-v1.md).

## Options (stored in the mod's settings file, not in the save)

| Option | Default |
|---|---|
| country | the one named in `countries/default-country.txt` (Poland) |
| home region per country | the country's default |

If a stored value no longer exists, the default is used and the log says so. The stored value stays, so the choice comes back with the folder.

## States of a country folder

`found` → `checked` → `usable` (offered in the options) or `left out` (log entry with folder, file, reason). Folders are read when the game starts. A change to a folder needs a restart.
