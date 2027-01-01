# Feature Specification: Chirperland, a Fictional Country

**Feature Branch**: none, on the local `main` (directory `004-chirperland-fictional-country`)

**Created**: 2026-12-29

**Status**: Accepted on 2026-12-29; both layouts stay, after they were seen in the game

**Input**: User description: "One more 'country', Chirperland, with plates that are fictional on purpose and belong to no country. An element of the game's logo can take the place of the flag."

Terms as in [specification 001](../001-plate-slots-country-format-numbering/spec.md). *Emblem*: the hexagon of the logo of Cities: Skylines II, without the lettering.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Plates of no real country (Priority: P1)

A player whose city lies nowhere in particular chooses Chirperland in the options. All vehicles get light plates with dark numbers and the blue emblem between the two groups of characters.

**Why this priority**: This is the feature. All other countries of the mod are real ones.

**Independent Test**: Choose Chirperland in a running city and look at a car, a vehicle with narrow plates and a motorcycle.

**Acceptance Scenarios**:

1. **Given** the mod, **When** the player opens the list of countries, **Then** Chirperland is in it.
2. **Given** Chirperland is chosen, **When** the player looks at a car, **Then** its plates show three characters, the emblem and three characters, e.g. `A47 (emblem) 92K`, in front and at the back.
3. **Given** a vehicle with narrow plates or a motorcycle, **When** the player looks at it, **Then** it shows the same kind of plate, with `A4 (emblem) 2K` or with two rows beside the emblem.
4. **Given** any of these plates, **When** it is seen from close up, **Then** the emblem cannot be taken for a letter O or a zero.

### User Story 2 - The other design (Priority: P2)

A player chooses the second design of Chirperland: a slanted dark blue band with the emblem at the left edge.

**Why this priority**: It began as a trial for comparison. In the game both looked good.

**Independent Test**: Switch between both in the options.

**Acceptance Scenarios**:

1. **Given** the list of countries, **When** the player switches between both, **Then** both show plates of the same form; the numbers differ, because the code of the country is part of the calculation.

### Edge Cases

- The trial country `CHIRP_BAND` is still in the player's folder: the built-in one goes first, and the options report the folder as faulty. It has to be deleted.

## Requirements *(mandatory)*

- **FR-001**: The mod MUST offer the built-in countries `CHIRP`, named "Chirperland (simple)", and `CHIRP_BAND`, named "Chirperland (blue band)", each for all five places.
- **FR-002**: On `CHIRP` the emblem MUST stand between the two groups of characters, and beside the two rows on motorcycles. It MUST be clearly lower than the characters of a one-row plate (so that it does not look like an O).
- **FR-003**: The plates MUST carry no flag and no code of a country, those of `CHIRP` also no band.
- **FR-004**: Numbers MUST have the form letter, two digits, gap, two digits, letter; on narrow plates letter, digit, gap, digit, letter. They have no regions, so there is no home region in the options.
- **FR-005**: Letters that look like digits or like the emblem (B, G, I, O, Q, S) MUST NOT be used.
- **FR-006**: The characters MUST come from an own typeface with slanted corners that match the emblem, usable outside the mod like the other own fonts.
- **FR-007**: The country MUST consist of data only: no change of the program and of the country format.
- **FR-008**: `CHIRP_BAND` MUST have the same font and number patterns as `CHIRP`, and the emblem on a slanted dark blue band at the left.
- **FR-009**: The emblem MUST be replaceable in one generator, in case Paradox objects to it. (Changed on 2026-12-29; before: no publication until it is settled that Paradox allows it.)

## Success Criteria *(mandatory)*

- **SC-001**: All 65,536 seeds give numbers of the described form, on all three kinds of plates.
- **SC-002**: No character is squeezed on any plate.
- **SC-003**: In the game the plates are recognised as neither Polish, German, British nor Ukrainian, and the emblem as that of the game.

## Decisions (2026-12-29)

| Question | Decision | Rejected |
|---|---|---|
| Emblem | Hexagon of the game's logo | Own hexagon with towers |
| Layout | Both: emblem between the characters, and slanted band at the left | Dark plate with a skyline |
| Names | "Chirperland (simple)", "Chirperland (blue band)" | "(v1)" and "(v2)": v2 would look like the better one |
| Size of the emblem | A little smaller than in the draft (78 mm of 114 mm) | - |

## Assumptions

- The rules of Paradox for mods were not found on 2026-12-29: the pages of the mod policy gave error 404, and the user agreement speaks of mods but not of logos. The emblem is published without an express permission (decision of 2026-12-29).
- About 32,000 different numbers are enough for narrow plates: few vehicles have them, and doubles do no harm.
