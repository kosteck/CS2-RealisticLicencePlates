# Quickstart: Checking the Page for Placing Plates on Vehicles

## Without the game

    npm --prefix country-and-vehicle-editor-page test
    dotnet run --project tests/RealisticLicencePlates.Core.Tests
    npm --prefix country-and-vehicle-editor-page run build

The comparison with the former Python code (SC-003) was removed together with that code on 2026-12-30; its result is below.

## Step 2, look (browser)

1. Header, both parts and all tabs look like the mockup, light and dark
2. Opening, changing and downloading a country works as before

## Steps 4 to 6, vehicles (browser)

1. Copy the path, choose the folder: list with names, thumbnails and states
2. Search by name and by ID
3. Golf '21: curated plates in place, front, rear and free view
4. eCitaro G3XL (148541): the front plate touches the bus
5. LiAZ-5256 (171752): opens within 5 seconds, the page stays usable
6. A vehicle without plates: click front and rear, move the sliders, both warnings appear when the plate is moved into a hole or over an edge
7. Tonale '22 (147850): plate turned sideways
8. Give the places to a second variant, one step back, back to the curated position
9. Download, open the file again, change one vehicle, download: the others are the same
10. A repaint of a game vehicle: the page offers its places
11. Close the page with changes: the browser asks
12. Dark mode, and a narrow window
13. Firefox, if wanted: single package

## Step 7, in the game

Before, with the game closed: copy the build into `Mods/RealisticLicencePlates`. Keep the original save; save only under a new name.

### A. File from the page

On the page: at least five vehicles, among them a bus and a trailer. Move the plates of two clearly (e.g. 20 cm up), set one to "no plates", take one over with "same places as" (e.g. `StarQ RVS Car08AsDeliveryTruck` from `Car08`). Take a screenshot of each on the page. Download, copy into `ModsData/RealisticLicencePlates/vehicles`.

- [ ] A1. After the start: no note about faulty files in the options
- [ ] A2. The five vehicles: plates sit where the page shows them (SC-005)
- [ ] A3. The vehicle set to "no plates" has none
- [ ] A4. The vehicle with "same places as" has the places of the other one
- [ ] A5. In the running city: change one vehicle on the page (open the file, download, replace the old one), "Reload vehicle files": the plate has moved, one plate per place
- [ ] A6. Remove the file, reload: as before

## Results in short

2026-12-30, game 1.7.0f1, WE 2.2.1227.0:

| What | Result |
|---|---|
| Old Python code against the new one (SC-003) | 328 vehicles, 495 places: depth and tilt the same in all; points of the models the same up to 2e-15 m |
| List of 357 vehicles from 153 mods (SC-002: 10 s) | 7.8 to 11.0 s in Edge and Chrome, one run each without other load, so sometimes just over the limit |
| Usual vehicle, first look (SC-004: 1 s) | up to 0.6 s |
| LiAZ-5256, 136,891 triangles (SC-004: 5 s) | 0.7 s |
| From a slider's change to the new picture | 24 to 45 ms, LiAZ 59 to 88 ms |
| Connections (SC-006) | none |
| Curated file and shared examples opened and written again (SC-007) | 0 differences for the mod |
| Files of the page in the game (SC-005) | plates sit where the page shows them |
| Firefox | works with single packages; it cannot open the whole folder |

Open: "same places as" from a file of the player in the game (A4), the time of a new user (SC-001).
