# Realistic Licence Plates

A mod for Cities: Skylines II that gives vehicles realistic licence plates.

- Plates on about 390 vehicles, each version counted: 61 of the game and the rest from 152 mods. Front and rear; trailers and two-wheelers have one at the back. The props the mod Find It makes of them have plates too. See the [list of vehicles](docs/supported-vehicles.md).
- Every vehicle has its own number, made by the rules of the chosen country. It stays the same after saving and loading, and nothing is stored in the city.
- Countries: Poland, Germany, the United Kingdom, Ukraine, California (USA) and the fictional Chirperland (two designs). See the [list of countries](docs/supported-countries.md).
- The plates of California have the American size, 305 x 152 mm. Models with a long plate of their own, mostly European ones, still show it at both sides.
- In the options you choose the country and, where there is one, the home region that most vehicles come from. Both take effect in the running city.
- You can add more vehicles and your own country without programming, in the **RLP Editor** (Realistic Licence Plates Editor). Changes can be reloaded in the running city; after a change to vehicles this can take a minute or more.

Published on Paradox Mods: [Realistic Licence Plates (WE Module)](https://mods.paradoxplaza.com/mods/175678/Windows).

## Requirements

- [Write Everywhere](https://mods.paradoxplaza.com/mods/92908/Windows), which draws the plates. There is nothing to import into a city.
- No other mod that puts plates on the same vehicles, such as ["Road vehicle plate positions \[WE Module\]"](https://mods.paradoxplaza.com/mods/95683/Windows), or they will both show their own plates at the same time.

## RLP Editor

A tool that comes with the mod. Press "Open the editor for vehicles and countries" in the options of the mod: it opens in your browser, works offline and sends nothing anywhere.

- **Vehicles**: place plates on a vehicle shown in 3D ([guide](docs/vehicle-positions-guide.md))
- **Countries**: make the plates and numbers of a country, with a live preview ([guide](docs/country-format-guide.md))

Both can also be done by hand in a text editor; the guides explain how.

## Known problems

The game can freeze for good, without a message, when very many things with texts, pictures or plates drawn by Write Everywhere are in view at once. The cause is in Write Everywhere (seen with version 2.2.1227.0), and a [correction has been proposed](https://github.com/klyte45/CS2-WriteEverywhere/pull/5) to its author. This mod gives plates to most vehicles, so it can make the freeze more likely. Until the correction is out, save often and avoid wide views of very heavy traffic.

## Before you remove this mod

<!-- The same text is in the description of the mod on Paradox Mods. -->
You can remove this mod at any time. Keep a copy of your save, turn the mod off, load the city and save it. The plates disappear, nothing else changes. Write Everywhere keeps a tiny unused entry in the save; it does no harm.

Do you want to remove Write Everywhere too? Remove this mod first, then follow the advice of Write Everywhere.

## Contribute

Bug reports, vehicles, countries and code are welcome on GitHub: see [CONTRIBUTING.md](CONTRIBUTING.md).

The project is developed with [Spec Kit](https://github.com/github/spec-kit) 1.5.1: each feature has a specification, a plan and tasks.

| Looking for | Here |
|---|---|
| Build, tests, all commands | [docs/development-guide.md](docs/development-guide.md) |
| Specifications | [specs](specs) |
| Principles of the project | [constitution](.specify/memory/constitution.md) |
| Decisions and their reasons | [docs/decisions.md](docs/decisions.md) |
| Sources and licences of data, pictures and fonts | [SOURCES.md](SOURCES.md) |

## Licence

[MIT](LICENSE) for our own code and data. Not covered are the emblem on the plates of Chirperland, which is a mark of its owners, the fonts and the software of others; the [licence file](LICENSE) lists them.

Made with the help of Claude Code.

This is an unofficial mod, not made or endorsed by Paradox Interactive or Colossal Order.
