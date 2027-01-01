# Research: Plates of the United States

**Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

"State source" means a page or document of the state itself. Wikipedia pages were read on 2027-01-01; parts of them only in summary, which is said where it matters. Nothing here was seen in the game.

## R1. Number forms

**Decision**: `A` is a letter, `1` a digit. Shares are guesses.

| State | Kind | Form | Share | Details | Source |
|---|---|---|---|---|---|
| California | cars | `1AAA111` | 90 % | first digit 4 to 9 (a guess: older plates are left out); I, O, Q only as the second letter | Wikipedia; the change of 2026: [Press Democrat, 2026-09-10](https://www.pressdemocrat.com/2026/09/10/california-license-plate-numbers/) |
| | | `111AAA1` | 10 % | since 2026; reached `260CLY1` on 2026-12-28, so the first letter is A to C and the last digit 1 | Wikipedia |
| | motorcycles | `11A1111` | all | 11 to 27 in front; reached `27N4275` on 2026-10-12 | Wikipedia. `1A1111` is the older series, used up in 1986-87 |
| Texas | cars | `AAA-1111` | all | no vowels, no Q; reached `YYL-3217` (read in summary only) | **State source**: TxDMV, License Plate Specifications 1.5 (August 2016), page 3; letters: Wikipedia |
| | motorcycles | `A1111A` | all | no outline between the characters | **State source**, same page |
| New York | cars | `AAA-1111` | all | first letter K to M (`KDA-1000` to `MLJ-2003`); no I, O, Q; digits from 1000 | Wikipedia |
| | motorcycles | `11AA11` | all | began at `10RA00`; first letter R to Z is a guess | Wikipedia |
| Florida | cars | `AAA A11` | 90 % | 2009 to 2025; no O | Wikipedia |
| | | `AAA 111` | 10 % | design of 2026, `XAA 000` to `XVZ 999` | Wikipedia; the state confirms the new design, not the form |
| | motorcycles | `MAAA11` | 60 % | fixed M, since 2016 | Wikipedia |
| | | `SAAA11` | 30 % | fixed S, since 2024 | Wikipedia |
| | | `11FIAA` | 10 % | since 2025; that F and I are fixed is concluded from `12FICD` and the highest number `99FIFZ` | Wikipedia |

**Rationale**:

- **Texas** is settled. The sentence about six characters on the state's page belongs to the design before 2009, not to the current one.
- **Florida** contradicted itself only in summaries. The table of the article on Florida, read in full, gives `ABC 123` to the design of 2026 and `ABC D12` to the years before. The state's [advisory](https://www.flhsmv.gov/pdf/bulletins/2026/RSTL%2026-002%20Shipping%20Regular%20Graphic%20New%20Design%20Florida%20License%20Plates.pdf) says that old plates are used up first, so most vehicles still have the older form. Both forms appear on one design here, because the format has one design for each place. It was seen in search results only, the page refuses automatic reading.
- **Enough numbers** (SC-003, calculated): the forms with the largest share give 1.5 to 80 million numbers. The newer ones with 10 % give fewer: 1.8 million in California, 525,000 for cars and 62,000 for motorcycles in Florida. Even for these motorcycles, the worst case, the form adds only about 0.05 % of vehicles with a shared number. More comes from the numbering itself, in every country: vehicles of one model with the same seed have the same number. Of 1,000 vehicles with random seeds that is about 1.5 % if all are one model, 0.4 % with the four motorcycles of the curated list, and 0.07 % with the 20 models of the existing test (simulated 2027-01-01).

**Alternatives considered**: the forms of trucks, buses and trailers in Texas (`123-ABCD`, `A12-123`, `12A-ABC`), against FR-012; only the newest form of each state, which would look too new.

## R2. Rights to the designs

This is a summary of sources for the maintainer's decision, not legal advice. No state was asked.

| State | Copyright in works of the state | Claim on the plate found | Law on imitation |
|---|---|---|---|
| California | Works of state bodies are public records without copyright; the bodies that may claim one are listed, the DMV is not among them ([Commons](https://commons.wikimedia.org/wiki/Template:PD-CAGov)) | none | Vehicle Code 4463: forged plates, with intent to defraud |
| Texas | counted among the states whose works can be protected (Commons) | none. The state has "sole control" over design and typeface of plates it issues (Transportation Code 504.005) | 504.945: fictitious plates on a vehicle |
| New York | courts: works of the state are subject to copyright ([Wikipedia](https://en.wikipedia.org/wiki/Copyright_status_of_works_by_subnational_governments_of_the_United_States)) | none | **Vehicle and Traffic Law [402-A](https://www.nysenate.gov/legislation/laws/VAT/402-A)**: no manufacture or sale of a decorative or facsimile plate "identical with" the state's in size, shape, colour and design; civil penalty up to $500 for each violation |
| Florida | public records without copyright, with listed exceptions; the DMV is not among them ([Commons](https://commons.wikimedia.org/wiki/Template:PD-FLGov)) | none | Statutes 320.26: no counterfeiting of plates; no intent is named |

None of the laws read mentions pictures, games or software. All speak of plates as objects.

The U.S. Copyright Office says that names, short phrases, mottos, internet addresses, typefaces, lettering and familiar symbols such as a star are not protected, but a larger design made of them can be ([Circular 33](https://www.copyright.gov/circs/circ33.pdf)). Trade mark law is separate. No register of trade marks was searched.

**Decision**: all four states can be drawn, with these rules:

1. Only names, mottos, colours, outlines of states and simple symbols. They are not protected by themselves or are facts.
2. **New York without waterfall, mountains, skyline and lighthouse.** They are the protectable part of the design, in the state with the strictest position. Without them the plate is also not identical in design (402-A).
3. All plates differ on purpose: our own typeface, simplified drawings, no stickers, seals, security marks or bolt holes.
4. The orange of Florida is our own drawing, not made after the state's picture.
5. `SOURCES.md` of each state says that the drawing is not official and not approved by the state.

**What is left**: a small risk, highest for New York. Each state is a folder of its own and can be taken out without touching the others. The maintainer accepts the finding for each state before publication (FR-015).

**Alternatives considered**: asking the states (slow, answer uncertain; can still be done for New York); New York left out.

## R3. Size on the vehicles

**Finding** (trial without the game, 2027-01-01, with the editor's check `checkPlace`): of 609 curated places, the body comes out through the American plate by more than the 6 mm the mod leaves in front in **65 places on 60 vehicles**, 19 of them vehicles of the game. With today's sizes these places are fine. In most of them only the outermost row of the check is hit, so a strip at the upper or lower edge is hidden. Two props could not be checked because their mod no longer has them.

| Body in front of the plate | Places |
|---|---|
| 6 to 10 mm | 13 |
| 10 to 16 mm | 28 |
| 16 to 26 mm | 6 |
| more than 26 mm | 18 |

The flat pictures made for the specification did not show this. The check knows neither lights nor looks; for those, pictures are needed.

**What is hidden** (measured on pictures with depth, 2027-01-01): at most **17 mm at the upper edge and 14 mm at the lower one**, in all 65 places. In 43 of them it is 10 mm or less. The characters of the number begin 47 mm below the upper edge and are never touched. Measured only in the 65 places that `checkPlace` reported: it looks at 9 rows about 18 mm apart and leaves out the outer 5 mm, so a narrow strip elsewhere could be missed. The command of the project measures the strip closely in all places and confirms or corrects the margin.

**Measured closely** with the command of the project (2027-01-01): 617 places on 339 vehicles, rows 1 mm apart.

- All 65 places of the trial are confirmed. In 84 more the body hides a strip that the trial could not see or that was there with the usual plate; nearly all are narrow.
- At the lower edge 15 mm instead of 14 (`NA_Ambulance01`, front). The margin is corrected to 15 mm.
- One place goes beyond the margin: `Ferrari LaFerrari` (157188), rear, 26 mm at the upper edge in the middle of the plate. The trial left it out because the body hides 7 mm of the usual plate there too.
- Not measured: 71 props without a vehicle of their own in the mods; they use the places of their vehicles.

**Decision** (2027-01-01): no place is moved. The American plates keep their lettering and drawings at least 17 mm from the upper and 15 mm from the lower edge. Then only blank border is hidden, on every vehicle but the one named above. The check becomes a command of the project (FR-017), so that new vehicles are covered too.

**Ways of moving the plates that were tried**:

| Way | Solves | Why not |
|---|---|---|
| Up or down by 1 to 12 mm | 49 of 65 | the long plates of all other countries move too. In 24 places they cover the plate of the model, and a strip of it up to 5 mm higher would show. The hidden part often only becomes smaller |
| Outwards by 1 to 10 mm | 41 of 65 | long plates stay at their height but lie further from the body; not needed if only border is hidden |

**Alternatives considered**:

| Alternative | Result |
|---|---|
| Smaller American plate, 114 mm high | 229 mm wide: wrong size everywhere, for the sake of a tenth of the places |
| Places of their own for each size | new format and code, against FR-002 |
| Drawing American plates further out | the distance is part of the vehicle layout, which knows no country; they would hang in the air on all other vehicles |

## R4. Typeface

**Decision**: one own font, `AmericanLicencePlate`, for cars and motorcycles, made by a generator like the other three. Characters 25.4 x 65.1 mm, 9.5 mm apart: the sizes of the Texas specification. All characters, also `1` and `I`, have the same width, so groups always stay centred. It holds A-Z, digits, space, the period and the small "j" that Write Everywhere needs.

Seven characters with the outline take about 270 of 305 mm, so nothing is squeezed.

**Rationale**: the typeface of Texas (3M) is not ours to use, and its name or shapes are not copied. Differences between the states are left out (FR-009).

**Alternatives considered**: reusing the font of Chirperland (slanted corners, clearly fictional); free fonts of American plates (licences not checked; our own is usable outside the mod).

## R5. Lettering and drawings in the background

| Element | How |
|---|---|
| "TEXAS", "THE LONE STAR STATE", "NEW YORK", "EXCELSIOR", "FLORIDA", "dmv.ca.gov" | own plate font, in small; "dmv.ca.gov" needs small letters, which are added to the font's generator only for the picture |
| "California" in red script | a free script font, unchanged, used only to draw the picture. Candidate: Kaushan Script, SIL OFL 1.1 (licence text read 2027-01-01, look not compared yet). It lies with its licence beside the generator, not in the mod |
| Outlines of Texas, New York and Florida | own polygons with few points, after Natural Earth or the maps of the U.S. Census Bureau; the licence is checked and recorded when they are made |
| Star, stripes, orange with blossom | own drawing |

## R6. What the program does with these countries

Read in the code on 2027-01-01; no change is needed:

- Format 1 accepts plates up to 2000 mm. The editor shows a **hint**, not a mistake, for plates larger than the room. It is true here and stays; the guide explains it.
- The list in the options follows the names of the folders, so `US_…` stand together at the end.
- A country without `Front` gets an empty template name. Research R2 of specification 001 expects "no plate" from it. **No record was found that this was seen in the game**, and Florida is the first built-in country with it. The case to watch: switching from Poland to Florida must take the front plates away.
- Write Everywhere reads one template per frame: 18 more templates take about 0.5 s once at the start (estimate from 29 ms per file, measured 2026-12-29).
- The drawing between the groups works as in Chirperland: `row1` and `row2` on one line, seen in the game on 2026-12-29.
