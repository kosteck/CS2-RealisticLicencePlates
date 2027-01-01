# Test Guide: Page for Making Countries

Since 2026-12-30 the folder is `country-and-vehicle-editor-page/` and the result `artifacts/cs2-realistic-licence-plates-editor.html`; the commands below use the new names.

Examples both sides share: [shared-country-examples-v1.md](contracts/shared-country-examples-v1.md).

## Without the game

    npm --prefix country-and-vehicle-editor-page ci
    npm --prefix country-and-vehicle-editor-page test
    dotnet run --project tests/RealisticLicencePlates.Core.Tests
    npm --prefix country-and-vehicle-editor-page run build

The build writes `artifacts/cs2-realistic-licence-plates-editor.html`.

The tests of the page cover: all shared examples; checksums for all seeds (SC-003); every built-in country, the test country and the template opened and written as ZIP again, with the same content; places of the characters against values calculated with fontTools; the built page has no address of another server and carries the rule against connections (SC-005); no country is named in the code.

Page and mod together (SC-004): the tests of the page write the ZIP of each country, opened and not changed, to `artifacts/country-editor-page-zips`. A C# test unpacks them, reads them with the mod's reader and compares the numbers with the original. Without that folder the test is reported as skipped, so the tests of the page run first.

### Does a difference show? (SC-008)

Once, at the end: for each of the ten checks, change the rule in the page only and run the tests, then take it back. The same for one step of the numbering. Each time at least one test must fail. Result: see [below](#one-rule-changed-on-one-side-only-sc-008-2026-12-29).

## In the browser

Double click on the built file, in Edge and Chrome, and in Firefox if at hand; network switched off once.

- [ ] Each built-in country: five places, numbers, no mistake
- [ ] Test country from its folder: front and rear differ
- [ ] A broken country: file and reason named, the rest still shown, repaired on the page
- [ ] A built-in country, changed, still with the code `PL`: mistake; with a code of its own: none
- [ ] A pattern in the short form and one in the long form changed: samples follow
- [ ] Code list with 500 lines: the page follows a change within 1 second
- [ ] Own picture, own font: fits or reason; `capitalToJ` proposed
- [ ] "New country": plates at once, only code and name missing
- [ ] Rule `(A+)+$` with a long number in `forbidden`: the page stays usable and names the rule
- [ ] Text `<img src=x onerror=alert(1)>` as the name of a country: shown as text
- [ ] Closing with changes: the browser asks
- [ ] ZIP opened again: same state

### Results in short

2026-12-28 to 29, Edge and Chrome, opened from the disk, network off: all points of the list as expected, both the same. 500 code lines: 0.14 to 0.16 s from a change to new samples (SC-007: 1 s).

### One rule changed on one side only (SC-008), 2026-12-29

Done in copies of the repository. The number is how many tests fail (at least, for the mod: checks 2 to 6 and 8 to 10 ran without the test of all folders together); unchanged, none does. Mod: `SharedCountryExamplesTests`. Page: `shared-country-examples.test.js` and `number-checksums.test.js`.

| Check | What was broken | Mod | Page |
|---|---|---|---|
| 1 | a required field may be missing | 2 | 1 |
| 2 | unknown fields are taken | 7 | 9 |
| 3 | format 0 is taken | 1 | 1 |
| 4 | a missing file is not named | 5 | 5 |
| 5 | pictures up to 4096 px | 1 | 1 |
| 6 | a font without "j" is taken | 2 | 2 |
| 7 | a font that is not defined is taken | 1 | 1 |
| 8 | weight 0 is taken | 1 | 1 |
| 9 | a code without a pattern is taken | 1 | 1 |
| 10 | code and folder name may differ | 1 | 1 |
| Numbering | one digit fewer to draw from | 14 | 32 |

Mod, check 7: only the test of all folders together notices it, because the mod then still leaves the country out through its net for unknown mistakes. In checks 1 and 2 the mod has two guards; one of them alone can go without a failing test.

## In the game: one round

Before: copy the folders into `ModsData/RealisticLicencePlates/countries`, with codes other than those of the built-in countries. Font quality of WE at 100. A city whose original save is kept.

- [ ] Make a country with three codes from a built-in one, without help, and note the time (SC-001: 10 minutes)
- [x] It is in the options, plates and numbers show, no entry about it in the log (SC-009): 2026-12-30
- [ ] A country from the template with only code and name given: the same (SC-010)
- [ ] A plate with an own background and the neutral surface picture made by the page: as bright in the shade as a built-in one
- [ ] Straight screenshots of a plate with one row, one with two rows and one with a squeezed text, compared with the page: at most 3 mm (SC-006)
