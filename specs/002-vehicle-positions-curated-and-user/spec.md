# Feature Specification: Vehicle Positions, Curated and from the Player

**Feature Branch**: none yet (directory `002-vehicle-positions-curated-and-user`)

**Created**: 2026-12-28

**Status**: Accepted on 2026-12-28 with changes, all included here: files that can be merged, taking over the configuration of another prefab by an entry, note about K45WE_VehiclePlates; user story 2 only if it needs little work (it does, see [plan.md](plan.md))

**Input**: User description: "Vehicle positions as a hybrid of a curated file shipped with the mod and files from the player's folder (same format, player's file wins, logged), reloading them in a running game without a restart, and prop versions of vehicles."

Terms: a *prefab* is a model as the game knows it, with a unique name; all vehicles of one model share it. *WE* is Write Everywhere, the mod that draws the plates. A *position* says where the plates sit on one vehicle. *Curated* positions are measured and checked by the project and shipped with the mod. A *prop version* is a decorative object that looks like a vehicle and never drives.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Plates on a vehicle the mod does not know (Priority: P1)

A player has a vehicle without plates. They, or the author of the vehicle, put a file with its position into the mod's folder for own vehicles, or add an entry to a file that is already there. After the next start of the game the vehicle carries plates of the chosen country with its own number, like every other vehicle.

One file can hold any number of vehicles. The player may keep everything in one file or drop in further files; both give the same result. The project does the same: each version of the mod ships one curated file that grows.

**Why this priority**: Today only the 72 vehicles shipped with the mod have plates, and each new one waits for a new version of the mod. Files can be passed on between players.

**Independent Test**: Put a file for one vehicle that has no plates today into the folder, start the game and look at the vehicle.

**Acceptance Scenarios**:

1. **Given** a vehicle without plates and a correct file for it, **When** the game starts and a city is loaded, **Then** the vehicle carries plates in the given places, in the look of the chosen country and with its own number.
2. **Given** a curated vehicle and a player's file with another position for it, **When** the game starts, **Then** the player's position is used, one plate per place is shown, and the log names the vehicle and the file.
3. **Given** the player removes that file, **When** the game starts again, **Then** the curated position is back.
4. **Given** two files with different vehicles, **When** the player moves all entries into one file and deletes the other, **Then** every vehicle looks as before.
5. **Given** a file with a mistake, **When** the game starts, **Then** the faulty entry is left out, the log names file, vehicle and reason, the options show a note, and all other vehicles have their plates.

---

### User Story 2 - Try a position without restarting the game (Priority: P2)

Someone who sets up a vehicle changes its file while the city runs, presses a button in the options and sees the new position on the vehicles. The same works for a vehicle that is already in the game and has no configuration yet: after adding an entry and pressing the button it gets plates.

**Why this priority**: A start of the game takes many minutes. Without this, finding a position by trial takes hours. It also speeds up the project's own work on curated positions.

**Independent Test**: With a city running, change the height of a plate in a file, press the button and look at the same vehicle.

**Acceptance Scenarios**:

1. **Given** a running city, **When** the player changes a position and presses the button, **Then** vehicles already in the city and new ones show the plate in the new place.
2. **Given** a running city, **When** the player adds a file for a vehicle that is already in the city and presses the button, **Then** that vehicle gets plates.
3. **Given** a running city, **When** the player removes a file and presses the button, **Then** the vehicle goes back to its curated position or, without one, loses its plates.
4. **Given** a file with a mistake, **When** the player presses the button, **Then** the note in the options and the log name the mistake, and the other vehicles keep their plates.
5. **Given** a vehicle whose position did not change, **When** the button is pressed, **Then** it keeps its number.

---

### User Story 3 - Plates on prop versions (Priority: P3)

A player decorates a car park with prop versions of vehicles. They carry plates like the real ones, each with its own number.

**Why this priority**: A parked prop without a plate stands out next to vehicles with plates. It is decoration, so it comes after the driving vehicles.

**Independent Test**: Place several copies of a prop version of a supported vehicle and compare them with the real vehicle.

**Acceptance Scenarios**:

1. **Given** a position for `Car07` and no entry for `Prop_Car07`, **When** the player places the prop, **Then** its plates sit in the same places as on `Car07`.
2. **Given** several copies of the same prop, **When** the player looks at them, **Then** they do not all show the same number.
3. **Given** a city with a placed prop, **When** it is saved and loaded, **Then** the prop shows the same number as before.
4. **Given** a player's file that changes `Car07`, **When** `Prop_Car07` has no entry of its own, **Then** the prop changes too.
5. **Given** a prop with an entry of its own (places, "same as", or no plates), **When** the player looks at it, **Then** that entry counts and not the one of the vehicle.

---

### User Story 4 - Note about a second plate mod (Priority: P4)

A player also has K45WE_VehiclePlates turned on and sees two plates on many vehicles. The options of this mod say why and what to do.

**Why this priority**: The description says it already, and the city runs in spite of it. Lowest priority.

**Independent Test**: Start the game with K45WE_VehiclePlates on and off and look at the options.

**Acceptance Scenarios**:

1. **Given** K45WE_VehiclePlates is on, **When** the player opens the options, **Then** a note names that mod, says that vehicles show two plates and advises turning it off.
2. **Given** it is off or not there, **When** the player opens the options, **Then** there is no note.

### Edge Cases

- A position names a vehicle that is not installed: no plate, no error window; the entry waits until the vehicle is there.
- Two player files name the same vehicle: the first in alphabetical order of file names counts, the log names both.
- The vehicle already has a WE layout from its author, e.g. with logos: our plates are added and the logos stay.
- The author placed plates of the mod K45WE_VehiclePlates on the vehicle: with that mod on, two plates show. The description already says to turn that mod off; an entry "no plates" is the other way.
- The author of a vehicle changes its model: the plate may float or sink in. The player can correct it with an own file until the curated position is updated.
- The folder is missing or empty: the mod works with the curated positions only.
- A file has a newer format version than the mod knows: it is left out with the reason.
- An entry takes over from a prefab that has no entry, or two entries point at each other: the entry is left out with the reason.
- An entry takes over from a prefab whose plates are switched off: it has no plates either.
- A player's entry for a curated vehicle has a mistake: it is left out and the curated position stays.
- The button is pressed twice in a row, or without a city: nothing breaks, and the last state of the files counts.

## Requirements *(mandatory)*

### Functional Requirements

**Two sources**

- **FR-001**: The mod MUST read vehicle positions from two sources: the curated file shipped with it and all position files in the player's folder of the mod.
- **FR-002**: Both sources MUST use the same format, so that a player's entry can become a curated one without changes.
- **FR-003**: If both sources name the same vehicle, the player's entry MUST win as a whole. The log MUST name the vehicle and the file.
- **FR-004**: One file MUST be able to hold any number of vehicles, and the player's folder any number of files. How entries are spread over the files MUST NOT matter as long as each prefab is named once, so files can be merged by moving entries. The mod ships its curated positions as one file.
- **FR-005**: An entry MUST be able to say that a vehicle gets no plates. It counts for all vehicles of that kind (prefab), never for a single one in the city. A prop version is a kind of its own and can be switched off separately.
- **FR-006**: The 72 existing positions MUST be carried over unchanged.
- **FR-007**: An update of the mod MUST NOT change or delete files in the player's folder.

**Format and checks**

- **FR-008**: Position files MUST carry a format version and MUST NOT name a country.
- **FR-009**: The mod MUST check each entry and leave out only the faulty ones. The log MUST name file, vehicle and reason; the options MUST show that something was left out.
- **FR-010**: The format MUST be documented with an example, well enough to add a vehicle without reading the program code, including how to find the name of the vehicle.

**Reloading**

- **FR-011**: The options MUST offer a button that reads the player's files again and applies them to the running city, to vehicles already there and to new ones.
- **FR-012**: Reloading MUST NOT change numbers and MUST NOT write anything into the city.
- **FR-013**: After reloading, the player MUST be able to see whether entries were left out.

**Prop versions**

- **FR-014**: An entry MUST be able to say that a prefab takes its whole configuration from another one, e.g. `Prop_Car07` from `Car07`. This works for any prefab, not only for props, and across the two sources: it uses the configuration that counts for the other prefab.
- **FR-015**: For every vehicle with a configuration, from either source, the prop `Prop_` + exact name of the vehicle MUST take over that configuration without an entry (changed on 2026-12-28; before: one entry for each of 56 props).
- **FR-016**: An entry for the prop itself MUST come before this rule. The mod MUST NOT link prefabs by their names in any other way.
- **FR-017**: Each placed prop MUST show a number made in the same way as for vehicles.

**Second plate mod**

- **FR-018**: While K45WE_VehiclePlates is on, the options MUST show a note that names it, the double plates and the remedy.

### Out of Scope

- Measuring positions of new vehicles. The curated file grows through separate work (skill `/cs2-rlp-add-vehicle-plate-positions`).
- Moving plates with the mouse or sliders in the game.
- Finding plate places automatically in the game.
- A list or web page of vehicles without plates.
- Trains, trams, aircraft and ships.
- Noticing on its own that the model of a vehicle changed.

### Key Entities

- **Vehicle position**: name of the prefab and one of three things: places of its own (kind of plate places, front and rear place with position and tilt), "same as" another prefab, or "no plates". Knows no country.
- **Position file**: format version and one or more vehicle positions.
- **Source**: curated or from the player; decides which entry counts.
- **Prop version**: a decorative object with a prefab of its own, linked to a vehicle by an entry.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A player adds plates to a vehicle by copying one file, without a new version of the mod and without any step inside the city.
- **SC-002**: A changed position is visible in the running city within 2 minutes after pressing the button, with about 740 layout files of other mods, without a restart. (30 seconds in the draft; WE reads the layouts of all mods again, see plan.)
- **SC-003**: The comparison of the 72 existing positions before and after shows 0 differences.
- **SC-004**: Each of at least six deliberately broken files gives a log entry with the right file, vehicle and reason; the game starts every time and all other vehicles have plates.
- **SC-005**: Reloading ten times in a row in one session leaves exactly one plate per place, and the numbers of ten noted vehicles stay the same.
- **SC-006**: Among 20 placed copies of one prop at least 19 different numbers are seen.
- **SC-007**: Every curated vehicle has a prop with the same places, and the positions file needs no entry for it.
- **SC-008**: There is no drop in game speed that can be told apart from normal variation, in the same city with and without plates on props.

## Assumptions

- The curated positions already lie in a data file, not in the program code. Today it is read once, when the game starts.
- WE can read its layouts again while a city runs and then goes over the vehicles that are already there (code of WE 2.2.1227.0, read 2026-12-28; not seen in the game). The plan checks this first, because user story 2 depends on it.
- WE gives layouts to every placed object, not only to vehicles (same code; not seen in the game).
- The game gives a random seed to props as well (`Game.dll` 1.7.0f1, read 2026-12-28; not seen in the game). SC-006 depends on it.
- The mod Find It (77240) makes these props while a city loads: one for every vehicle of the game and of mods, named `Prop_` + name of the vehicle, with the same meshes, so with the same shape and origin (`AutoVehiclePropGeneratorSystem`, version folder 62, code read 2026-12-28; `Prop_Car07` and `Prop_Van01` seen in the game). Left out are vehicles whose author excluded them from Find It, and names that exist already. Without Find It these props are not there and the rule does nothing.
- Some mods build props from the model of their vehicle: 7 of 9 in the Citaro pack 139557, 28 of 119 in the truck pack 134159, many of the rest being loads (packages read 2026-12-28). Such props can get an entry once their vehicle is supported; they are not part of this feature.
- Props inside buildings and on trailers are treated like placed ones. If that costs too much speed (SC-008), a limit follows.
- The player's folder lies next to the one for own countries.
- Of the vehicle mods looked at on 2026-12-23, 29 vehicles have a WE layout from their author. 19 of them draw only logos and texts. 10 also name a plate template of K45WE_VehiclePlates (95683); without that mod they should show no plate (concluded from the files, not seen in the game). So none of them is left out of the curated positions.
- WE joins several layouts for the same vehicle instead of replacing one with the other (code of WE 2.2.1227.0, read 2026-12-28; not seen in the game).
