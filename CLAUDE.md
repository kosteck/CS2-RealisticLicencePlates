# CS2 Realistic Licence Plates

Guidance for Claude Code and other helpers. People start with [README.md](README.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

Realistic number plates for vehicles in Cities: Skylines II, drawn by Write Everywhere (WE, Paradox Mods 92908). On Paradox Mods: 175678.

## Architecture

Three independent layers in one mod. They meet only at slot names and at one text function.

| Layer | Knows | Does not know |
|---|---|---|
| 1. Positions (`vehicle-plate-positions/`) | prefab, front/rear, position, tilt, kind of plate | country, plate look, number |
| 2. Plate look (`countries/*/country.json`, images, fonts) | background, font, text placement per slot | which vehicle carries it |
| 3. Numbering (`countries/*/country.json`, `codes/`) | area codes, patterns, weights | vehicles |

Slots: `Front`, `Rear`, `NarrowFront`, `NarrowRear`, `Motorcycle`. The country sets the size of the plate.

| Folder | Content |
|---|---|
| `src/RealisticLicencePlates.Core` | reading and checking of countries and positions, numbers, files for WE; no game types, compiled into mod and tests |
| `src/RealisticLicencePlates` | the mod: start, options, connection to WE |
| `country-and-vehicle-editor-page` | the RLP Editor, one HTML page for making countries and placing plates; its `src/vehicle-models` is the only code that reads vehicle models |
| `plate-templates`, `fonts` | generators of images and fonts |
| `tools` | measuring vehicles, pictures, public lists |
| `specs` | specifications (Spec Kit 1.5.1); `docs/decisions.md` has the decisions |

## Rules

- New features and changes of a format or of behaviour follow Spec Kit: specify, clarify, plan, tasks, analyze, implement. Small fixes, vehicles and countries do not need it ([CONTRIBUTING.md](CONTRIBUTING.md)).
- The [constitution](.specify/memory/constitution.md) comes first. The program names no country; the mod stores nothing of its own in a city.
- Generated files: edit the generator, never the output.
- Rules that exist in C# and JavaScript (countries, positions, numbers) are held together by `tests/shared-country-examples/` and `tests/shared-vehicle-position-examples/`: a change to one side needs an example there. After a change to a country's data the checksums have to be made anew.
- WE is not ours: name its version and the date with every finding about it. Files written by WE 2.2.x cannot be read by 2.1.1.0.
- Building is not installing. Never build with `-p:DeployToGame=true` or copy into the game's folders without being asked. Copy only while the game is closed.
- Never publish (Paradox Mods, releases, pushes) without being asked. Later versions: `PublishNewVersion`, never `PublishNewMod` ([guide](docs/cs2-rlp-how-to-publish-on-paradox-mods.md)).
- Everything here is public: no names of people, paths of a computer, private notes or parts of other mods. Code, comments, commits and documents are in English.
- New decisions that matter for the code go into `docs/decisions.md`, with date and reason.

## Commands

Build, tests and generators: @docs/development-guide.md
