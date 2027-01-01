# Contributing

You are welcome to help, on GitHub: with bug reports, vehicles, countries and code. This is a spare-time project, so an answer can take a while.

| You want to | Do this |
|---|---|
| Report a problem or suggest something | [Open an issue on GitHub](https://github.com/kosteck/CS2-RealisticLicencePlates/issues) |
| Add or correct a vehicle or a country | Send a pull request on GitHub, see [below](#add-a-vehicle-or-a-country) |
| Fix a bug or a text | Send a pull request on GitHub |
| Add a feature | Open an issue first, then follow the [Spec Kit process](#features-the-spec-kit-process) |

## Report a problem

Open an issue on GitHub with:

- the version of the game, of this mod and of Write Everywhere
- the country you chose, and for a vehicle its name and Paradox Mods ID
- a screenshot, and the file `Logs/RealisticLicencePlates.log` from `%USERPROFILE%\AppData\LocalLow\Colossal Order\Cities Skylines II`. Look through it first: it may hold the name of your Windows account

## Add a vehicle or a country

Your vehicles and countries can become part of the mod: send them as a pull request. No programming is needed, you make them in the RLP Editor, which comes with the mod (options, "Open the editor for vehicles and countries").

- **Vehicle**: add the entries of your position file to `vehicle-plate-positions/vehicle-plate-positions.json` ([guide](docs/vehicle-positions-guide.md)). Say that you saw the plates in the game, with a screenshot.
- **Country**: add its folder to `countries/` ([guide](docs/country-format-guide.md)), with a `SOURCES.md` that names source and licence of every picture, font and code list. Without a licence that allows publication it cannot be taken.

Then make the public lists and the numbers in the README anew, or a test fails ([command](docs/development-guide.md#vehicles-and-lists)). If you cannot run it, say so in the pull request.

You do not know how to make a pull request? Open an issue and attach the file or the ZIP of the editor.

## Features: the Spec Kit process

This project is developed with [Spec Kit](https://github.com/github/spec-kit) 1.5.1. A new feature, or a change of a file format, of the numbers or of how the mod behaves, goes through these steps:

1. **Issue**: say what players would gain. Wait for a yes, so that no work is lost.
2. **Specification and plan**: `spec.md` and `plan.md` in a new folder in [specs](specs), made from the templates in `.specify/templates`. They must agree with the [constitution](.specify/memory/constitution.md). Send them as a pull request of their own; code is written after they are accepted.
3. **Tasks and code**: `tasks.md`, then the code with its tests, in a second pull request.

With Claude Code, the skills `/speckit-specify`, `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-analyze` and `/speckit-implement` of this repository guide you through it. You can also write the files by hand.

Bug fixes, texts, vehicles and countries do not need this process.

## Every pull request

- One topic. Say what you tested and what you did not.
- The tests pass: see the [development guide](docs/development-guide.md).
- The program names no country, and the mod stores nothing of its own in a city. Generated files are changed through their generator. Reasons are in the [decisions](docs/decisions.md).
- Code, comments and texts are in English; commit messages follow [Conventional Commits](https://www.conventionalcommits.org/).
- No parts of the game or of other mods: no models, textures, packages or copied code.

Your contribution is published under the licence of this project ([LICENSE](LICENSE)); fonts under SIL OFL 1.1.
