# Contract: Country Format, Version 1

A country is one folder, named like its code. Built-in countries are in the mod's `countries` folder, own ones in `ModsData/RealisticLicencePlates/countries`. Both are read when the game starts.

    PL/
      country.json          description (required)
      codes/districts.csv   code lists (optional)
      images/*.png          backgrounds
      fonts/*.ttf           fonts
      SOURCES.md            sources and licences (required for built-in countries)

The JSON Schema `country-format-v1.schema.json` lies next to the country folders in both places. `country.json` may name it in `$schema`; the mod ignores that field.

Files are UTF-8. Sizes are in millimetres. Paths are relative, use `/` and must stay inside the folder.

## country.json

The numbers below show the structure. The real files are made during implementation.

```json
{
  "formatVersion": 1,
  "code": "PL",
  "name": { "en": "Poland", "pl": "Polska" },
  "fonts": {
    "car": { "file": "fonts/PolishLicencePlate.ttf", "capitalToJ": 1.0 }
  },
  "designs": {
    "long": {
      "width": 520, "height": 114,
      "background": "images/PlateLong.png",
      "mask": "images/PlateLong_MaskMap.png",
      "texts": [
        { "show": "number", "font": "car", "left": 68, "right": 489,
          "middle": 57, "capitalHeight": 80, "colour": "#121212" }
      ]
    }
  },
  "slots": {
    "Front": "long", "Rear": "long",
    "NarrowFront": "short", "NarrowRear": "short",
    "Motorcycle": "motorcycle"
  },
  "codeLists": {
    "districts": { "file": "codes/districts.csv" }
  },
  "homeRegion": {
    "list": "districts", "label": { "en": "Home district", "pl": "Powiat" },
    "default": "Warszawa", "share": 0.8
  },
  "numbers": {
    "standard": [
      { "weight": 35, "codeLength": [2], "pattern": "{districts} 99999" },
      { "weight": 30, "codeLength": [2], "pattern": "{districts} 9999L" }
    ],
    "narrow": [
      { "weight": 10,
        "parts": [ { "code": "districts", "value": "voivodeship" }, { "gap": true }, { "digits": 3 } ] }
    ],
    "motorcycle": []
  },
  "letters": "ACEFGHJKLMNPRSTUVWXY",
  "forbidden": []
}
```

### Fields

| Field | Rules |
|---|---|
| `formatVersion` | 1. A higher number: folder left out, "needs a newer version of the mod" |
| `code` | 2 to 10 of `A-Z`, `0-9`, `_`; same as the folder name |
| `name`, `label` | one text, or texts per language; `en` is required then |
| `fonts` | TTF. `capitalToJ`: height of the capitals divided by the height of the small "j" above the baseline |
| `designs.*.texts[].show` | `number` (whole number, a gap is a space), `row1` or `row2` (before and after the `rowBreak`, or the first gap if there is none) |
| `designs.*.texts[]` | box and middle are measured from the top left corner of the plate |
| `slots` | missing slot: no plate there |
| `homeRegion.share` | 0 to 1 |
| `letters` | set for `letters` parts without a set of their own |
| `forbidden` | regular expressions tested on the whole number, e.g. `^\S+ (HJ\|KZ\|NS\|SA\|SS) ` and `^S [AS] ` for Germany |

### Short form of a pattern

`"pattern": "{districts} 99LL"` stands for a list of parts. A pattern has either `pattern` or `parts`.

| Sign | Meaning |
|---|---|
| `9` | digit; digits side by side are one group, with leading zeros and never only zeros |
| `L` | letter from `letters` |
| space | gap |
| `{list}` | code from a list |
| `{list.column}` | another column of the same line, e.g. `{districts.voivodeship}` |

Anything else, such as fixed text or numbers without leading zeros, needs the parts below.

### Parts of a pattern

| Part | Meaning |
|---|---|
| `{ "text": "X" }` | fixed text |
| `{ "digits": 3 }` | 001 to 999: with leading zeros, never all zeros. `"allowZero": true` allows 000 |
| `{ "from": 1, "to": 999 }` | number without leading zeros |
| `{ "letters": 2, "set": "..." }` | letters, `set` is optional |
| `{ "code": "list", "value": "column" }` | code from a list; `value` is optional and names another column |
| `{ "gap": true }` | gap, shown as a space |
| `{ "rowBreak": true }` | gap at which a two-row plate changes the row |

`codeLength` limits a pattern to codes with these lengths. For every code at least one pattern must fit. All patterns of one kind of plate use the same code list.

## Code list (CSV)

Comma separated, with a header. `name` and `codes` are required. `weight` is optional and 1 by default. Codes may be made up. `codes` holds one or more codes separated by spaces; each gets an equal share of the entry's weight. More columns can hold other values, e.g. the voivodeship letter of reduced plates.

    name,weight,codes,voivodeship
    Warszawa,30,WA WB WD WE WF WH WI WJ WK WN WT WU WW WX WY,W
    Kraków,10,KR KK,K

The home region is an **entry**, not a code, because one district can have several codes. The program knows neither districts nor voivodeships, only lists and columns.

(The codes in this example illustrate the structure and are not checked against the regulation.)

## Checks when the game starts

A folder with an error is left out as a whole. The log entry has the form `Country folder <path> left out: <file>: <reason>`. All errors of a folder are listed, not only the first one; checks that need correct data (numbers, characters of fonts) run once the rest is right. The options of the mod name the folders left out.

1. `country.json` is missing, is no valid JSON, or lacks a required field
2. unknown field name (catches typing errors), wrong type, value out of range
3. newer format version
4. a file is missing, or a path leaves the folder
5. an image is no PNG, larger than 2046 x 2046 px, or its name is longer than 29 bytes
6. a font is no TTF, lacks "j", or lacks a character the patterns can produce
7. a slot, design, font, list or column is named but not defined
8. a code list has an empty or double name, a weight not above 0, or no code
9. no pattern fits a code, or `forbidden` leaves a pattern without a number
10. two folders have the same code: built-in wins, and the other one is named in the log

## Changes to the format

New optional fields may be added in version 1. Renaming, removing or changing the meaning of a field needs version 2 and the maintainer's approval. Known wishes that version 1 does not cover: three rows and trailers with patterns of their own (Ukraine), bands that show a region beside the number (France).
