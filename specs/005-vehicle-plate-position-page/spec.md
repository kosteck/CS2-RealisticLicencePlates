# Feature Specification: Page for Placing Plates on Vehicles

**Feature Branch**: none yet (directory `005-vehicle-plate-position-page`)

**Created**: 2026-12-30

**Status**: Accepted on 2026-12-30, with the three proposals under [Decisions](#decisions)

**Input**: User description: "A tool without AI, similar to the page for making countries, on which players point to a vehicle and set where its plates sit. Reason: nobody can look after all vehicle mods. Must be comfortable for players. JavaScript becomes the only code that reads and measures vehicle models."

Terms: a *prefab* is a model as the game knows it, with a unique name. A *position* says where the plates sit on one vehicle, a *position file* holds one or more of them, in format version 1 ([schema](../../vehicle-plate-positions/vehicle-positions-format-v1.schema.json), [specification 002](../002-vehicle-positions-curated-and-user/spec.md)). *Curated* positions are shipped with the mod. The *player's folder* is `ModsData/RealisticLicencePlates/vehicles`, from which the mod reads the player's position files. A *package* is the `.cok` file of a mod. The *page* is what this specification describes.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find a vehicle and see it (Priority: P1)

A player opens the page, copies the path shown there and chooses the game's folder with it. The page lists the road vehicles of their mods with name, thumbnail and mod ID, and says which have plates already. The player picks one and sees the model with its textures from the front and the rear, and can turn it. A curated vehicle shows its plates in place.

**Why this priority**: Every other story needs the list and the picture. It is useful alone: it shows which vehicles have no plates and how the curated plates sit, without starting the game.

**Independent Test**: Choose the game's folder on a computer with many mods, search for a vehicle and compare its picture with the game.

**Acceptance Scenarios**:

1. **Given** installed vehicle mods, **When** the player chooses the game's folder, **Then** the list shows every road vehicle of these mods, with thumbnail and mod ID, and marks those that have curated plates.
2. **Given** the list, **When** the player types part of a name or an ID, **Then** only matching vehicles remain.
3. **Given** a vehicle with its own model, **When** the player picks it, **Then** its textured model appears as it stands in the game, and it can be turned and brought closer.
4. **Given** a vehicle with curated plates, **When** it is picked, **Then** the plates are drawn in these places.
5. **Given** a browser that cannot open folders, **When** the player opens the page, **Then** the page says so and takes a single package instead.
6. **Given** a package that cannot be read, **When** the list is made or the vehicle is picked, **Then** the page names it with the reason and all others still work.

---

### User Story 2 - Place the plates and use them in the game (Priority: P1)

The player clicks the spot on the front or rear where the plate belongs. The plate lies down on the body there by itself, with depth and tilt measured on the model. The player corrects it with sliders or numbers, chooses long, narrow or motorcycle plates, and gets a file. After "Reload vehicle files" in the options of the mod, the vehicles in the running city carry the plates.

**Why this priority**: This is the purpose of the page. Today a player has to look up the prefab name inside a package and find three numbers by trial.

**Independent Test**: Place plates on a vehicle without a position, put the file into the player's folder, press the button in the game and compare with the page.

**Acceptance Scenarios**:

1. **Given** a vehicle without plates, **When** the player clicks a spot on its front, **Then** a plate appears there, on the surface and not inside it.
2. **Given** a placed plate, **When** the player changes height or sideways place, **Then** depth and tilt follow the body, unless the player has fixed them.
3. **Given** a plate that is partly covered by the body or has no body behind it, **When** it is shown, **Then** the page says so for that side.
4. **Given** a vehicle that should have a plate on one side only, or none at all, **When** the player chooses that, **Then** the file says so.
5. **Given** a rounded bumper with the plate beside the middle, **When** the player places it there, **Then** the plate can also be turned sideways.
6. **Given** a finished vehicle, **When** the player downloads the file and follows the steps shown, **Then** the mod takes the file without an entry about it in the log and the plates sit as on the page.

---

### User Story 3 - Several vehicles, variants and existing files (Priority: P2)

A mod often holds one car in several variants. The player sets one up and gives the others the same places. They go on with further vehicles, and all end up in one file. Later they open that file, change a vehicle and download it again. They can pass the file on to others.

**Why this priority**: Without it each variant means the same work again. The first two stories work without it, one vehicle at a time.

**Independent Test**: Set up a mod with several variants, download, open the file again, change one vehicle and compare both files.

**Acceptance Scenarios**:

1. **Given** a finished vehicle, **When** the player gives its places to other vehicles, **Then** the file says that these are the same as the first one.
2. **Given** several changed vehicles, **When** the player downloads, **Then** one file holds all of them and nothing else.
3. **Given** a position file, **When** the player opens it, **Then** its vehicles are marked in the list and show their plates, also when some of them are not installed.
4. **Given** an opened file, **When** the player changes one vehicle and downloads, **Then** the entries of all others keep their meaning.
5. **Given** a file with mistakes, **When** it is opened, **Then** the page names each entry and reason, as the mod would, and takes the rest.

---

### User Story 4 - Vehicles that use a model of the game (Priority: P3)

Some mods only repaint a vehicle of the game. The page says so and offers to take over the places of that vehicle of the game.

**Why this priority**: 15 of 99 vehicle mods checked are of this kind. No preview is needed, because the game's vehicles have curated positions.

**Independent Test**: Pick such a vehicle, accept the offer and look at it in the game.

**Acceptance Scenarios**:

1. **Given** a vehicle with a model of the game that has a curated position, **When** the player picks it, **Then** the page names the vehicle of the game and offers "same places".
2. **Given** a model of the game that the page does not know, **When** the player picks it, **Then** the page says that it cannot help with this vehicle.

---

### User Story 5 - One code for the page and the project's own work (Priority: P3)

Curated vehicles are added with the project's skill, as today. It uses the same reading and measuring code as the page, so the same spot gives the same place.

**Why this priority**: No logic is kept twice. Players do not notice it, so it comes last, and today's scripts go on working until then.

**Independent Test**: Measure all curated vehicles that are on the disk with the old and the new code and compare.

**Acceptance Scenarios**:

1. **Given** the same vehicle and spot, **When** page and skill measure it, **Then** they give the same place.
2. **Given** both codes give the same results (SC-003), **When** the change is finished, **Then** the old reading and measuring code is gone from the repository.

### Edge Cases

- The player chooses a folder further inside or a wrong one: the page finds its way from any folder between the game's folder and that of the mods; otherwise it says which one to choose.
- The game's own list of mods is missing or has changed: the page still makes the list by opening the packages, slower, and says so.
- Several versions of a mod are on the disk: only the newest counts.
- A model lies down or is shifted in its package and only its bones put it right (eCitaro G3XL, 148541): the page shows it as the game does.
- A mod uses models of another mod: found if that mod is installed; with a single package the page says which one is missing.
- A texture cannot be read: the model is shown in grey, with a note that painted plates may be there.
- A vehicle has plates painted on its texture: visible in the preview, so that the player can cover them.
- Trailers and rear parts of buses have only a rear plate, motorcycles too.
- Very heavy models (136,891 triangles, 171752) open without the page getting stuck.
- An update of a mod changes its model: the old places stay in the file; the player sees on the page whether they still fit.
- Two vehicles of different mods share a prefab name: the page names both, because a position counts for the name.
- The player closes the page with changes that were not downloaded: the browser asks first.
- The vehicle has a curated position: the page says that the player's entry replaces it, also after updates of the mod.
- A game update changes the packages: the page says that it cannot read them and makes no wrong places.

## Requirements *(mandatory)*

### Functional Requirements

**Privacy and running**

- **FR-001**: The page MUST run in the browser alone, without a server and an internet connection, also when it is opened as a file from the disk.
- **FR-002**: The page MUST NOT send anything anywhere, and MUST NOT load anything from other addresses.
- **FR-003**: The page MUST only read the game's folder. It MUST NOT change, copy or offer for download any model or texture of a mod.
- **FR-004**: The page MUST treat packages and position files as foreign data: show texts as text and never run them as code.
- **FR-005**: The page MUST be in English, with all its texts in one place.
- **FR-006**: Placing plates on vehicles MUST be a second part of the page for making countries: one file with the parts "Countries" and "Vehicles" (question 1). Both parts MUST have the look of the visual identity guide; the functions of the part for countries MUST NOT change (question 3).

**Finding vehicles**

- **FR-007**: The page MUST show the path of the game's folder, copy it on request, and explain how to use it in the browser's window.
- **FR-008**: From that folder the page MUST list all road vehicles of the installed mods: cars, trucks, buses, trailers and motorcycles. A vehicle MUST NOT be left out silently.
- **FR-009**: The list MUST show name, thumbnail, mod ID and state (in the mod, changed, no plates, nothing set) and MUST be searchable by name and ID.
- **FR-010**: Without access to folders the page MUST take single packages, by choosing or dropping them.

**Showing**

- **FR-011**: The page MUST show the model with its base colour textures and in the place and pose of the game, straight from the front and the rear and freely turned.
- **FR-012**: The plate MUST be drawn on the model in its true size, with a plate of a country the player can choose. A position MUST NOT depend on that country.
- **FR-013**: The page MUST say that light, colours and distance look different in the game.

**Placing**

- **FR-014**: A click on the body MUST place the plate there; depth and tilt MUST be measured on the model so that the plate lies on the body and does not enter it.
- **FR-015**: Height, sideways place, depth, tilt and turn MUST be changeable by sliders and as numbers, for front and rear separately.
- **FR-016**: The player MUST be able to choose long, narrow or motorcycle plates, leave out one side, or say that the vehicle gets no plates.
- **FR-017**: The page MUST warn when the body covers the plate, when there is no body behind it, and when it is wider than the vehicle. A warning MUST NOT stop the player.
- **FR-018**: The page MUST NOT claim to know where the plate belongs. It places nothing without the player.
- **FR-019**: The page MUST offer the same places for other vehicles, first those of the same mod.
- **FR-020**: For a model of the game, the page MUST offer the places of the vehicle of the game.
- **FR-021**: Changes MUST be reversible: one step back, and back to the curated position.

**Files**

- **FR-022**: The page MUST give one position file in format version 1 with all vehicles the player has changed, and MUST open such files.
- **FR-023**: Opening and downloading MUST keep the meaning of entries the player did not change, including those of vehicles that are not installed.
- **FR-024**: The page MUST check entries by the rules of the format and come to the same verdict as the mod.
- **FR-025**: The page MUST show the path of the player's folder and the steps up to "Reload vehicle files".
- **FR-026**: The page MUST warn before changes that were not downloaded are lost.

**One truth**

- **FR-027**: Reading packages and measuring places MUST exist once, used by the page and by the project's skill.
- **FR-028**: Until the old code is removed, both MUST be compared on the same vehicles; differences are explained or fixed, and existing curated positions stay unchanged.
- **FR-029**: Page and mod MUST use the same schema file and shared examples with expected results, as with countries.
- **FR-030**: Tests MUST run offline and without the game, and the repository MUST NOT contain packages or parts of mods. Tests that need installed mods are kept apart.
- **FR-031**: This feature MUST NOT change the position format or the mod.

### Out of Scope

- Publishing the page and a link to it in the options of the mod.
- Collecting, checking or shipping files of players. The curated file grows only through separate work.
- Saving straight into the player's folder (question 2).
- Finding the place of a plate automatically, and judging the quality of a vehicle.
- A preview of the game's own vehicles; browsers do not open the folder the game is installed in.
- Placing plates inside the game.
- Trains, trams, aircraft, ships, and logos or other texts on vehicles.
- Use on phones.

### Key Entities

- **Vehicle**: prefab name, mod ID, kind, its model or the vehicle of the game it uses.
- **Position**: as in specification 002: places of its own, "same as", or "no plates".
- **Place**: centre, tilt and turn of one plate; measured on the body or fixed by the player.
- **Warning**: advice about a place; does not affect whether the mod takes the file.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A player who has not used the page before has the file for a car with one variant within 5 minutes, without a text editor and without help. (Estimate.)
- **SC-002**: With 831 installed mods the list is there within 10 seconds on the computer used for testing and misses none of the 99 mods known to have road vehicles.
- **SC-003**: For all curated vehicles with own models on the disk, old and new code give the same measured place from the same spot: at most 1 mm and 0.5 degrees apart.
- **SC-004**: A usual vehicle is shown within 1 second, the heaviest known one (171752) within 5 seconds.
- **SC-005**: For at least five vehicles, among them a bus and a trailer, the plates in the game sit where the page shows them; no visible difference.
- **SC-006**: While the page is used it makes 0 connections to other addresses.
- **SC-007**: The curated file and all shared examples, opened and downloaded unchanged, are taken by the mod with the same places: 0 differences.

## Decisions

Made:

| Date | Decision |
|---|---|
| 2026-12-29 | Page with the 3D model. Not chosen: sliders in the game; a form without the model |
| 2026-12-30 | JavaScript is the only code for reading and measuring in the end, also for the skill |
| 2026-12-30 | Look: `docs/cs2-rlp-visual-identity/cs2-rlp-visual-identity-guide.md`. One page with two tabs is only a proposal there too |

Answered on 2026-12-30, all as proposed:

| # | Question | Decision | Not chosen |
|---|---|---|---|
| 1 | Own page or part of the page for countries? | One page with the parts "Countries" and "Vehicles", as on the mockup: one link, one design, plates of all countries at hand | Two pages |
| 2 | How does the file get into the player's folder? | Download and copy by hand first; saving straight into the folder follows as its own step, once the page has proven itself | Straight away: more comfortable, but the browser then needs the right to write and Firefox does not have it |
| 3 | Does the existing part for countries get the new look here? | Yes, if question 1 is answered with one page: both parts share header, colours and controls. Only the look changes, no function. | As its own step later; until then the two parts look different |

## Assumptions

- Players use a current desktop browser on Windows. Chrome and Edge open the game's folder: confirmed on 2026-12-30 with the trial page. Firefox cannot open the folder and gets the way with single packages; confirmed on 2026-12-30.
- The layout of packages is not documented. It was worked out by the project (game 1.7.0f1) and can change with any update; then the page has to be corrected.
- Trial of 2026-12-29: triangle counts and textures the same as with the project's reader for 15 mods; list of 357 vehicles in 3.4 s when mods are chosen by their tags in the game's own list first (measured outside the browser).
- 83 of 98 vehicle mods on the disk have models of their own, and all 83 could be read; one could not be checked because it was not on the disk (one vehicle per mod, 2026-12-29).
- The page carries the curated positions and the names of the game's models it needs, copied in when it is made.
- Constitution 1.0.0: positions name no country (FR-012), the city and the mod stay untouched (FR-031), sources and licences (FR-003, FR-030), offline tests (FR-030), seen in the game (SC-005).
