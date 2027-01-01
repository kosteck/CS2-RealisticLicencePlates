# Data Model: Plates of the United States

**Date**: 2027-01-01 | **Spec**: [spec.md](spec.md) | **Research**: [research.md](research.md)

The format is [country format 1](../001-plate-slots-country-format-numbering/contracts/country-format-v1.md), unchanged. No new contract is needed.

## The four countries

`US_CA` comes with the first release, the others with the second.

| | `US_CA` | `US_FL` | `US_NY` | `US_TX` |
|---|---|---|---|---|
| Name, English | USA – California | USA – Florida | USA – New York | USA – Texas |
| Name, German | USA – Kalifornien | USA – Florida | USA – New York | USA – Texas |
| Name, Polish | USA – Kalifornia | USA – Floryda | USA – Nowy Jork | USA – Teksas |
| `Front`, `NarrowFront` | car | none | car | car |
| `Rear`, `NarrowRear` | car | car | car | car |
| `Motorcycle` | motorcycle | motorcycle | motorcycle | motorcycle |
| Code lists, home region | none | none | none | none |

Both designs of each state use the font `plate` (`fonts/AmericanLicencePlate.ttf`).

## Designs

Millimetres, from the top left corner. Values to start from; the pictures decide.

| Design | Size | Text fields |
|---|---|---|
| Car, California | 305 x 152 | `number` 30 to 275, middle 80, capitals 65 |
| Car, Texas and New York | 305 x 152 | `row1` 13 to 118, `row2` 152 to 292, middle 80, capitals 65; outline of the state between them |
| Car, Florida | 305 x 152 | `row1` 13 to 118, `row2` 187 to 292, middle 80, capitals 65; orange between them |
| Motorcycle, all | 178 x 102 | `number` 5 to 173, middle 60, capitals 44; name of the state above |

### Backgrounds

| State | Background | Characters | Drawn on car plates |
|---|---|---|---|
| California | white | dark blue | name in red script at the top, "dmv.ca.gov" at the bottom |
| Texas | white | black | "TEXAS" and star at the top, outline, "THE LONE STAR STATE" at the bottom |
| New York | white | dark blue | "NEW YORK" between blue and gold stripes, outline, "EXCELSIOR" in gold at the bottom |
| Florida | white | green | "FLORIDA" at the top, orange with blossom over a pale green outline |

On motorcycle plates only the name of the state is drawn, in the same colours.

**Margin**: on car plates, lettering and drawings keep 17 mm from the upper and 15 mm from the lower edge, because the body of some vehicles hides that much. Measured in all places on 2027-01-01, with one exception ([research R3](research.md)).

Pictures have 2 pixels per millimetre and a surface picture each, as in the other countries. Names: `UsCaCar`, `UsCaMotorcycle` and so on.

## Patterns

`standard` and `narrow` are the same. `[…]` is a set of letters, `9` a digit, `_` a gap.

| State | Kind | Weight | Pattern |
|---|---|---|---|
| California | cars | 70 | `6-9` `[no I O Q]` `[A-Z]` `[no I O Q]` `999` |
| | | 20 | the same with `4-5` in front |
| | | 10 | `999` `[ABC]` `[A-Z]` `[no I O Q]` `1`; 000 allowed |
| | motorcycles | 1 | `11-27` `[no I O Q]` `9999` |
| Texas | cars | 1 | `[no vowel, no Q]` x 3 `_` `9999` |
| | motorcycles | 1 | `[no vowel, no Q]` `9999` `[no vowel, no Q]` |
| New York | cars | 1 | `[KLM]` `[no I O Q]` x 2 `_` `1000-9999` |
| | motorcycles | 1 | `10-99` `[R-Z]` `[no I O Q]` `99`; 00 allowed |
| Florida | cars | 90 | `[no O]` x 3 `_` `[no O]` `99` |
| | | 10 | `X` `[A-V, no O]` `[no O]` `_` `999`; 000 allowed |
| | motorcycles | 60 | `M` `[no O]` x 3 `99` |
| | | 30 | `S` `[no O]` x 3 `99` |
| | | 10 | `99` `FI` `[no O]` x 2 |

## Rules

- `forbidden` is the same list in all four: three-letter words as for the United Kingdom, `KKK` and `DIE` (named for California), and `SS` where two letters stand alone. Each pattern must still give numbers (checked when a country is read).
- The code of the country is part of the calculation, so the same vehicle has different numbers in different states.
- Existing countries, their checksums and the default country do not change.
- **Later mix of countries**: each state is complete by itself and names no other state, so a mix can use them unchanged.
