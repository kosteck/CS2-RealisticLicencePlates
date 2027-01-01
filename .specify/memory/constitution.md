# Realistic Licence Plates Constitution

WE means Write Everywhere, the mod that draws the plates. A *save* is a
`.cok` file on disk. A *city* is what runs in the game after a save is loaded; it reaches a file only
when the game is saved, to the same save or to a new one.

## Core Principles

### I. Three layers, countries are data

- Positions, plate look and numbering are separate layers. Positions MUST NOT name a country, and
  a country MUST NOT name a vehicle.
- Everything specific to a country (images, fonts, layouts, number patterns, regional codes) MUST be
  in its data folder. Program code MUST NOT contain the name or a special case of any country.
- Adding a country MUST NOT need a change or a new build of the program code.
- The country format MUST carry a version number. A change that breaks existing country folders
  needs a new format version and the maintainer's approval.

Rationale: one mod serves all countries, and other people can add their own.

### II. Never harm the city

- The mod only adds plates. It MUST NOT change vehicles, traffic or any other game data.
- The mod MUST NOT add own data to what the game writes into a save. What WE stores on its own is
  allowed, and each plan names it.
- What a vehicle shows (number, area, later also country) MUST be calculated from data the game
  already saves with it, the country's data and the options. The same input MUST give the same
  result, so nothing has to be stored per vehicle. Results may be kept in memory.
- A city MUST load and run after the mod is removed.
- A faulty country folder or an unexpected game or WE state MUST NOT stop the game. The mod logs
  the reason and leaves out the affected part.

### III. Game and WE code proven, not assumed

- Every game and WE member the mod relies on MUST be named in the plan, with the version of the
  game or WE and the date it was checked.
- At start the mod MUST check that these members exist. If one is missing, the mod logs it and
  switches the affected part off.
- Findings name their source (log, code, offline test, test in the game), the version and
  the date. Guesses are called guesses.
- Harmony patches that change game or WE behaviour MUST NOT be added unless the plan shows that
  there is no other way and the maintainer accepts it. Access to WE's bridge methods in the way WE
  prescribes (reverse patch) is allowed.
- The mod may also use the bridge to make WE reload while a city runs, e.g. after the player chose
  another country. It MUST NOT change or remove templates, fonts and images that are not its own.

### IV. Generated and traceable

- Generated files MUST be changed through their generator, never by hand.
- A generator run on unchanged input MUST give the same output.
- Each image, font, measurement and set of regional codes MUST have its source and licence recorded in
  `SOURCES.md`. Material without a confirmed licence that allows publication MUST NOT be shipped.
- When something is migrated, existing values stay 1:1. Tuning is proposed separately.

### V. Small steps, done means seen in game

- Only what an accepted spec asks for is built. Further ideas are proposed separately.
- Plates have to look realistic in the game; they need not follow a regulation to the letter
 .
- Rules that can be checked without the game, such as number patterns and country folders, MUST
  have offline tests.
- A feature is done only after it was seen to work in the game.

## Constraints

- Building MUST NOT install anything. Copying to the game's folders needs the maintainer's agreement for
  that version.
- Only the maintainer starts or stops the game. Only the maintainer publishes.
- New in-game behaviour is first tested in a city whose original save is kept: during the test
  it is saved only under a new name. A save written with a newer WE cannot be used with an older one,
  so overwriting the original cannot be undone.
- Dependencies are kept to a minimum. Each one is justified, with its version and release date.
- Code, comments, commits and documents are in English and contain no personal data or secrets, because
  the repository is public.

## Workflow

- Order: specify, clarify, plan, tasks, analyze, implement. The maintainer accepts the spec and the plan
  before any feature code is written.
- The first prototype (PoC, 2026-12-25) is the reference for how Polish plates look and where plates
  sit. Its layouts are kept in `tests/RealisticLicencePlates.Core.Tests/poc-we-layouts-2026-12-25.json`.
- Starting the game takes many minutes, so changes are grouped into one test round with one
  checklist, and everything that can be checked without the game is checked before it.
- Decisions that matter for the code are recorded with their date in `docs/decisions.md`.

## Governance

The constitution comes before other project documents. The maintainer approves each change. Versions follow
MAJOR (a principle removed or redefined), MINOR (added or widened), PATCH (wording). Every plan has
a constitution check; a deviation needs a written reason and the maintainer's approval.

**Version**: 1.0.0 | **Ratified**: 2026-12-26 | **Last Amended**: 2026-12-26
