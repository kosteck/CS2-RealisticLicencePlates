# Visual identity of Realistic Licence Plates

For the page for making countries and placing plates on vehicles, and for Paradox Mods. Chosen on 2026-12-30.
The plates are the decoration; everything around them stays quiet.

| File | What it is |
|---|---|
| `cs2-rlp-mark.svg` | Mark: left end of a plate, yellow band and the R of our Polish plate font. Checked down to 16 px |
| `cs2-rlp-paradox-mods-thumbnail.jpg` | Thumbnail for Paradox Mods, 1080 x 1080 |

Mark and thumbnail are generated, do not edit them: `python tools/cs2-rlp-draw-thumbnail-and-mark.py`

## Colours

| Role | Light | Dark | Use |
|---|---|---|---|
| Asphalt | `#23272b` | `#121416` | header bar, area behind plates |
| Yellow | `#f7c313` | `#f7c313` | the only accent, see the rules |
| Page | `#f4f5f3` | `#1b1d1f` | background |
| Raised | `#ffffff` | `#26292c` | bar with actions, fields, secondary buttons |
| Text | `#16191c` | `#e6e8e6` | text; in light mode also the filled choice (white text on it) |
| Quiet text | `#50575c` | `#a2a9ad` | labels, notes |
| Line | `#d3d7d6` | `#3b4044` | separators |
| Selected row | `#fdf0c0` | `#443a15` | row of a list |
| Good | `#1b6e3c` | `#74c892` | the mod takes it |
| Unsure | `#8a5300` | `#e5b45c` | the page cannot vouch for it |
| Bad | `#b3261e` | `#f2938c` | the mod leaves it out |

Borders of fields and buttons: `#b9bfbd` in light mode, `#6c747a` in dark mode. On asphalt, text is white and quiet text `#c6cbce`.
The dark values are used in the page since 2026-12-30; a test of the page calculates the contrast of all texts.

## Lettering

- Segoe UI for everything, Bold for titles, semibold (600) for what is selected. Fallback: `system-ui, sans-serif`.
- Consolas (`ui-monospace, Consolas, monospace`) for patterns, codes, mod IDs and measured values.
- Plate fonts appear only on plates and in the mark.
- Sizes: name of the open country or vehicle 26 px, section heading 18, text 15, labels 14.

## Rules

1. Yellow marks only two things: what is selected (tab, row) and the one main button of a screen. Text on yellow is `#16191c`. Never yellow text on a light background.
2. Focus outline in the text colour, 2 px: yellow is too weak on the light page.
3. Plates lie on asphalt and are always drawn from the data of a country, never imitated by hand. Vehicles lie on `#7a8288`, so that dark tyres stay visible.
4. A verdict is a sentence in its colour ("The mod takes this country"), not colour alone.
5. Icons are simple lines on a grid of 24, drawn for this page (`country-and-vehicle-editor-page/src/icons.js`), in the colour of the text beside them. A button with only an icon has a label and a tip.
6. Controls are at least 44 px high. Corners: 6 px, large areas 10 px. No shadows, no gradients on the page.

## Layout of both screens

1. Header on asphalt: mark (36 px), "Realistic Licence Plates" with "for Cities: Skylines II" small below it, tabs Countries and Vehicles, at the right "Everything stays on this computer".
2. Bar with actions: what to open or start from.
3. Two columns: editing or choosing at the left, result at the right. They wrap below each other on a narrow window.
4. The right column starts with name, verdict and main button, then the preview, then the details.

