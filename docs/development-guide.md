# Development Guide

How to build and test the mod, and the commands that make its data. How to contribute: [CONTRIBUTING.md](../CONTRIBUTING.md). Run everything from the root of the repository.

## What you need

| For | Needed |
|---|---|
| Tests | .NET 10 SDK, Node.js 24 |
| RLP Editor (`country-and-vehicle-editor-page/`) | Node.js 24 |
| The mod | also the modding toolchain of the game, set up from the options of the game |
| Generators of images and fonts, pictures of vehicles | Python 3.13 |

Once in each copy of the repository:

    npm --prefix country-and-vehicle-editor-page ci

## Tests

They need neither the game nor its toolchain. Those of the editor come first, because they write files the tests of the mod read:

    npm --prefix country-and-vehicle-editor-page test
    dotnet run --project tests/RealisticLicencePlates.Core.Tests

## Build

    dotnet build src/RealisticLicencePlates                               (the mod with the editor, into artifacts/mod)
    dotnet build src/RealisticLicencePlates -p:CompileCheckOnly=true      (compiles only)
    dotnet build src/RealisticLicencePlates -p:IncludeTestCountries=true  (with the test country)
    npm --prefix country-and-vehicle-editor-page run build                (only the editor: artifacts/cs2-realistic-licence-plates-editor.html)

None of them installs anything. To try the mod, close the game and copy `artifacts/mod/RealisticLicencePlates` into its `Mods` folder. Have only one copy of the mod: turn off the one from Paradox Mods.

## Images and fonts of the countries

Change the generator, never the output:

    python plate-templates/PL-standard/generate-pl-standard-plate-images.py
    python plate-templates/DE-standard/generate-de-standard-plate-images.py
    python plate-templates/GB-standard/generate-gb-standard-plate-images.py
    python plate-templates/UA-standard/generate-ua-standard-plate-images.py
    python plate-templates/CHIRP-standard/generate-chirp-standard-plate-images.py      (CHIRP and CHIRP_BAND)
    python plate-templates/US-standard/generate-us-standard-plate-images.py            (all states of the USA)
    python plate-templates/neutral-template/generate-neutral-template-plate-images.py  (start for a new country in the editor)
    python fonts/polish-licence-plate-font/generate-polish-licence-plate-font.py countries/PL/fonts
    python fonts/british-licence-plate-font/generate-british-licence-plate-font.py countries/GB/fonts
    python fonts/chirperland-licence-plate-font/generate-chirperland-licence-plate-font.py countries/CHIRP/fonts      (same for CHIRP_BAND)
    python fonts/american-licence-plate-font/generate-american-licence-plate-font.py countries/US_CA/fonts

After a change to the data of a country, make the checksums of the shared examples anew:

    python tests/shared-country-examples/calculate-number-checksums.py

## Vehicles and lists

Public lists of vehicles and countries, and the numbers in README and description (after changes to positions or countries; a test checks them):

    node tools/cs2-rlp-write-lists-of-supported-vehicles-and-countries.mjs --update-mod-names

Which vehicle of the game a model belongs to, for the RLP Editor (`vanilla-vehicle-model-ids.json`; after an update of the game or new positions for its vehicles):

    node tools/cs2-vehicle-plate-detector/cs2-write-vanilla-vehicle-model-ids.mjs

List of vehicles with and without plates, by playset (into `artifacts/`):

    python tools/cs2-vehicle-plate-detector/cs2-make-page-of-vehicles-with-and-without-plates.py

How the plates of a country, in their own size, fit all vehicles with positions; for plates higher than 114 mm (also into `artifacts/`):

    node tools/cs2-vehicle-plate-detector/cs2-check-plate-size-of-country-on-vehicles.mjs countries/US_CA

Plates on vehicles of mods, with Claude Code: skill `/cs2-rlp-add-vehicle-plate-positions <Paradox Mods IDs>` (positions are written only after approval).

Positions of vanilla vehicles and preview on the models:

    node tools/cs2-vehicle-plate-detector/cs2-measure-vanilla-plate-positions.mjs --check      (without --check it writes them)
    python tools/cs2-vehicle-plate-detector/cs2-draw-plate-layouts-on-vehicles-preview.py countries/PL preview.png Car01 Motorbike01

More about the scripts that read and measure vehicles: [tools/cs2-vehicle-plate-detector](../tools/cs2-vehicle-plate-detector/README.md).

## Files for a test in the game

    python tests/countries/generate-test-country-plate-images.py
    python tests/countries/make-country-folders-for-game-test.py                (own and broken country)
    python tests/make-vehicle-files-for-game-test.py                            (vehicle files)
