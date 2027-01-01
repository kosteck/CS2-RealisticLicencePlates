# How to Add Your Own Country

A country is a folder with a description, pictures and a font. You need no programming and no change to the mod.

There are two ways to make one: in the RLP Editor (Realistic Licence Plates Editor), which shows the plates while you change them, or by hand in a text editor. The rest of this guide explains the format and helps with both.

## In the RLP Editor

The RLP Editor comes with the mod: press "Open the editor for vehicles and countries" in the options of the mod. It opens in your browser, works without an internet connection and sends nothing anywhere.
It is one file, `cs2-realistic-licence-plates-editor.html`, in the folder of the mod. You can also open it by a double click while the game is closed.

1. Choose "Countries" at the top. Start from a country of the mod, press "New country" for plain plates, or open your own with "Open folder…" or "Open ZIP…".
2. Change sizes, texts, patterns and code lists at the left. At the right you see the plates, sample numbers and any mistakes at once.
3. Press "Download ZIP…" and follow the steps there: unpack the ZIP into the folder of the mod and press "Reload country files" in the options.

The other part of the editor, "Vehicles", places plates on vehicles: see [its guide](vehicle-positions-guide.md).

## By hand: quick start

1. Start the game once with the mod. It makes this folder:

       %USERPROFILE%\AppData\LocalLow\Colossal Order\Cities Skylines II\ModsData\RealisticLicencePlates\countries

2. Make a folder there, named like the code of your country, e.g. `DEMO`: 2 to 10 characters of `A-Z`, `0-9` and `_`.
   The codes of the countries in the mod (`PL`, `DE`, `GB`, `UA`, `CHIRP`, `CHIRP_BAND`, `US_CA`) are taken.
3. Put `country.json`, the background pictures and a font into it. The quickest way is to copy a country of the mod and change it. For another state of the USA copy `US_CA`.
4. Press "Reload country files" in the options of the mod, or start the game again, and choose the country there.

If the country is not in the list, the options name its folder and `Logs/RealisticLicencePlates.log` gives the file and the reason.
A faulty folder never affects the other countries.

## A small complete example

Folder `DEMO`:

    DEMO/
      country.json
      codes/towns.csv
      fonts/PlateFont.ttf
      images/Plate.png

`country.json`:

```json
{
  "$schema": "../country-format-v1.schema.json",
  "formatVersion": 1,
  "code": "DEMO",
  "name": "Demo country",
  "fonts": {
    "plate": { "file": "fonts/PlateFont.ttf", "capitalToJ": 1.0 }
  },
  "designs": {
    "car": {
      "width": 520, "height": 114,
      "background": "images/Plate.png",
      "texts": [
        { "show": "number", "font": "plate", "left": 30, "right": 490, "middle": 57, "capitalHeight": 80, "colour": "#121212" }
      ]
    }
  },
  "slots": { "Front": "car", "Rear": "car" },
  "codeLists": { "towns": { "file": "codes/towns.csv" } },
  "homeRegion": { "list": "towns", "label": "Home town", "default": "Northport", "share": 0.8 },
  "letters": "ABCDEFGHIJKLMNOPRSTUVWXYZ",
  "numbers": {
    "standard": [
      { "weight": 3, "pattern": "{towns} 999" },
      { "weight": 1, "pattern": "{towns} 99L" }
    ]
  }
}
```

`codes/towns.csv`:

```csv
name,weight,codes
Northport,5,N
Southfield,2,SF SG
```

This gives numbers like `N 042` and `SF 17K`. Narrow plates and motorcycles are not defined here, so those vehicles stay without a plate.
`letters` leaves out the Q here, because the Polish font of the mod, which you may copy for a first try, does not have it.

With the first line, `$schema`, editors such as Visual Studio Code explain the fields and underline mistakes. The mod puts that file next to the country folders.

## Places and sizes

All sizes are in millimetres.

| Place in `slots` | Vehicles | Largest plate | Patterns |
|---|---|---|---|
| `Front`, `Rear` | most vehicles | 520 x 114 | `standard` |
| `NarrowFront`, `NarrowRear` | vehicles with little room | 305 x 114 | `narrow` |
| `Motorcycle` | rear of motorcycles | 190 x 150 | `motorcycle` |

These are the sizes the positions on the vehicles are made for. A larger plate is not refused, but it may stick out or go into the body.

Plates of the USA are 305 x 152 mm, those of motorcycles 178 x 102 mm (`US_CA`). On cars that is 38 mm higher than the largest plate above:

- The body of some vehicles hides a strip of such a plate, up to 17 mm at the upper and 15 mm at the lower edge. Keep this margin free of lettering and drawings. Only on one vehicle (Ferrari LaFerrari, 157188) more is hidden at the rear.
- They are shorter than European plates. Many models have a long plate of their own, and it stays visible at both sides.

With the source code, the [size check](development-guide.md#vehicles-and-lists) shows what is hidden on which vehicle.

Front and rear may have different designs. A place that is missing in `slots` gets no plate.

## Pictures

- PNG, at most 2046 x 2046 pixels. The plates in the mod use 2 pixels per millimetre (1040 x 228 for 520 x 114 mm). The picture is stretched to the size of the plate.
- File names up to 29 bytes, and different for different pictures, even in different folders.
- Leave out the number: the mod writes it.
- Optional: a surface picture with the same name and `_MaskMap`, given as `mask`. Red is metal, green is ambient occlusion, alpha is smoothness.
  It must have the size of its background, or Write Everywhere ignores it. Write Everywhere also uses the file if `mask` is not given. Without one the plate probably looks dull and dark in the shade (not tested in the game).
  Keep the name of the background to 21 characters, so that the longer name fits too.

## Font

- TrueType (`.ttf`). OpenType with PostScript outlines (`.otf`) does not work.
- It needs every character your numbers can have, the space and a small "j". Write Everywhere takes the text size from the "j".
- `capitalToJ` is the height of the capitals divided by the height of the "j" above the baseline. In a font that shows capitals for small letters it is 1.
- Use only fonts whose licence allows it, especially if you pass your country on.

## Text fields

`left` and `right` limit the text, `middle` is the height of its middle, all from the top left corner of the plate. The text is centred. If it is too wide, it is squeezed.

`show` is `number` for the whole number, or `row1` and `row2` for plates with two rows. The row changes at the first gap, or at `rowBreak` if the pattern has one.

## Patterns

| Sign | Meaning |
|---|---|
| `9` | digit. Digits side by side are one number with leading zeros, never only zeros |
| `L` | letter from `letters` (default: A to Z) |
| space | gap |
| `{towns}` | code from the list `towns` |
| `{towns.region}` | another column of the same line |

`weight` says how often a pattern is used compared with the others. `codeLength`, e.g. `[2]`, limits it to codes of that length; every code needs at least one pattern.

For everything else there is a long form, a list of parts instead of `pattern`:

    { "weight": 1, "parts": [ { "text": "X" }, { "letters": 2, "set": "ABC" }, { "rowBreak": true }, { "from": 1, "to": 999 } ] }

| Part | Meaning |
|---|---|
| `text` | fixed text |
| `digits` | number with leading zeros; `"allowZero": true` also allows zeros only |
| `from`, `to` | number without leading zeros |
| `letters`, `set` | letters, `set` is optional |
| `code`, `value` | code from a list, or another column of it |
| `gap`, `rowBreak` | gap; `rowBreak` also changes the row |

`forbidden` is a list of regular expressions. A number that matches one of them is drawn again. Example: `"^\\S+ (SS|SA) "`.

## Code lists

CSV with commas, UTF-8, names of the columns in the first line. `name` and `codes` are required, `weight` is 1 if it is missing. Several codes of one line are separated by spaces and equally frequent.
All patterns of one kind of plate must use the same list.

`homeRegion` lets the player choose the line most vehicles come from. `share` 0.8 means 80 %.

## Common mistakes

| Message in the log | What to do |
|---|---|
| `code "X" differs from the folder name "Y"` | give both the same name, capitals included |
| `code "X" is already used by ...` | choose another code; the countries of the mod go first |
| `Could not find member 'x'` | the field name has a typing error |
| `missing, named in ...` | check the path of the file: `/` as separator, inside the folder |
| `lacks characters the numbers need: ...` | use another font, or leave these letters out of `letters` |
| `has no small "j" ...` | add a "j" to the font, e.g. a copy of the capital J |
| `no pattern for the code "X"` | add a pattern without `codeLength` or with this length |
| `... needs a newer version of the mod` | update the mod |

## Good to know

- Changing patterns, codes or weights gives vehicles other numbers. Numbers are not stored in the city.
- "Reload country files" also takes later changes into the running city: numbers, layout, images and fonts. Your vehicle files are read again too.
  If your vehicle files changed too, Write Everywhere reads the texts and pictures of all mods again; the options show a note meanwhile. This can take a minute or more, and they may disappear for that time.
- If the chosen country has a mistake after a reload, the plates of the default country show until it is right again and reloaded.
- The country is chosen for all cities and all vehicles.
