# Trying the Plates of the United States

What the plates should look like: [data-model.md](data-model.md). The commands marked *new* are made by this feature.

## Without the game

    npm --prefix country-and-vehicle-editor-page test
    dotnet run --project tests/RealisticLicencePlates.Core.Tests
    python tests/shared-country-examples/calculate-number-checksums.py

- [ ] All tests pass; the checksums of `PL`, `DE`, `GB`, `UA`, `CHIRP` and `CHIRP_BAND` are unchanged (`git diff`), and so are their folders, pictures included
- [ ] Each generator run twice gives the same files

Pictures on vehicles:

    python tools/cs2-vehicle-plate-detector/cs2-draw-plate-layouts-on-vehicles-preview.py countries/US_CA preview.png Car01 MuscleCar01 crv23us01VG NA_TruckTractor01 Motorbike01

- [ ] No character squeezed, nothing overlaps, drawings between the groups cannot be taken for a character
- [ ] Second release: the four states can be told apart without their names (SC-005)

Size on all vehicles (*new*):

    node tools/cs2-vehicle-plate-detector/cs2-check-plate-size-of-country-on-vehicles.mjs countries/US_CA

- [x] The list names every place where the body comes out through the plate, with the strip it hides. 2027-01-01: worse than with the usual size in 149 places; the 65 of the trial are among them
- [x] The strips are not wider than the margin in [data-model.md](data-model.md); on the pictures only blank border is hidden. One exception below
- [x] Pictures of all vehicles with plates: no light covered, nothing hangs in the air; exceptions are listed here

Accepted by the maintainer on 2027-01-02, with the look of the plates (pictures of all 617 places on 339 vehicles). Exceptions:

| Vehicle | What is seen |
|---|---|
| Ferrari LaFerrari (157188), rear | the body hides 26 mm at the upper edge, and with it the top of the word "California" |
| NA_Ambulance01, rear | about 11 % of the plate reaches below the body |

No light is covered as far as the pictures show; models of the game have no colours there.

In the RLP Editor (second release):

- [ ] `US_CA` opens without mistakes; the hint about the larger size is there. ZIP downloaded, changed and opened again

## In the game

On a copy of the save, one round for each release; the build is installed by the maintainer's agreement.

### First release: California

- [ ] A. The options list "USA – California" without a home region and without a note about faulty folders
- [ ] B. A car, a car with narrow plates (MuscleCar01), a truck, a bus, a motorcycle; front and rear have the same number
- [ ] C. Poland, California, Poland in the running city: the plates change without a restart, the Polish numbers are the ones from before
- [ ] D. The name of the state can be read at the closest view (SC-007)
- [ ] E. Ferrari LaFerrari and NA_Ambulance01 from behind, Car06 and a Citaro bus from behind (a strip of blank border is hidden), and Golf '21 or Octavia with their long own plates
- [ ] F. At night; the log has no errors

**Round of 2027-01-02** (game 1.7, Write Everywhere 2.2.1227.0, version 1.0.1 with California): reported as tested by the maintainer, without remarks on single points. The log of the last start agrees: California is listed and chosen in the running city, its images and font are loaded, no warning and no error. The log does not show point C to its end (back to the first country) and no image that could not be written.

### Second release: Texas, New York, Florida

- [ ] G. Poland, then Florida, in the running city: **the front plates go away**, the rear ones change
- [ ] H. Florida, then Poland: the front plates come back with the numbers they had before
- [ ] I. The options list the four states together
- [ ] J. Texas and New York: the outline stands between the groups and does not look like a character
- [ ] K. Points B, D and F for the three states
- [ ] L. The fifth state made in the editor, in the player's folder: it is in the list, and its plates show
