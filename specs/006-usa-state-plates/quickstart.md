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

- [ ] The list names every place where the body comes out through the plate, with the strip it hides. Trial of 2027-01-01: 65 places on 60 vehicles
- [ ] The strips are not wider than the margin in [data-model.md](data-model.md); on the pictures only blank border is hidden
- [ ] Pictures of all vehicles with plates: no light covered, nothing hangs in the air; exceptions are listed here

In the RLP Editor (second release):

- [ ] `US_CA` opens without mistakes; the hint about the larger size is there. ZIP downloaded, changed and opened again

## In the game

On a copy of the save, one round for each release; the build is installed by the maintainer's agreement.

### First release: California

- [ ] A. The options list "USA – California" without a home region and without a note about faulty folders
- [ ] B. A car, a car with narrow plates (MuscleCar01), a truck, a bus, a motorcycle; front and rear have the same number
- [ ] C. Poland, California, Poland in the running city: the plates change without a restart, the Polish numbers are the ones from before
- [ ] D. The name of the state can be read at the closest view (SC-007)
- [ ] E. Some vehicles from the list of problem places, and Golf '21 or Octavia with their long own plates
- [ ] F. At night; the log has no errors

### Second release: Texas, New York, Florida

- [ ] G. Poland, then Florida, in the running city: **the front plates go away**, the rear ones change
- [ ] H. Florida, then Poland: the front plates come back with the numbers they had before
- [ ] I. The options list the four states together
- [ ] J. Texas and New York: the outline stands between the groups and does not look like a character
- [ ] K. Points B, D and F for the three states
- [ ] L. The fifth state made in the editor, in the player's folder: it is in the list, and its plates show
