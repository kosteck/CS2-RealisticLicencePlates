# Feature Specification: Plates of the United States

**Feature Branch**: none yet (directory `006-usa-state-plates`)

**Created**: 2027-01-01

**Status**: Accepted on 2027-01-01, split into two releases the same day, see [Decisions](#decisions-2027-01-01)

**Input**: User description: "Next specification for the next version: plates of the USA"

**Releases**: the first one brings California (user story 1), the second one Texas, New York, Florida and the trial of an own state (user stories 2 and 3). A requirement about "the states" counts in each release for the states it brings.

Terms as in [specification 001](../001-plate-slots-country-format-numbering/spec.md). A *country* is a data folder of the mod; here each state is one. *Own plate*: a plate that is part of a vehicle's model, under ours.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A city in California (Priority: P1, first release)

A player with a North American city chooses "USA – California" in the options. All vehicles get plates of the American size, white with dark blue characters and the name of the state in red, in front and at the back.

**Why this priority**: It brings everything that is new: the American size, the shared typeface and the first state. It is useful alone.

**Independent Test**: Choose California in a running city and look at a car of the game, an American car from a mod, a muscle car, a truck and a motorcycle.

**Acceptance Scenarios**:

1. **Given** the mod, **When** the player opens the list of countries, **Then** "USA – California" is in it.
2. **Given** California is chosen, **When** the player looks at a car, **Then** front and rear show the same number on a plate of 305 x 152 mm.
3. **Given** many vehicles, **When** the player compares them, **Then** most numbers have the older form `1ABC234` and some the form `123ABC4`, issued since 2026.
4. **Given** a motorcycle, **When** the player looks at it, **Then** it has the small American plate (178 x 102 mm) with a number of its own form.
5. **Given** a running city with plates of another country, **When** the player switches to California and back, **Then** the plates change without a restart, and the old numbers return.

### User Story 2 - Texas, New York and Florida (Priority: P2, second release)

A player chooses one of three more states. Each can be told from the others at a glance, by colours, name and drawing.

**Why this priority**: American plates are known for the differences between the states. It builds on the size and typeface of story 1.

**Independent Test**: Switch between the four states in the options and compare the same vehicles.

**Acceptance Scenarios**:

1. **Given** Texas is chosen, **When** the player looks at a car, **Then** the plate is white with black characters, and the outline of the state stands between letters and digits.
2. **Given** New York is chosen, **When** the player looks at a car, **Then** the plate is white with dark blue characters, stripes in blue and gold, and the word "EXCELSIOR" at the bottom.
3. **Given** Florida is chosen, **When** the player looks at a car, **Then** the plate at the back is white with green characters and an orange in the middle, and there is no plate of ours in front.

### User Story 3 - A state of one's own (Priority: P3, second release)

An author wants a state the mod does not have. They open one of the states in the RLP Editor, change pictures and patterns, and download their own folder.

**Why this priority**: There are 50 states, and the mod brings at most four. It needs no new function, only good examples and a correct guide.

**Independent Test**: Make a fifth state from California in the editor and load it in the game.

**Acceptance Scenarios**:

1. **Given** the RLP Editor, **When** the author opens California, **Then** the plates show in their true proportions, without errors.
2. **Given** the guide for countries, **When** the author looks for the size of American plates, **Then** it names them and says what to expect on vehicles with long own plates.

### Edge Cases

- **Long own plates**: 106 of the 337 entries with places of their own belong to models whose own plate was measured wider than 400 mm, usually about 520 mm. It stays visible beside ours, about 11 cm on each side, e.g. Golf '21 and Octavia. This is accepted and named in the description.
- **Higher than the room**: the places are made for plates up to 114 mm high. American ones reach 19 mm further up and down. The body of some vehicles hides up to 17 mm at the upper and 15 mm at the lower edge, so nothing but blank border may be there. Where a plate goes into the body or covers a light, the vehicle is listed. Its place is changed only after separate approval, because it counts for all countries.
- **Vehicles with narrow plates** get the same plate as all others: 305 mm is the width of their room.
- **Florida, front**: models with an own plate in front keep showing it.
- **A player's folder with the same code** (e.g. `US_CA`): the built-in state goes first and the options report the folder, as for every country.

## Requirements *(mandatory)*

### Functional Requirements

**States**

- **FR-001**: The mod MUST offer four more built-in countries:

  | Code | Name in the options | Front plate | Release |
  |---|---|---|---|
  | `US_CA` | USA – California | yes | first |
  | `US_FL` | USA – Florida | no | second |
  | `US_NY` | USA – New York | yes | second |
  | `US_TX` | USA – Texas | yes | second |

  The names MUST be translated like those of the other countries, and always begin with "USA", so that the states stand together in the list.
- **FR-002**: The states MUST consist of data only: no change of the program and of the country format.
- **FR-003**: Numbers, pictures and places of the existing countries MUST NOT change. The default country stays the same.

**Plates**

- **FR-004**: Plates of cars, trucks and buses MUST be 305 x 152 mm, those of motorcycles 178 x 102 mm.
- **FR-005**: Long and narrow places MUST use the same plate.
- **FR-006**: Each plate MUST show the name of its state, and the colours and the main drawing of the current general issue, in simplified form:

  | State | Plate |
  |---|---|
  | California | white, dark blue characters, name in red at the top, `dmv.ca.gov` at the bottom |
  | Texas | white, black characters, star, outline of the state between letters and digits, "The Lone Star State" |
  | New York | white, dark blue characters, name at the top, blue and gold stripes, outline of the state between letters and digits, "EXCELSIOR" at the bottom; without waterfall and skyline ([research R2](research.md)) |
  | Florida | white, green characters, name at the top, orange with blossom in the middle |

  On motorcycles the name of the state and the colours are enough.

  On plates of cars, lettering and drawings MUST keep a margin from the upper and lower edge, as wide as the strip the body of a vehicle can hide: 17 and 15 mm as far as measured ([research R3](research.md)).
- **FR-007**: A drawing between the characters MUST NOT be taken for a character from close up.
- **FR-008**: Plates MUST have no validation stickers, as in all countries of the mod.
- **FR-009**: The four states MUST share one typeface that looks like the characters of American plates. The small differences between the states are left out.

**Numbers**

- **FR-010**: Numbers MUST follow the forms of the current general issue, and in California and Florida also the form just before it, which most vehicles still have. `A` stands for a letter and `1` for a digit:

  | State | Cars | Motorcycles |
  |---|---|---|
  | California | `1AAA111` (most), `111AAA1` (since 2026) | `11A1111` |
  | Texas | `AAA-1111` | `A1111A` |
  | New York | `AAA-1111` | `11AA11` |
  | Florida | `AAA A11` (most), `AAA 111` (since 2026) | `MAAA11`, `SAAA11`, `11FIAA` |

  Sources, details and what is a guess: [research R1](research.md). (Settled on 2027-01-01; before, the forms of Florida and the motorcycles of Texas were open.)
- **FR-011**: Letters a state does not use MUST NOT appear, as far as a source names them. Offensive combinations MUST be left out, as for the other countries.
- **FR-012**: Trucks, buses, taxis and service vehicles MUST get numbers like cars.
- **FR-013**: The states MUST have no home region: their numbers do not say where a vehicle comes from.

**Sources and documents**

- **FR-014**: All drawings and the typeface MUST be made by the project, by generators. No picture, font file or tracing of a state's artwork may be used.
- **FR-015**: Before publication, which includes a push to the public repository, each state MUST have a written finding on whether its design may be shown in a simplified drawing of our own (copyright, trade mark, state law). A state without an acceptable finding is left out or gets a simpler drawing. The other states do not wait for it.
- **FR-016**: The guide for countries, the public lists, README and description MUST name the states, the American size, and the limit on vehicles with long own plates.

**Check of the vehicles**

- **FR-017**: All vehicles with curated places MUST be checked with the American size without the game. The result MUST be a list of vehicles whose plate goes into the body, covers a light or hangs in the air. Lights are looked for on pictures. All states have the same size, so one check counts for all.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All 65,536 seeds give numbers of the described forms, for each state and each kind of plate.
- **SC-002**: No character is squeezed on any plate.
- **SC-003**: Among 1,000 vehicles with random seeds, on average fewer than 1 % share their number with another one, as in specification 001.
- **SC-004**: A comparison before and after shows 0 differences in the numbers of the six existing countries.
- **SC-005**: Shown four pictures of plates without the name of the state, a viewer assigns all four correctly with the descriptions of FR-006 at hand.
- **SC-006**: On the vehicles of the game and the American models of mods, no plate covers a light or stands out beyond the edge of the body; exceptions are listed and approved one by one.
- **SC-007**: In the game, the state can be read from the plate of a parked car at the closest view.

## Decisions (2027-01-01)

| Question | Decision | Reason | Not chosen |
|---|---|---|---|
| How the states come into the mod | Each state is a country of its own | No change of program and format; authors can add states | One country with several states (new format and code); one made-up plate for the whole USA |
| States of this specification | California, Texas, New York, Florida | The four with the most people, easy to recognise; Florida also shows plates only at the back | About ten states |
| Releases | California alone first, the other three states and the trial of an own state in a second release | Fastest and simplest way to players; no outlines, no question about a country without front plates, one finding on rights | All four states in one release |
| Vehicles with long own plates | Accept what stays visible at the sides | Keeps the true size | Dark base of 520 mm under every American plate; no plates on these vehicles |
| Places where the body hides a strip of the higher plate (65 of 609) | No place is moved; lettering and drawings keep 17 mm from the upper and 15 mm from the lower edge | Only blank border is hidden, and the plates of other countries stay where they are | Moving 49 places up or down, or 41 outwards, for all countries |

## Out of Scope

- Vehicles of several states or countries in one city. This is planned as a specification of its own. The plate is already chosen for each vehicle, so the states can be used there unchanged.
- Further states, the District of Columbia and the territories; special, personal, commercial and government plates.
- New or changed places on vehicles.

## Assumptions

- The sizes are the usual ones (12 x 6 and 7 x 4 inches). Motorcycle plates differ a little between states; this is left out.
- A first trial without the game on 2027-01-01 put a plate of 305 x 152 mm on 22 cars, vans, trucks and buses and one of 178 x 102 mm on two motorcycles. On most of them it looks right. The pictures are flat: they do not show whether a plate goes into the body (FR-017). A second trial found 65 such places ([research R3](research.md)).
- The mod accepts plates of this size already; the guide calls them larger than the room. Not yet seen in the game.
- The share of the two Californian forms is a guess. The new form began in 2026, so about one vehicle in ten is assumed to have it.
- California, New York and Texas require front plates, Florida does not (Wikipedia, read 2027-01-01).
- Version 1.0.1 carries California (decided on 2027-01-02); a later one, not fixed yet, the rest.

## Sources

Read on 2027-01-01, partly in summary; see also [research.md](research.md):

- English Wikipedia: [designs and serial formats](https://en.wikipedia.org/wiki/United_States_license_plate_designs_and_serial_formats), and the articles on the plates of [California](https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_California), [Texas](https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Texas), [New York](https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_New_York) and [Florida](https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Florida)
- Change of the Californian form in 2026: [Press Democrat, 2026-09-10](https://www.pressdemocrat.com/2026/09/10/california-license-plate-numbers/)
- Texas DMV, [general-issue plates](https://www.txdmv.gov/motorists/license-plates) and [specifications](https://prod-origin.txdmv.gov/sites/default/files/body-files/License_Plate_Specifications.pdf). Florida, seen in search results only: [advisory on the new design, 2026](https://www.flhsmv.gov/pdf/bulletins/2026/RSTL%2026-002%20Shipping%20Regular%20Graphic%20New%20Design%20Florida%20License%20Plates.pdf)
