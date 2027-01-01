# Contract: Shared Examples for Checks and Numbers, Version 1

Files in `tests/shared-country-examples/`, read by the C# tests of the mod and by the tests of the page. Neither side has a copy. A new example is tested on both sides without a change to a test (specification, user story 3). UTF-8, LF.

    shared-country-examples/
      country-check-examples.json       folders with and without mistakes, and the verdict
      number-examples.json              single numbers
      number-checksums-all-seeds.json   checksums for whole countries, written by the script below
      calculate-number-checksums.py     third implementation of the numbering contract
      make-example-files.py             makes files/
      files/                            files that examples put into a country, e.g. a font without "j"

## country-check-examples.json

```json
{
  "formatVersion": 1,
  "examples": [
    {
      "name": "7 design not defined",
      "contract": 7,
      "start": "countries/PL",
      "changes": [ { "replace": "\"Front\": \"long\"", "with": "\"Front\": \"huge\"", "in": "country.json" } ],
      "expected": { "usable": false, "files": ["country.json"], "mentions": "huge" }
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `contract` | number of the check in the country format; 0 for an example without a mistake |
| `start` | folder from the root of the repository, copied before the changes |
| `folder` | optional: name of the copy; default is the name of `start` |
| `beside` | optional: `builtIn` checks the copy next to the built-in countries, for check 10 |
| `changes` | in this order; a change that finds nothing to change makes the test fail |
| `expected.files` | exactly the files that have a mistake, in any order |
| `expected.mentions` | optional: this word is in one of the reasons, on both sides |
| `expected.page` | optional, `"unknown"`: the page cannot tell and has to say so; the mod gives `usable` |

| Change | Meaning |
|---|---|
| `{ "replace", "with", "in" }` | replaces every place of a text in a file |
| `{ "delete": path }` | removes a file |
| `{ "write": path, "text": … }` | writes a file |
| `{ "cut": path, "bytes": 200 }` | keeps only the start of a file |
| `{ "copy": name, "to": path }` | puts a file from `files/` into the country |

Without `beside`, the page treats the code as free, although it knows the built-in ones.

## number-examples.json

```json
{ "country": "countries/PL", "changes": [], "home": null, "seed": 0, "vehicle": "Car01", "kind": "standard", "whole": "WD 5LA52", "row1": "WD", "row2": "5LA52" }
```

`changes` as above; `home` is an entry of the home region, `null` means the country's default.

## number-checksums-all-seeds.json

One entry per country, vehicle and kind of plate: SHA-256 of the whole numbers for the seeds 0 to 65,535, each followed by a line feed, in UTF-8. Countries: every folder in `countries/` and `tests/countries/TEST`; vehicles: `Car01` and `Motorbike01`.

A test fails if a built-in country has no entry. After a change to the data of a country:

    python tests/shared-country-examples/calculate-number-checksums.py

If the checksums change without a change to a country, someone has changed the algorithm. That needs a new version (numbering contract).

## What has to be covered

- each of the ten checks of the country format by at least one example, and all 17 cases that `BrokenCountryFolderTests.cs` had until 2026-12-28
- all rows of the table in [research R7](../research.md)
- rules in `forbidden`: allowed signs, a rule that is no regular expression, one the page cannot vouch for
- numbers: both forms of a pattern, every part of the long form, `codeLength`, another home region, a forbidden number that is drawn again, a home share between two steps, a plate with two rows with and without `rowBreak`
