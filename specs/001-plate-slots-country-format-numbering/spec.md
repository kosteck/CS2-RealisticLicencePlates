# Feature Specification: Plate Slots, Country Format and Numbering

**Feature Branch**: none, work stays on `main` (directory `001-plate-slots-country-format-numbering`)

**Created**: 2026-12-25

**Status**: Accepted on 2026-12-26; changed the same day with the decisions on the plan (FR-021, FR-024, codes, German font)

**Input**: User description: "Plate slots by place, versioned country JSON format, number generator seeded by PseudoRandomSeed, one mod with the country chosen in the options and templates supplied by the mod."

Terms: *WE* is Write Everywhere, the mod that draws the plates. The *PoC* is the first prototype of 2026-12-25, files for WE that a player imported by hand. It is not in this repository; its layouts are kept for the tests in `poc-we-layouts-2026-12-25.json`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Polish plates without manual setup (Priority: P1)

A player subscribes to the mod, loads a city and sees Polish plates on all supported vehicles. Nothing has to be imported into the city by hand. The plates look and sit as in the PoC.

**Why this priority**: It moves what already works onto the new slots and the country format. Every other story builds on it. Today each city needs three templates and three fonts imported by hand, and a mistake gives no error.

**Independent Test**: Load a city that never had plates imported and compare the vehicles with the PoC screenshots and previews.

**Acceptance Scenarios**:

1. **Given** a city without any plate templates or fonts, **When** the player loads it with the mod on, **Then** supported vehicles show Polish plates in the plate font.
2. **Given** a vehicle supported by the PoC, **When** it is compared with the PoC, **Then** position, tilt and plate look are the same.
3. **Given** a vehicle with narrow plate recesses (e.g. MuscleCar01), **When** the player looks at both ends, **Then** it carries the reduced Polish plate in front and at the back.
4. **Given** a city that still has the PoC templates imported, **When** it is loaded with the mod on, **Then** each vehicle shows one plate per place, not two.

---

### User Story 2 - Realistic numbers (Priority: P2)

Every vehicle has its own number that follows the rules of the country. If the country has regional codes, the player can choose the home region, and most vehicles come from it. Vehicles in traffic do not show runs of the same leading digits, and nothing has to be set in Addresses & Names.

**Why this priority**: The numbers are the most visible flaw of the PoC: patterns that are not Polish, similar digits everywhere, and fixed samples on reduced and motorcycle plates.

**Independent Test**: Offline, generate numbers for all possible seeds and check them against the country's patterns. In the game, look at a busy road.

**Acceptance Scenarios**:

1. **Given** a car, **When** its front and rear plates are compared, **Then** both show the same number.
2. **Given** a city with traffic, **When** the player saves the game and loads that save again, **Then** each vehicle has the same number as before.
3. **Given** vehicles with reduced or motorcycle plates, **When** the player looks at them, **Then** each shows its own number in the pattern for that plate, not a fixed sample.
4. **Given** a truck with a trailer, **When** the player looks at the rear of the trailer, **Then** the trailer shows its own number.
5. **Given** a country with regional codes, **When** the player chooses a home region, **Then** most vehicles carry its code and the others carry codes from the rest of the country.
6. **Given** a country without regional codes, **When** the player opens the options, **Then** there is no home region to choose.

---

### User Story 3 - Another country as data only (Priority: P3)

The player chooses the country in the mod's options, and the plates in the city change to that country. The second country, Germany, is a trial one that proves the format: it is added as a data folder, without a change to the program code.

**Why this priority**: It proves that the format works for more than Poland before more countries are made.

**Independent Test**: Add the folder of the trial country, and a test folder whose rear plate differs from the front one; choose each in the options and check plates and numbers in the game. Compare the program code before and after: no change.

**Acceptance Scenarios**:

1. **Given** Poland is chosen, **When** the player chooses the trial country, **Then** all supported vehicles in the running city show its plates and numbers, without a manual import and without a restart of the game.
2. **Given** a country whose front and rear plates differ, **When** the player looks at a vehicle with long plates and at one with narrow plates, **Then** both have the right look in front and at the back.
3. **Given** the trial country is chosen, **When** the player returns to Poland, **Then** each vehicle shows the same Polish number as before.

---

### User Story 4 - Own country folder (Priority: P4)

A player who knows the format puts a country folder into the user's folder of the mod. The country appears in the options next to the built-in ones. If something is wrong with the folder, the player learns what.

**Why this priority**: It opens the project to other people and keeps separately published country packs possible, but nobody needs it on the first day.

**Independent Test**: Copy a built-in country under another name and with another colour into the user's folder, start the game and choose it. Then break the copy on purpose and check the message.

**Acceptance Scenarios**:

1. **Given** a correct country folder in the user's folder, **When** the game starts, **Then** the country is in the list in the options.
2. **Given** a folder with an error (missing image, unknown pattern character, newer format version), **When** the game starts, **Then** the country is left out, the log names the folder, the file and the reason, and the other countries work.

### Edge Cases

- The chosen country is no longer there (folder removed): the mod uses the default country and logs it.
- Two folders give the same country code: the built-in country wins and the log names the other folder.
- A country has no plate for a slot: the slot stays empty, without a placeholder or an error.
- A country has only one plate for front and rear: it can use one design for both without copying files.
- Two vehicles have the same seed: there are only 65,536 seeds, so equal numbers can occur and are accepted within SC-004.
- A number is too wide for the plate, e.g. a three-letter regional code: the text stays inside its field.
- The chosen home region is no longer in the country's data: the country's default region is used and the log says so.
- WE is missing or its version does not offer what the mod needs: the game runs without plates and the log gives the reason.
- Another plate mod is on (K45WE_VehiclePlates): both draw their plates. The description says to turn the other one off.

## Requirements *(mandatory)*

### Functional Requirements

**Plate slots**

- **FR-001**: Each plate position MUST refer to one of five slots: `Front`, `Rear`, `NarrowFront`, `NarrowRear`, `Motorcycle`.
- **FR-002**: A slot MUST describe only the place and the room available there. Size and look of the plate come from the country.
- **FR-003**: The format documentation MUST state the largest plate size that fits each slot.
- **FR-004**: All 72 vehicle positions of the PoC MUST be carried over unchanged: 66 long, 2 short and 4 motorcycle vehicles (five models changed from short to long; depth and tilt measured again on MuscleCar02 and MuscleCar04), the long and short ones split into front and rear slots.

**Country format**

- **FR-005**: A country MUST be one folder with its description file, images and fonts, and its layouts if it needs them.
- **FR-006**: The description file MUST contain the format version, the country code, the display name, the plate design for each slot, the number patterns and, if the country has them, the code lists with their weights.
- **FR-007**: A country MUST be able to use different designs, colours and sizes in different slots, and the same design in several slots.
- **FR-008**: A country MUST be able to place a number in one row or split it into two rows.
- **FR-009**: The mod MUST check each country folder at start and leave out a faulty one, with a log entry that names the folder, the file and the reason.
- **FR-010**: The format MUST be documented well enough to make a country without reading the program code.

**Numbering**

- **FR-011**: The mod MUST make the numbers itself, from the random seed the game gives each vehicle and stores in the save. It MUST NOT depend on Addresses & Names.
- **FR-012**: The same vehicle MUST always get the same number as long as the country's data and the home region stay the same. The number is calculated each time from this data and is not stored. Front and rear plates MUST show the same number.
- **FR-013**: A country MUST be able to define patterns with fixed characters, digits, letters from a given set and codes from a list, several patterns per kind of plate, and a weight for each. A pattern may be limited to certain codes, e.g. to those with three letters.
- **FR-014**: Reduced and motorcycle plates MUST have their own patterns.
- **FR-015**: A country MAY define lists of codes; each code has a name and a weight. What a list means (a Polish district, a German district, a British region) is known only to the country's data, never to the program code.
- **FR-022**: A country MAY mark one list as its home regions, with a default region and the share of vehicles that come from the home region. Then the options MUST offer the entries of that list under the label the country gives. The remaining vehicles draw from the whole list by weight. A country without such a list shows no such option.
- **FR-023**: The home region MUST be remembered for each country separately.

**Mod and options**

- **FR-016**: The mod MUST supply templates, images and fonts itself, so that the player imports nothing into a city.
- **FR-017**: The player MUST be able to choose the country in the mod's options. The choice applies to all cities and to every vehicle, and takes effect in the running city without a restart of the game.
- **FR-018**: The mod MUST offer the built-in countries and those in the user's folder.
- **FR-019**: This feature MUST include Poland and Germany as the trial country. A test country folder with a different rear plate MUST prove that front and rear can differ; it is not shipped with the mod.
- **FR-020**: Plates MUST stay visible close up on moving vehicles and MUST NOT glow at night, as in the PoC.
- **FR-021**: The mod MUST NOT add own data to a save, and a save MUST load after the mod is removed. Accepted exception: the entry in WE's list of font replacements, which WE writes itself.
- **FR-024**: What to do before removing the mod, so that the city can be played on, MUST be stated in two places: the Paradox Mods description and the README. (Until 2026-12-28 also in the options; taken out there after it was seen in the game: too long for that place.)

### Out of Scope

- Complete plates for Germany (narrow font, all codes), the United Kingdom and Ukraine; each gets its own feature.
- Several countries at the same time in one city, as a list with weights (e.g. Poland 80 %, Ukraine 10 %, Germany 5 %, United Kingdom 5 %). Planned for later; the solution chosen in the plan must not rule it out.
- Special plates (diplomatic, military, police, electric, historic, individual).
- Separately published country packs. The format must not rule them out.
- New vehicles and new position measurements.
- Publishing on Paradox Mods.

### Key Entities

- **Plate slot**: a kind of place on a vehicle with the room it offers. One of five.
- **Vehicle position**: a vehicle, a place, tilt and slot. Knows no country.
- **Country**: code, name, format version, designs per slot, numbering.
- **Plate design**: background, size, font, text fields and their placement.
- **Number pattern**: the order of characters for one kind of plate, with a weight.
- **Code list**: codes with names and weights, defined by the country. One list can be the country's home regions.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a city that never had plates, the player sees them after choosing nothing and importing nothing (0 manual steps after subscribing).
- **SC-002**: All 72 vehicles of the PoC except MuscleCar02 and MuscleCar04 (FR-004) keep position and tilt exactly; the comparison shows 0 differences.
- **SC-003**: 100 % of the numbers made for all 65,536 seeds match a pattern of the country, for each kind of plate.
- **SC-004**: Among 1,000 vehicles with random seeds, on average fewer than 1 % share their number with another one.
- **SC-005**: In a sample of 100 vehicles, no leading digit after the regional code appears on more than 25 % of the plates.
- **SC-006**: Adding the trial country changes 0 lines of program code.
- **SC-007**: Each of at least five deliberately broken country folders gives a log entry with the right folder, file and reason, and the game starts every time.
- **SC-008**: There is no drop in game speed that can be told apart from normal variation in the same city with and without the mod.

## Assumptions

- WE 2.2.x is the target. WE 2.2.2.1225 is installed (2026-12-25), while the PoC was tested on 2.1.1.0, so the test is repeated on 2.2.x later. Planning does not wait for it. A save written with 2.2.x cannot be used with 2.1.1.0.
- WE can use templates supplied by a mod without importing them into the city (read from the code of WE 2.2.1.1225, not seen in the game). Fonts need a setting in WE that the mod makes for the player (plan, decision 1).
- WE can call a text function of another mod (read from the same code, not seen in the game).
- WE offers other mods a way to reload its layouts while a city runs (`ForceReloadLayouts`, same code, not seen in the game). Whether images and fonts can be exchanged that way is checked in the plan.
- Vehicles get their seed when they are created (`Game.dll`, read 2026-12-26), and every vehicle in a large test city has one. It stays the same when a vehicle parks and drives off again. A trailer of a private car is deleted when the car parks, so the next one has another number (game code, 1.7.0f1).
- The seed has 16 bits (`Game.dll` of 2026-12-03). The seed alone is not enough for SC-004. Measured in that city (20,600 road vehicles with trailers, 1,496 of them on the road): 3.2 % of the vehicles on the road share their seed with another one, and 0.13 % share seed and vehicle kind. For all 20,600 it is 26.8 % and 0.42 %. The number is therefore made from the seed and the vehicle's kind.
- With a home region many vehicles share one code, so the patterns for one code must allow at least 100,000 numbers to meet SC-004 (calculated for 80 % of 1,000 vehicles). Among all parked cars of a large city more equal numbers occur; this is accepted.
- 80 % is the starting value for the share of vehicles from the home region in Poland.
- The German trial uses the font GL-Nummernschild (normal width), unchanged, and a short list of codes. The narrow width and all codes belong to the later German feature.
- Making new backgrounds and layouts for a country may need the project's tools; changing patterns and codes needs only a text editor.
- Existing names in the game (`PolishLicencePlates`, `PlateSlot_*`) are replaced in this feature.
- Polish patterns follow the regulation, with the source in `SOURCES.md`. Codes need not be complete or real: a fictional city may have a fictional code. Poland gets a short, hand-picked list with rough weights, without statistics.
