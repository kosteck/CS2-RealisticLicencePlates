# Data Model: Page for Making Countries

The files of a country are described in [the country format](../001-plate-slots-country-format-numbering/contracts/country-format-v1.md) and do not change.

## Open country

What the page holds while it is open. Nothing is stored anywhere else (FR-020).

| Part | Meaning |
|---|---|
| description | content of `country.json`, with fields the page shows and the order they had |
| code lists | per file: columns in their order, and lines |
| files | every other file by its path, unchanged bytes; also files the format does not know |
| origin | built-in, template, folder or ZIP; only for the reminders |
| changed | whether there is something that was not downloaded |

Rules: paths are unique and stay inside the folder. A built-in country is always opened as a copy.

## Finding

One line in the list on the page.

| Part | Meaning |
|---|---|
| kind | **mistake**: the mod would leave the country out; **hint**: it takes it all the same; **unknown**: the page cannot tell what the mod does |
| file, reason | as in the log of the mod, the wording may differ |
| place | the field in the form, if there is one |

Verdict from the findings: a mistake gives "left out"; without a mistake but with something unknown "not certain"; otherwise "usable".

| Hints | Unknown |
|---|---|
| plate larger than its place | rule in `forbidden` that is not certain to mean the same (research R6) |
| no file with sources and licences | `country.json` that is not strict JSON (R7) |
| spelling the mod tolerates (R7) | code possibly taken by another country in the player's folder; said once at the download, does not change the verdict |

The code of a built-in country is a mistake, since the page knows those. The one exception is a built-in country that was opened and not changed yet: there the page only says, at the download, that it needs a code of its own.

## Sample

Seed, name of a vehicle, kind of plate, home region; result: whole number, row 1, row 2, and the pattern it came from. The names of the vehicles come from the curated positions when the page is made.

## Plate picture

Design, sample and font give: background, and for each text field the characters with their places in millimetres, the squeeze factor and the colour (research R3). It is calculated without a browser, so tests can check it.

## Neutral template

A country without code and name in the page's own folder: five places, three designs, one font, no code list, no home region.

| Kind | Pattern |
|---|---|
| `standard` | `999 LL` |
| `narrow` | `99 LL` |
| `motorcycle` | `99 LL`, in two rows |

The author gives code and name; until then these two are its only mistakes. Font Source Sans Pro Regular 3.006, `capitalToJ` 0.9452.

## States

`nothing open` → `open, unchanged` → `open, changed` → (download) → `open, unchanged`. Opening another country or closing the page in the state `changed` asks first.
