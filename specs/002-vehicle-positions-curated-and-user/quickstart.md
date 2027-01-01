# Test Guide: Vehicle Positions, Curated and from the Player

Format: [vehicle-positions-format-v1.md](contracts/vehicle-positions-format-v1.md).

## Without the game

    dotnet run --project tests/RealisticLicencePlates.Core.Tests
    dotnet build src/RealisticLicencePlates -p:CompileCheckOnly=true

The tests cover: 72 positions unchanged; one file or several give the same result; player before curated; `sameAs` across sources, over several steps, in a circle, without a target; `plates: false`; at least six broken files with file, prefab and reason; unsafe names; props that follow their vehicle by the rule, and entries of their own that come first.

## In the game: one round

Before: keep the original save and save only under a new name. `python tests/make-vehicle-files-for-game-test.py` writes the test files to `artifacts/vehicle-files-for-game-test`; copy them to `ModsData/RealisticLicencePlates/vehicles`: Car07 with plates 0.5 m too high, Dacia Duster (136103) as a new vehicle, Van01 without plates, Bus01 with a mistake. Note the time of each step, the log shows the rest.

### A. Reloading, first because user story 2 depends on it

- [ ] Note the numbers of ten standing vehicles. Change the height of one vehicle in its file, press the button: the plate moves on vehicles already there, after how many seconds?
- [ ] Every vehicle has exactly one plate per place; the ten numbers are the same
- [ ] Press the button ten times, each time after WE has finished: still one plate per place, same numbers, no slower game
- [ ] Logos and texts of other mods are back after the reload
- [ ] Add an entry for a vehicle without plates that is already in the city, press: it gets plates
- [ ] Remove that entry, press: the plates are gone

### B. Player's files

- [ ] After a start of the game the vehicle from the player's file has plates and a number of its own
- [ ] A player's entry for `Car07` counts instead of the curated one, and `Prop_Car07` follows
- [ ] `plates: false` for one vehicle: no plates on any vehicle of this model, others keep theirs
- [ ] Two files merged into one: no difference
- [ ] A broken file: note in the options, reason in the log, everything else works

### C. Props

- [ ] `Prop_Car07`, `Prop_Van01`, `Prop_Bus01`, `Prop_Motorbike01`: plates in the right places
- [ ] 20 copies of one prop: at least 19 different numbers
- [ ] Save under a new name and load: same numbers
- [ ] Game speed with many props, and with buildings that have such props built in

### D. Second plate mod

- [ ] K45WE_VehiclePlates off: no note. On (needs a restart): note in the options

### E. Props without a reload, vehicles that are not in the game

Needs a build from 2026-12-29 or later, copied while the game is closed. Look at the log `RealisticLicencePlates.log` too.

- [ ] Start the game, wait until WE has finished in the main menu, load a city with props of Find It (e.g. `Prop_tonale22us01VG`): they have plates without any click, soon after the city appears
- [ ] The log has "Layouts of vehicles and props in the game: ... of ..." before the main menu, and "Layouts added in Write Everywhere for ... in ... ms" after the city load. Note both numbers and the time
- [ ] Place a new prop of Find It: it has plates. Driving vehicles have one plate per place, texts of other mods are there
- [ ] Load a second city in the same session: props have plates, no second line "Layouts added"
- [ ] Press "Reload vehicle files": afterwards props and vehicles have one plate per place
- [ ] Start again and load a city at once, while WE is still reading in the main menu: props have plates after WE has finished. The log says "Write Everywhere reads the layouts again"
- [ ] "Reload country files" with a changed country (e.g. another text colour in `OWN`), that country chosen, no vehicle file changed. Stay on this country, do not switch, and note the seconds until the plates show the change. The log says "plates renewed after ... ms without reading the layouts", texts of other mods stay, and no note about reading appears
- [ ] The same with a changed background image, then with a new country folder that you choose after the log line: plates are right, one per place, no error image
- [ ] If the log says "has not renewed the plates in 600 frames" instead, WE reads all layouts as before: tell how busy the city was
- [ ] "Reload country files" with a changed vehicle file: the log says "Write Everywhere reads the layouts again", the vehicle's plate has moved
- [ ] "Reload vehicle files": the options show "Write Everywhere is reading the layouts of all mods. Plates will appear in a moment." within about a second. The note goes away without leaving the page, at the time of the log line "has read the layouts of all mods in ... s". Note that time, and the seconds from then until the plates show
- [ ] With a playset that has few of the vehicles: the first number in the log is much smaller, vanilla cars have plates

## Results in short

Game 1.7.0f1, WE 2.2.1227.0, 2026-12-28 to 30: reloading moves, removes and restores plates in a running city, with the same numbers and one plate per place; files of the player, notes about mistakes and props work.
A reload of WE took about 30 to 60 s, depending on the other mods. Not tried: ten reloads in a row, 20 copies of one prop, game speed with many props.
