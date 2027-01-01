# Decisions

The decisions that explain why the code and the data look as they do. Newer ones replace older ones; only the current state is listed. Details are in the [specifications](../specs).

## Structure

| Decision | Reason | Not chosen | Date |
|---|---|---|---|
| One mod holds all countries as data folders; the program names no country | A new country needs no programming and no build | A mod for each country (every vehicle position copied, two plates on one car when two are on); an engine with separate country packs (versions to keep in step; stays possible, the format has a version number) | 2026-12-25 |
| Three layers: vehicle positions, look of the plate, number | They meet only at five slots (`Front`, `Rear`, `NarrowFront`, `NarrowRear`, `Motorcycle`), so each can change alone | - | 2026-12-23 |
| The country sets the size of the plate, the slot only the room | Plate sizes differ between countries | Fixed sizes | 2026-12-25 |
| Nothing of our own is stored in a city | The mod can be removed at any time | - | 2026-12-26 |
| Plates have to look right in the game, not follow a regulation to the letter | Some vehicles have little room | - | 2026-12-25 |

## Numbers and countries

| Decision | Reason | Not chosen | Date |
|---|---|---|---|
| The number is calculated from the vehicle's random seed, its prefab name, the country and the home region | Same vehicle, same number, without storing it. The seed alone gives too many equal numbers | Serial number of the mod Addresses & Names: most plates start with the same digits | 2026-12-26 |
| A home region most vehicles come from is an option of each country's data | The program knows only "code list" and "home region" | - | 2026-12-26 |
| Codes and weights are a hand-picked selection, weights are guesses | Hardly visible in the game | Complete lists with statistics | 2026-12-26 |
| One country for all vehicles | First version. A mix of countries the player picks may follow | - | 2026-12-26 |
| No validation stickers and seals | Hardly visible; their place depends on the characters | Drawn into the background | 2026-12-23 |
| British plates: white in front, yellow at the back, no side band; narrow plates show short older numbers | The current format does not fit narrow plates | - | 2026-12-28 |
| Chirperland, the fictional country, has two designs and carries the hexagon of the game's logo | Recognisable at once. The emblem is not under our licence and can be replaced in one generator ([specification 004](../specs/004-chirperland-fictional-country/spec.md)) | An emblem of our own; a dark plate | 2026-12-29 |
| Each state of the USA is a country of its own; California comes first, then Texas, New York and Florida ([specification 006](../specs/006-usa-state-plates/spec.md)) | No change of program and format. Vehicles of several states in one city may follow with the mix of countries | One country with several states; one made-up plate for the whole USA | 2027-01-01 |
| Plates higher than the room of a place keep a blank margin; the places are not moved for them. American plates: 17 mm at the upper edge, 14 mm at the lower one | A place counts for all countries, and moving it would uncover the plates of some models | Moving the places for the sake of one size | 2027-01-01 |
| A background without a surface picture gets a neutral one from the page | Write Everywhere would fill in zeros | - | 2026-12-29 |

## Vehicles

| Decision | Reason | Not chosen | Date |
|---|---|---|---|
| Positions come from one curated file and from files of the player in the same format; the player's entry wins | Nobody can look after all vehicle mods | Only curated ones; finding plates automatically in the game (too often wrong) | 2026-12-28 |
| The prop `Prop_` + name follows its vehicle by a rule, an own entry comes first. Other ready-made props need an entry | The mod Find It makes these props with the same model | A second rule for other names, which are irregular | 2026-12-28 |
| Long plates wherever they look right, reduced ones on as few models as possible | Long plates are the usual ones | - | 2026-12-26 |
| A plate can be turned sideways (`turnRightDegrees`) | Plates beside the middle of a rounded bumper | - | 2026-12-29 |
| Every place is checked on the textured model | Plates painted on a texture do not show on the shape alone; estimates were wrong by up to 37 cm | - | 2026-12-29 |

## Working with Write Everywhere

| Decision | Reason | Not chosen | Date |
|---|---|---|---|
| The mod writes the layout files of Write Everywhere (WE) itself from its data | Authors of countries never see WE's format, and a faulty country cannot break the others | Ready WE files | 2026-12-26 |
| WE is called through reflection | Its bridge consists of plain static methods, so no dependency is needed | Harmony | 2026-12-26 |
| The mod sets the fonts in WE for the player. WE writes a short entry into the save | Otherwise each city needs a step by hand. It is the only trace in a save and does no harm | Import by hand; a patch in WE; characters as pictures (about 8 times as many objects) | 2026-12-26 |
| The mod waits for WE instead of looking for it once | The game loads local mods first and those of the playset later | - | 2026-12-28 |
| Images, layouts and fonts are handed to WE one by one; a failure is logged, shown in the options and does not stop the others | A file held by another program at the start took away all plates until a restart | Trying again by itself (the options say to restart, and reloading the country files helps too) | 2027-01-01 |
| Layouts of vehicles that are not in the game are left out; props made later are added to WE directly | Saves WE a long read after each city load | One automatic reload of all layouts | 2026-12-29 |
| Reloading country files makes WE read all layouts only if that is needed | In a large playset this takes up to a minute without plates | - | 2026-12-29 |

## RLP Editor

The page for countries and vehicles, `country-and-vehicle-editor-page/`.

| Decision | Reason | Not chosen | Date |
|---|---|---|---|
| It is called "RLP Editor" (Realistic Licence Plates Editor) in README and guides; the button in the options keeps its text | "The page" alone is not clear, and the mod is configured in its options, not there | "Config Page", "Config Tool" | 2027-01-01 |
| One HTML file, no server, no connections; it comes with the mod and opens from the options | Works offline and always fits the installed version | Only GitHub Pages | 2026-12-30 |
| One page with the parts "Countries" and "Vehicles" | One design, and the plates of all countries at hand | Two pages | 2026-12-30 |
| Players place plates on a 3D model with textures | The place can be seen | Sliders in the game; a form without the model | 2026-12-29 |
| JavaScript is the only code that reads and measures vehicle models; the project's tools use it through Node.js | No logic kept twice | A second version in Python | 2026-12-30 |
| The checks exist in C# and JavaScript and are held together by shared examples in `tests/` | The page has to come to the same verdict as the mod | - | 2026-12-28 |
| The position file is downloaded and copied by hand | The browser needs no right to write | Saving straight into the player's folder (may follow) | 2026-12-30 |

## Dependencies

| What | Version, release date | Used for |
|---|---|---|
| Newtonsoft.Json | 13.0.2, 2022-11-24 | the version the game supplies; from NuGet for the tests |
| xunit.v3 | 4.0.4, 2026-12-04 | tests of the mod |
| fzstd | 0.1.1, 2024-03-15 | in the page: unpacks zstd, which browsers cannot |
| meshoptimizer, decoder only | 1.3.0, 2026-09-25 | in the page: unpacks the game's models |
| esbuild | 0.28.2, 2026-08-08 | build of the page only |

## Fonts and licences

| Decision | Reason | Date |
|---|---|---|
| Own fonts for Poland, the United Kingdom and Chirperland, under SIL OFL 1.1 and usable outside the mod | No fitting font with a confirmed free licence was found | 2026-12-23 to 29 |
| Germany and Ukraine use fonts of others, unchanged | Free licences, see the `SOURCES.md` of each country | 2026-12-26 to 28 |
| MIT License for our code and data, with the exceptions named in [LICENSE](../LICENSE) | Others may use and change it | 2026-12-30 |
