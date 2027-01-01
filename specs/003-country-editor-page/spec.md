# Feature Specification: Page for Making Countries

**Feature Branch**: none (directory `003-country-editor-page`)

**Created**: 2026-12-28

**Status**: Accepted on 2026-12-28, with a neutral template as a further start and the four answers under [Decisions](#decisions)

**Input**: User description: "Page for making countries (number plate data folders) for the mod. Runs in the browser only and uploads nothing, opens an existing country, live preview of plates and sample numbers, gives a ZIP for the player's folder. Checks and number generator exist twice (C# and JavaScript), so both share the JSON Schema and the test examples. Publishing is out of scope."

Terms: a *country* is a data folder with `country.json`, code lists, pictures and fonts, in format version 1 ([contract](../001-plate-slots-country-format-numbering/contracts/country-format-v1.md)). The *page* is what this specification describes. The *author* is the person who makes or changes a country. A *built-in* country is shipped with the mod. The *player's folder* is `ModsData/RealisticLicencePlates/countries`, from which the mod reads countries of the player. *WE* is Write Everywhere, the mod that draws the plates.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See and check a country without the game (Priority: P1)

An author opens a country on the page: a built-in one, a folder or a ZIP from their computer. The page shows how the plate looks in each of the five places, with sample numbers, and lists all mistakes with file and reason. Nothing leaves the computer.

**Why this priority**: Today a mistake shows only after a start of the game, which takes many minutes, and in the log. Every other story needs this view. It is useful alone: people can go on writing `country.json` in a text editor and use the page to check it.

**Independent Test**: Open each built-in country and a set of deliberately broken ones. Compare the verdict with the one of the mod, and the plates with screenshots from the game.

**Acceptance Scenarios**:

1. **Given** a built-in country, **When** the author opens it, **Then** the page shows its plate for each place, with a number made by the country's rules, and reports no mistake.
2. **Given** a country with different plates in front and at the back, **When** it is opened, **Then** the preview shows both designs, each under its place.
3. **Given** a country folder with a mistake (missing picture, font without a needed character, code without a pattern), **When** it is opened, **Then** the page names the file and the reason and still shows the parts that work.
4. **Given** an open country, **When** the author asks for other samples, **Then** new numbers appear, for each kind of plate, together with the pattern each one comes from.
5. **Given** no internet connection, **When** the author opens the page from a file and then a country, **Then** everything works as before.

---

### User Story 2 - Change numbers and codes, and take the country into the game (Priority: P2)

An author starts from an existing country or from a neutral template, gives it a code and a name of its own, changes codes, weights and patterns in a form and sees new sample numbers at once. Then they download a ZIP, unpack it into the player's folder and choose the country in the options of the mod.

**Why this priority**: This is the shortest way to a country of one's own: it needs no pictures and no font. A fictional region with own codes is the most likely wish.

**Independent Test**: Make a country with three codes from a built-in one, without a text editor, put it into the player's folder and choose it in the game.

**Acceptance Scenarios**:

1. **Given** a built-in country has been opened, **When** the author wants the ZIP while the country still has the built-in code, **Then** the page says that the mod would leave it out and asks for a code of its own.
2. **Given** an open country, **When** the author changes a pattern, a weight or a code, **Then** sample numbers and mistakes follow without a further step.
3. **Given** a pattern of the short form, e.g. `{districts} 99LL`, or of the long form (list of parts), **When** the author edits it, **Then** both can be changed in the form.
4. **Given** a country without mistakes, **When** the author downloads the ZIP and unpacks it as described on the page, **Then** the mod offers the country after the next start of the game, and the log has no entry about it.
5. **Given** a downloaded ZIP, **When** the author opens it on the page later, **Then** they go on from the same state.
6. **Given** the author chooses "New country", **When** the template opens, **Then** all five places show a plain plate with a number, the only thing missing is a code and a name, and nothing in it belongs to a certain country.
7. **Given** a country that is opened and downloaded without a change, **When** both are compared, **Then** they mean the same and no file is missing, including licence texts and other files the format does not know.

---

### User Story 3 - Page and mod stay in step (Priority: P2)

Someone changes a check or the number algorithm in the mod, or the schema. The offline tests fail until the page says the same again.

**Why this priority**: Main risk of this feature. The rules exist twice, and a page that calls a faulty country correct, or shows numbers the game does not make, is worse than no page. It has to hold from the first story on.

**Independent Test**: Change one rule on one side only, for each kind of rule, and run the tests.

**Acceptance Scenarios**:

1. **Given** the shared examples, **When** the tests of the mod and of the page run, **Then** both read the same example files and the same schema, not copies.
2. **Given** a check that was changed on one side only, **When** the tests run, **Then** at least one fails.
3. **Given** a new example is added to the shared ones, **When** the tests run, **Then** both sides are tested with it without a change to the tests.
4. **Given** a new built-in country is added as a data folder, **When** the page is made again, **Then** it offers that country without a change to its code.

---

### User Story 4 - Change the look of the plates (Priority: P3)

An author changes the size of a plate, the places of the texts, their colour and height, puts in pictures and fonts of their own, and sees the result at once.

**Why this priority**: Needed for a real new country. It asks more of the author, who has to bring pictures and a font with a suitable licence, so fewer people need it.

**Independent Test**: Give a country a background and a font of one's own, move the text, and compare the plate on the page with the one in the game.

**Acceptance Scenarios**:

1. **Given** an open country, **When** the author changes a text field, **Then** the preview shows the number in the new place, centred and squeezed as in the game if it is too wide.
2. **Given** a font of the author's own, **When** it is added, **Then** the page says whether the font fits (format, small "j", all needed characters) and proposes `capitalToJ` measured from the font.
3. **Given** a picture of the author's own, **When** it is added, **Then** the page says whether it fits (PNG, size in pixels, length and uniqueness of the name).
4. **Given** a plate larger than the place offers, **When** the author sets that size, **Then** the page warns but does not refuse it, as the mod does not refuse it either.
5. **Given** a design used in several places, **When** it is changed, **Then** the page shows the change in all of them.

### Edge Cases

- The country has a newer format version: the page does not open it for editing and says that it knows version 1.
- `country.json` is no valid JSON: the page gives the place of the mistake; there is no preview.
- A ZIP holds the country in a folder or directly at the top, or more than one country: the first two work, for the third the page asks which one.
- A ZIP or `country.json` names a path outside the folder: it is a mistake, as in the mod, and nothing outside is read or written.
- A country comes from a stranger: names, codes and other texts are shown as text and never run as code.
- A rule in `forbidden` is written in a way that the mod and the browser understand differently, or only one of them: the page says that it cannot vouch for this rule, instead of giving a verdict that may be wrong.
- A rule in `forbidden` takes very long to test: the page stays usable and says which rule it is.
- `country.json` holds something the mod tolerates and the page does not, e.g. comments: the page says so and does not call it a mistake of the country.
- The author closes the page with changes that were not downloaded: the browser asks first.
- The author wants to stop in the middle, with mistakes still open: the ZIP can be downloaded, and the page says clearly that the mod would leave this country out.
- The code is taken by another country in the player's folder: the page cannot see that folder; the instructions say what the log shows then.
- An older version of the country is already in the player's folder: the instructions say to replace the whole folder.
- A code list has several hundred lines: editing and samples stay quick (SC-007).
- A place has no design: the preview shows it as "no plate", not as a mistake.

## Requirements *(mandatory)*

### Functional Requirements

**Privacy and running**

- **FR-001**: The page MUST run in the browser alone, without a server and without an internet connection, also when it is opened as a file from the disk. It MUST be one single file.
- **FR-032**: The page MUST be in English, with all its texts in one place, so that a translation needs no change to the rest.
- **FR-002**: The page MUST NOT send anything anywhere: no country data, pictures or fonts, no statistics. It MUST NOT load anything from other addresses either.
- **FR-003**: The page MUST treat opened countries as foreign data: show texts as text and never run them as code.

**Opening**

- **FR-004**: The page MUST open built-in countries, which it carries with it, and countries from a folder or ZIP on the author's computer.
- **FR-005**: The list of built-in countries MUST come from the folders in `countries/`. The page's code MUST NOT name any country or treat one specially.
- **FR-031**: The page MUST offer a neutral template as a start: plain plates for all five places, a neutral font (the default one of WE), simple patterns, no code list and no home region. Apart from the code and the name, which the author has to give, it MUST pass all checks. It belongs to the page and MUST NOT appear as a country in the mod.
- **FR-006**: A country with mistakes MUST open as far as it can be read, so that it can be repaired on the page.

**Checks**

- **FR-007**: The page MUST check a country by the rules of the country format, version 1, and come to the same verdict as the mod: usable or left out, and which files are at fault. The wording may differ.
- **FR-008**: The page MUST list all mistakes found, each with file and reason, and point to the place in the form where there is one.
- **FR-009**: Where the page cannot know or cannot vouch for the mod's verdict (codes taken in the player's folder, rules the browser understands differently), it MUST say so.
- **FR-010**: Hints that go beyond the mod's checks (plate larger than its place, no file with sources and licences) MUST be told apart from mistakes.

**Preview and sample numbers**

- **FR-011**: The page MUST show the plate for each of the five places, with background, texts, font and colour of the country, and mark places without a plate.
- **FR-012**: Texts MUST be placed, sized, centred and squeezed as the mod and WE do it. The page MUST say that light, surface (`mask`) and distance look different in the game.
- **FR-013**: Sample numbers MUST come from the numbering algorithm, version 1, so that the same vehicle data gives the same number as in the mod.
- **FR-014**: The page MUST show several sample numbers at once for each kind of plate, give new ones on request, and let the author choose the home region if the country has one.
- **FR-015**: Preview, samples and mistakes MUST follow each change without a further step.

**Editing**

- **FR-016**: Every field of format version 1 MUST be editable in the form, including both forms of a pattern and additional columns of code lists. The page MUST NOT turn one form of a pattern into the other on its own.
- **FR-017**: Explanations of the fields MUST come from the shared schema where it has them.
- **FR-018**: The author MUST be able to add, replace and remove pictures and fonts. The page does not change their content.
  A background added without a surface picture (`_MaskMap`) gets a neutral one of the same size, which the author can replace. The page MUST hint at a surface picture that is missing or has another size than its background.
- **FR-019**: For a font, the page MUST propose `capitalToJ` from the shapes in the font; the author can overwrite it.
- **FR-020**: The page MUST warn before changes that were not downloaded are lost.

**ZIP**

- **FR-021**: The page MUST give a ZIP with exactly one folder at the top, named like the country's code, that the mod can read once it is unpacked into the player's folder.
- **FR-022**: Opening and downloading without a change MUST keep the meaning of `country.json` and code lists, and every other file byte for byte, including files the format does not know.
- **FR-023**: Before the download the page MUST say whether the mod would take the country. An unfinished one can still be downloaded.
- **FR-024**: The page MUST give the path of the player's folder and the steps after the download, including the case that the unpacking program makes a further folder around the country, which the mod would not read.
- **FR-025**: When a country started from another one or from the template, or got new pictures or fonts, the page MUST remind the author to check sources and licences before passing it on.

**One truth for page and mod**

- **FR-026**: Page and mod MUST use the same schema file, and their tests the same example files for checks and numbers. There MUST be no second copy that is kept by hand.
- **FR-027**: The shared examples MUST hold at least one faulty country for each kind of error in the contract, countries without mistakes, and numbers for each kind of plate, both forms of patterns, home regions and forbidden numbers.
- **FR-028**: Expected results MUST be written down in the examples. Neither side may be tested only against its own output.
- **FR-029**: The tests of the page MUST run offline and without the game.
- **FR-030**: This feature MUST NOT change the country format, the verdicts of the mod or the numbering algorithm. If the comparison shows a difference, the page follows the mod; if the mod is wrong, that is a decision of its own.

### Out of Scope

- Publishing the page, e.g. on GitHub Pages, and a link in the options of the mod. (Since 2026-12-30 the page comes with the mod, and a button in the options opens it.)
- Any change of the country format, and new features of plates such as seals or three rows.
- Drawing backgrounds on the page, and editing pictures or fonts, including adding a missing "j". Drawing backgrounds comes later, as its own feature (decision 1).
- A start from a completely empty country, without pictures and font. Rejected on 2026-12-28 in favour of the neutral template: it would show only mistakes and no preview until the author brings both.
- Writing straight into the player's folder, or reading it.
- Editing vehicle positions, and a preview on vehicles.
- Several countries in one city.
- Collecting or sharing countries of players.
- Use on phones.

### Key Entities

- **Country**: what the author opens, changes and downloads; format version 1, with all its files.
- **Neutral template**: a country without code and name that belongs to the page; a start for new countries.
- **Mistake**: file, reason and, if there is one, the field in the form. The mod would leave the country out.
- **Hint**: advice that does not affect whether the mod takes the country.
- **Sample number**: made from a vehicle's seed, name and kind, the country and the home region; whole and split into rows.
- **Shared example**: input and expected result, for the checks or for the numbers, read by the tests of both sides.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An author who knows the guide makes a country with three codes of their own from a built-in one and has the ZIP within 10 minutes, without a text editor.
- **SC-002**: For all shared examples, page and mod agree on 100 % of the verdicts and of the files at fault.
- **SC-003**: For every built-in country and the test country, all 65,536 seeds and each kind of plate, page and mod give the same numbers: 0 differences, for at least two vehicle names.
- **SC-004**: Every built-in country and the test country that is opened and downloaded unchanged is accepted by the mod and gives the same numbers: 0 differences.
- **SC-005**: While a country is opened, changed and downloaded, the page makes 0 connections to other addresses, and all of it works without a network.
- **SC-006**: On three plates (one row, two rows, a text that is squeezed) the edges of the text on the page and in a straight screenshot from the game differ by at most 3 mm on the plate. (The limit is an estimate; the plan checks it.)
- **SC-007**: With a code list of 500 lines, preview, samples and mistakes follow a change within 1 second on a usual desktop computer.
- **SC-008**: For each of the ten kinds of error in the contract, changing the rule on one side only makes at least one test fail.
- **SC-010**: From the neutral template, giving a code and a name is enough for a country that the mod accepts.
- **SC-009**: A country made with the page can be chosen in the game and shows its plates and numbers, without an entry about it in the log.

## Decisions

All of 2026-12-28.

| # | Question | Decision | Not chosen |
|---|---|---|---|
| 1 | Where do backgrounds come from? | Finished PNG pictures of the author, of an opened country or of the template. A simple drawing on the page comes later, as its own feature | Drawing in this feature: it needs its own rules for sizes and surfaces. No drawing at all |
| 2 | How are patterns of the long form edited? | In the form, part by part | As text with checks, or shown only: `countries/DE` uses nothing but this form |
| 3 | In which language is the page? | English, with all texts in one place so that other languages can follow | English and Polish from the start; English without that preparation |
| 4 | How does the page reach people until it is published? | One file that opens with a double click, not shipped with the mod | Shipped with the mod, with a button in the options (stays possible later). Only through GitHub Pages |
| 5 | How does a country without a model start? | Neutral template with the default font of WE | Completely empty country; existing countries only; the Polish plate font in the template |

## Assumptions

- Authors use a current desktop browser (Edge, Chrome or Firefox); the game runs only on Windows.
- Built-in countries are copied into the page when it is made. A country that is added later appears after the page is made again.
- Pictures and fonts of built-in countries may be passed on in changed countries: the German font allows it (`countries/DE/SOURCES.md`); the Polish font is under SIL OFL 1.1 (`countries/PL/SOURCES.md`).
- The neutral template uses Source Sans Pro Regular, the font that is also WE's default (not chosen: the project's Polish plate font, which is not neutral). It is part of WE 2.1.1.0 and of the installed WE from Paradox Mods (version folder 87); the font names itself version 3.006, SIL OFL 1.1 (font read from `BelzontWE.dll` on 2026-12-28). It has all letters A to Z, digits, the space and a small "j"; measured `capitalToJ` is 0.945. The format needs a font file in every country, so the template carries the font itself, unchanged, with its licence text, taken from Adobe's own release and not from WE. The name "Source" is reserved, so a changed font would need another name.
- The template's pictures come from a generator (constitution IV), and its sources and licences are recorded like those of a country. It does not lie in `countries/`, because the mod would offer it there.
- The numbers of a vehicle depend on the country's code (numbering contract), so a copy under another code shows other numbers than its original, also with the same data.
- The mod checks more than the schema can say, e.g. files, characters in fonts and codes without a pattern (`CountryReader.cs`, read 2026-12-28). So the shared schema alone does not keep both sides in step; the examples have to cover the rest.
- Today the examples for faulty countries and numbers are inside the C# tests (`BrokenCountryFolderTests.cs`, `NumberMakerTests.cs`). They have to move into files that both sides read, without losing a case. The branches for the United Kingdom and Ukraine change lists in the first of them too, so this comes after they are merged.
- Known places where the two sides can differ (code read and tried out with .NET Framework and Node on 2026-12-28): 64-bit arithmetic; rounding of the home share exactly between two steps (2.5 becomes 2 in .NET and 3 in JavaScript); regular expressions, e.g. `\d`, `$` before a line end, `\A` and `(?i)`. By its documentation the JSON reader of the mod also accepts more than strict JSON, e.g. comments. The plan has to cover each.
- How the mod places texts is known from its code (`PlateTemplateWriter.cs`), which also gives WE the largest width. That WE centres and squeezes wider texts is stated in the guide; exactly how is not recorded in the repository. The plan reads it in the code of WE, with version and date, and SC-006 tests the result against the game.
- The page's code lies in the same repository. New dependencies are kept to a minimum and are justified in the plan (constitution, constraints).
