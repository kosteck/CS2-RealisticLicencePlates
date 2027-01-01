# Research: Page for Making Countries

Date: 2026-12-28. WE code: read from Write Everywhere 2.2.1227.0. "Tried" means a small trial outside the repository; nothing here was compared with the game yet unless stated.

## R1. One file that works from the disk, without a server and without connections

**Decision**: One HTML file that holds code, styles, schema, built-in countries and the template. A rule inside the page (Content Security Policy, `default-src 'none'`) makes the browser refuse every connection, so FR-002 does not rest on our care alone.

**Tried** in Edge, headless, page opened as a `file:` address with that rule:

| Needed for | Result |
|---|---|
| plate fonts from memory (all four fonts of `countries/PL` and `countries/DE`) | load |
| unpacking a ZIP with the browser's own functions (`deflate-raw`) | works |
| checks in the background (worker), and stopping one that hangs | works |
| request to another address | refused by the page itself |
| choice of a whole folder | offered |

Firefox is not installed here; Chrome was not tried. Both are on the list in [quickstart.md](quickstart.md).

**Alternatives considered**: several files (a page opened from the disk may not load modules beside it); a small local server (the author would have to install something).

## R2. Tools and dependencies

**Decision**: Plain JavaScript modules, no framework. Nothing foreign runs inside the page.

| Tool | Version, date | Purpose |
|---|---|---|
| Node.js | 24.16.0, installed | runs the tests with its own test runner, and the build |
| esbuild | 0.28.2, 2026-08-08, MIT | joins the modules into one script; used for the build only, not shipped |

**Rationale**: The form has few kinds of controls. ZIP and fonts need only small parts of what libraries offer, see R3 and R4.

**Alternatives considered**: `fflate` 0.8.4 and `jszip` 3.10.2 (the browser unpacks by itself, and an unpacked ZIP is easy to write); `opentype.js` 2.0.2 (2026-12-12, only two weeks old, and it places text by its own rules, not by those of WE); `ajv` 8.21.0 (2026-12-26; the schema uses few keywords, and the C# tests check them with about 60 lines already); a home-made joiner of modules (saves one dependency and adds a fragile script).

## R3. How the game places the text

**Decision**: The page calculates the text like WE, glyph by glyph, and lets the browser only draw the shapes. Text placed by the browser itself would differ in height, gaps and squeezing.

**Findings** (`Font`, `FontSystem`, `FontGlyph`, `WEPreCullingSystem`, `FontServer`, `WEModData`):

- **Size**: WE takes it from the top of the small "j", rounded up to whole pixels at 100 px line height (`Font.RecalculateBasedOnHeight`). If the "j" does not end on a whole pixel, the text gets smaller. Measured: 0 % for all four fonts of Poland and Germany, 0.54 % for Source Sans Pro. In the worst case, for a "j" of about 50 px, about 2 %.
- **Height**: the middle of the capital H lies at `middle`.
- **Width**: sum of the widths of the characters plus kerning, from the font's `GPOS` table or, without it, from `kern`. The four fonts of Poland and Germany have neither; Source Sans Pro has `GPOS`.
- **Centring**: the box around all characters is centred between `left` and `right`.
- **Squeezing**: if this box is wider than `right - left` + 4 mm (reserve of our mod, `PlateTemplateWriter`), it is squeezed to exactly that width. The height stays.
- **Edge of the characters**: each character has 2 pixels of empty edge, which counts for the width. How large a pixel is depends on WE's setting "Font quality": 100 by default, which makes one pixel about 1.8 mm for capitals of 80 mm. So a squeezed text looks about 3 mm narrower than the space between `left` and `right`, and the edges of the box are whole pixels.
- **Background**: WE keeps the height of the plate and takes the width from the proportions of the picture (`WERenderingHelper`), not from `width`. All pictures of the built-in countries fit. The page shows it the same way and gives a hint if they differ by more than 1 %.
- WE's default font is Source Sans Pro Regular (`FontServer.OnCreate`), as the specification assumes.

The page calculates with quality 100. SC-006 is measured with the same setting. Its limit of 3 mm is a little under two pixels, so it stays realistic only because the page imitates the rounding as well.

**Alternatives considered**: drawing the text in one piece with the browser (simple, but wrong as soon as something is squeezed or kerned).

## R4. Reading fonts

**Decision**: An own small reader for the tables `cmap`, `head`, `hhea`, `hmtx`, `loca`, `glyf` (only the boxes), `kern` and the pairs in `GPOS`. For `cmap` it follows `TrueTypeCharacterReader.cs`, because the verdict "lacks characters" has to be the same.

`capitalToJ` is proposed as height of H divided by height of "j". Measured: 1.0000 for the four fonts, as in `country.json`, and 0.9452 for Source Sans Pro.

If the browser refuses a font that the mod takes, the page says so and draws the text in another font; the verdict does not change.

## R5. Same numbers in C# and JavaScript

**Decision**: The algorithm is written once more in JavaScript, with 64-bit whole numbers (`BigInt`), and compared for all seeds.

**Tried**: A first version gave the six fixed examples of `NumberMakerTests.cs`. For Poland, Germany and the test country, all 65,536 seeds, three kinds of plate and the vehicle `Car01`, the checksums of all numbers were the same in C# and JavaScript. Time in JavaScript: 2 to 3 seconds per country and vehicle, so all of it fits into a normal test run.

Known trap: a home share that ends exactly between two steps, e.g. 0.00025, is rounded to the even step in .NET and up in JavaScript. The page rounds like .NET, and a shared example covers it.

## R6. Rules in `forbidden`

**Decision**: The page reads each rule before it uses it. It vouches only for signs that mean the same on both sides: plain characters, `.`, `^`, `$`, `\s`, `\S`, sets, groups, `(?:…)`, `|`, look-ahead, and the repetitions `*`, `+`, `?`, `{n,m}`; `\d`, `\w` and `\b` only if the country's numbers have no characters beyond A-Z, 0-9 and the space. For any other rule the page says that it cannot tell what the mod will do.

**Findings**: All rules of Germany and the ones in the branch for the United Kingdom use only these signs. Tried: `(?i)` is refused by JavaScript, `\A` is read as a plain A, `\d` takes foreign digits only in .NET.

A rule can take very long. So checks and samples run in the background; after 2 seconds without an answer the page stops them and names the rule.

**Alternatives considered**: translating .NET rules (large and never complete); only trying them out (would give wrong verdicts without a word).

## R7. What the mod accepts beyond the schema

**Tried** with the reader of the mod (`CountryReader`, Newtonsoft.Json 13.0.2), one change at a time in a copy of Poland:

| In `country.json` | Mod | Page |
|---|---|---|
| other case of a field or slot, e.g. `Width`, `front` | takes it | takes it, hint, writes the right case |
| number as text, `"520"` | takes it | takes it, hint, writes a number |
| number instead of text, e.g. `letters: 5` | takes it as text | takes it, hint, writes text |
| field given twice | takes the last | the same; the browser does not tell that there were two |
| `null` for an optional field | takes it as missing | the same |
| byte order mark | takes it | the same |
| comments, comma after the last item, single quotes | takes it | shows the country, says "not certain" and gives the place |
| `formatVersion: 1.0`, text after the end | left out | left out |

**Decision**: As in the table. The page never calls something a mistake that the mod takes. The page reads JSON with a parser of its own, because the browser's does not tell a field given twice or `3.0` from `3`, and the mod leaves a country with `3.0` as a whole number out. Changed on 2026-12-28 while building: such files are opened after all. Comments would be lost in a ZIP, which the page has to say (T027).

The schema is stricter than the mod in the first three rows, so it cannot give the verdict alone. It gives the explanations, the ranges and the choices of the form, and the page's checks follow `CountryReader`.

## R8. Order of the checks

**Finding**: The mod checks in three stages and goes on only if a stage found nothing: reading `country.json`; files, designs, lists and patterns; at last numbers and characters of the fonts.

**Decision**: The page keeps these stages for the verdict and the list of mistakes, otherwise "which files are at fault" (SC-002) would differ. The preview does not wait for them: it shows every plate that can be drawn.

## R9. Shared examples

**Decision**: A folder `tests/shared-country-examples/` that both test programs read, in the form of [the contract](contracts/shared-country-examples-v1.md). The cases of `BrokenCountryFolderTests.cs` and the fixed numbers of `NumberMakerTests.cs` move there; no case is lost, and the C# tests then read the files.

The expected checksums for all seeds come from a third implementation, in Python, which only calculates them. So neither side is tested against itself (FR-028). The first fixed examples were made in the same way on 2026-12-26, but that script is not in the repository.

**Cost**: Who changes the data of a built-in country has to run the Python script once. The failing test says so.

**Alternatives considered**: letting C# write what JavaScript compares (a mistake in C# would become the truth); running the C# code in the browser (exists as WebAssembly; tens of megabytes for one page, and .NET on the page only for this).

## R10. ZIP

**Decision**: Reading: packed and unpacked entries, one folder at the top or none, up to 64 MB unpacked; paths that leave the folder are refused. Writing: one folder named like the code, files not packed further, names in UTF-8.

**Rationale for the folder**: It works when the author drags it out of the opened ZIP. "Extract all" in Windows puts another folder around it, named after the ZIP; the mod would then look for `country.json` one level too high. So the page tells the author to choose the folder `countries` itself as the target, and what the log says if it went wrong (FR-024).

## R11. Surface pictures (added 2026-12-29)

**Decision**: a background without a surface picture gets a neutral one: RGBA 0, 255, 0, 255, same size in pixels, as in the built-in countries. There is no switch for using a surface picture.

**Reason**: WE (package 92908_87, `BelzontWE.dll`, read 2026-12-29) looks for the file named like the background plus `_MaskMap.png` itself, whatever `mask` says. So our file has to have the size of the background.
Without a file it fills the place with zeros: metal 0, ambient light 0, smoothness 0. That such a plate looks dull and too dark in the shade is an inference, not seen in game: all our countries have surface pictures.

**Rejected**: only a hint (the author would have to know what a mask map is); changing countries when they are opened (files nobody changed keep their bytes).
