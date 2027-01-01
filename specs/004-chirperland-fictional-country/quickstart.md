# Trying Chirperland

## Without the game

    dotnet run --project tests/RealisticLicencePlates.Core.Tests
    npm --prefix country-and-vehicle-editor-page test
    python plate-templates/CHIRP-standard/generate-chirp-standard-plate-images.py

## In the game

- [ ] A. The options list "Chirperland (simple)" and "Chirperland (blue band)", without a home region and without a note about faulty folders
- [ ] B. Simple design, a car: number in two groups, emblem in the middle, nothing overlaps
- [ ] C. Same for narrow plates (e.g. MuscleCar01), and a motorcycle in both designs
- [ ] D. Close up, the emblem does not look like an O
- [ ] E. At night the plates look right

## Results in short

Game 1.7.0f1, 2026-12-29 and 30: both designs look right on cars, vans, buses and a motorcycle, near and far, by day and at night; narrow plates were seen with the band only.
