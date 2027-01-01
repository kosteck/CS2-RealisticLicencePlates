# Quickstart: How to Check the Feature

Nothing here installs anything on its own. Copy the mod into the game's folders yourself, with the game closed.

## Without the game

1. Tests of the core (country check, patterns, numbers, WE files):

       dotnet run --project tests/RealisticLicencePlates.Core.Tests

   Expected: all pass. They cover all 65,536 seeds for each kind of plate (SC-003), equal numbers (SC-004), leading digits (SC-005) and at least five broken country folders (SC-007).
2. Positions unchanged (SC-002): the test compares the 72 vehicle layouts written by the mod with those of the first prototype (`poc-we-layouts-2026-12-25.json` in the tests). Expected: 0 differences in position and tilt, except MuscleCar02 and MuscleCar04 (long plates since 2026-12-26).
3. Plate look unchanged: the written templates of Poland are compared with the PoC templates (size, text position, scale). Expected: 0 differences except names and formulas.
4. Trial country without new code (SC-006): the commit that adds `countries/DE` changes no file under `src/`.

5. The mod compiles, without the game's post processor: `dotnet build src/RealisticLicencePlates -p:CompileCheckOnly=true`.

## First build

    dotnet build src/RealisticLicencePlates -p:IncludeTestCountries=true

Where the build writes, checked on 2026-12-26:

| What | Where | In the repo? |
|---|---|---|
| Compiled mod, temporary files | `src/RealisticLicencePlates/bin`, `obj` | yes, not in git |
| Finished mod folder, deleted and filled again | `artifacts/mod/RealisticLicencePlates` | yes, not in git |
| Work files of the Burst compiler | `%USERPROFILE%/AppData/LocalLow/Colossal Order/Cities Skylines II/.cache/Modding/Burst` | **no** |
| Unity's code processor (`Unity.ILPP.Runner.exe`) | started and ended by the post processor | **no**, a program, not a file |

Nothing is written to the game's `Mods` folder unless `-p:DeployToGame=true` is given.

## Before a test in the game

- Turn off K45WE_VehiclePlates, or vehicles carry two plates.
- Only one copy of this mod and of Write Everywhere may be there: either in the game's `Mods` folder or from Paradox Mods. The mod's log names the version of WE it found. A city saved with WE 2.2.x does not work in 2.1.1.0 any more.
- Load a save, and save only under a new name.

## Round 1: does the way through WE work?

A small build: Poland and the test country, all 72 vehicles. Every plate shows a trial number made from the vehicle's seed: two random letters and five digits (motorcycles two letters / four digits), by no country's rules; on the two short plates it is squeezed. That is intended here. The round answers the questions that cannot be settled from code.

| Check | Expected |
|---|---|
| City without imported plates | Plates appear with our images |
| Lettering | Plate font, not WE's default font |
| Log of the mod (`Logs/RealisticLicencePlates.log`) | WE version, "all needed members found", images finished, "Plate fonts set" |
| Load another save without closing the game | Still the plate font |
| Options, country "Test country" | Within seconds, no restart: white plates in front, yellow at the back |
| Family SUV, MuscleCar02, 04, 05, `mustang22us01VG` | Long plates sit well, nothing sticks out |
| Busy road | Game speed as without the mod |
| Save under a new name, load it | Same picture, no errors in the WE log |
| Turn the mod off, load that save, save under another new name, load it | City loads and runs, no plates, no error windows (basis of the removal text, FR-024) |

If the lettering fails: fallback "characters as images". If switching fails: fallback `ForceReloadLayouts`. Both are described in [research.md](research.md).

## Round 2: the full feature

Preparation, with the game closed:

1. Copy `artifacts/mod/RealisticLicencePlates` over the folder of the same name in the game's `Mods` folder.
2. `python tests/countries/make-country-folders-for-game-test.py`, then copy `OWN` and `BROKEN` from `artifacts/country-folders-for-game-test` to `ModsData/RealisticLicencePlates/countries`; make the folder if it is not there yet.
3. K45WE_VehiclePlates stays off. Save only under a new name.

### A. Poland

- [ ] Plates show without any step by the player, best in a city that never had plates (SC-001)
- [ ] Numbers follow the patterns: cars `99999`, `9999L`, `999LL`, `9LL99`, `L999`, `99LL`; narrow plates (`MuscleCar01`, `MuscleCar03`) always with a digit; motorcycles with three-letter codes only `99LL`, `99L9`, `L999`
- [ ] Front and rear show the same number; a trailer has its own
- [ ] A parked car keeps its number when it drives off (its trailer may get a new one)

### B. Options

- [ ] Another home district: most plates change within seconds, the others stay
- [ ] Germany: background, font and numbers change; the list shows German districts; 8 characters fit (`HH MW 4821`)
- [ ] Germany, two rows: `MuscleCar01`, `MuscleCar03`, `Motorbike01`
- [ ] Test country: white in front, yellow at the back; the home district is hidden
- [ ] Back to Poland: same numbers and same home district as before
- [ ] "Open the log folder" is shown under the note about `BROKEN` and opens the folder

### C. Own countries

- [ ] `Own country (test)` can be chosen and shows blue plates
- [ ] `BROKEN` is not in the list; the options name it; `Logs/RealisticLicencePlates.log` gives two mistakes, colour and missing font

### D. Save and restart

- [ ] Save under a new name and load it in the same session: same numbers, still the plate font
- [ ] Restart the game: country and home district are still set, same numbers in the saved city
- [ ] On WE 2.2.1227.0: save a city that shows the plates and load that save

### E. Removal and speed

- [ ] Turn the mod off, load a copy of the save, save it under another name, load that: the city runs, no plates, no error window
- [ ] Game speed with and without the mod in the same large city (SC-008)

### F. Vehicles, whenever one drives by

- [ ] `MuscleCar01` to `05`, `Taxi02`, `Family SUV`: plate in place, front and rear
- [ ] `mustang22us01VG`, `mustang22us03VG`: long plates; the ends of the front plate stand about 4 cm off the bumper
- [ ] `MotorbikeDelivery01`, `Scooter01`: two rows, nothing cut off
- [ ] `Van01` rear: on the left door, clear of the gap
- [ ] Vans, post vans, police, ambulances, fire trucks, prison van, hearse
- [ ] Garbage trucks, snowploughs, park and road maintenance, administration vehicle
- [ ] Buses, coal and oil truck, truck tractors, all trailers
- [ ] No flicker near or far, no second plate painted on the body beside ours

## Results in short

Game 1.7.0f1, WE 2.1.1.0 and 2.2.1227.0, 2026-12-26 to 31: rounds 1 and 2 passed for Poland, Germany, the test country, own countries, options, saving, restart and the removal of the mod.
Not measured: game speed (SC-008). Not seen one by one: all vehicles of part F.
