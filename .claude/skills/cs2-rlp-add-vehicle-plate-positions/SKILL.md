---
name: cs2-rlp-add-vehicle-plate-positions
description: Add number plate positions for vehicles of Cities Skylines II mods (Paradox Mods IDs) to the mod Realistic Licence Plates - measures the places on the models, warns about assets of poor quality, shows a picture, writes only after the maintainer's OK. Use for "add plates to ...", "add these IDs", "correct the plate on ...", or a list of mod IDs copied from the page of vehicles.
---

# Add vehicle plate positions

Input: one or more Paradox Mods IDs, in any separator. Scripts are in `tools/cs2-vehicle-plate-detector/`. Run them from the repository root.
Models are read and measured by the code of the page (`cs2-read-and-measure-vehicle-models.mjs`, Node.js 24); Python only draws. `Cannot find package`: run `npm --prefix country-and-vehicle-editor-page ci` once.

Never: write positions before the maintainer's yes, copy into the game's folders, commit, or download mods.

## 1. Propose

```powershell
python tools/cs2-vehicle-plate-detector/cs2-propose-vehicle-plate-positions.py 174124 165875
```

Prints every prefab with its places and notes (`!`), writes `artifacts/cs2-rlp-vehicle-proposal/proposal.json`, `preview.png` (with our plates) and `models-without-plates.png`
(textured models with a height scale, also those on which nothing was found).
More than about 8 vehicles: make several rounds, so that the picture stays readable. `NOT ON DISK`: the maintainer has to subscribe to the mod in the game; go on with the rest. `NOT READABLE`: a damaged package or one of a format the reader does not know; report it.

## 2. Look at the picture

`Read` both pictures: per vehicle the front above, the rear below. Mods are drawn with their texture, models of the game in grey; wide vehicles are cut at the sides.
**First find the author's plate or plate holder in `models-without-plates.png`**, on every vehicle, also where the detector reports a place: it can be wrong (Lexus ES rear: 22 cm).
Read its height on the scale and compare it with `preview.png`. Check each plate:

- it lies in the recess, frame or flat area made for it, not on a grille, light, gap between doors, badge or window
- it is level, centred where the model is, and not half hidden
- both sides are there; trailers, rear parts of buses and motorcycles have only a rear plate

The detector looks at the mesh only: plates painted on the texture are not found. Correct such places yourself and run step 1 again with all corrections, before showing the maintainer anything:

| Correction | Option |
|---|---|
| Other place; depth and tilt are measured | `--set "Dacia Duster" rear y=0.95` (`x`, `z`, `tilt` optional) |
| Plate beside the middle on a rounded bumper | `--set "tonale22us01VG" front x=-0.543,y=0.501,turn=-18.3` (degrees to the vehicle's right, negative to the left) |
| No plate on one side | `--no-plate "<prefab>" front` |
| Little room; ask the maintainer, reduced plates go on as few models as possible | `--kind "<prefab>" narrow` |
| Same places as another prefab | `--same-as "<prefab>" Van01` |
| Only some prefabs | `--only "<prefab>"` |

To try one spot without new pictures (place, mean gap to the body, warnings as JSON):

```powershell
node tools/cs2-vehicle-plate-detector/cs2-read-and-measure-vehicle-models.mjs measure "Dacia Duster" rear --mod 136103 --kind standard --x 0 --y 0.95
```

Units are metres. x: right of the vehicle (left in the front view), y: up from the ground, z: to the front. In the picture 230 px are 1 m and the ground is 10 px above the lower edge of each view.

### Quality of the asset

A very simple model is not worth plates. If the separate skill `/cs2-vehicle-asset-review` is installed (it is not part of this repository), run its script for each prefab with an own mesh, at most four at a time. Without it, judge by the picture and say so.

Judge the numbers together with `models-without-plates.png`. Warn when:

- `LOD0 triangles` is `BELOW` the vanilla range (cars from 1638), or the picture shows an angular body, square wheel arches, or lights and windows with ragged or stretched textures
- `LOD levels` is 1: a drawback for performance, not for looks; name it, but it alone does not make an asset poor

Not a reason to warn on their own, accepted cars have them too: low texture density, small textures, weak normal map, few colour variants, too many triangles in the last LOD.
The ranges are those of vanilla vehicles, not limits; do not invent thresholds.
A warning excludes nothing, the maintainer decides.

## 3. Report and ask

Send the picture with `SendUserFile` (`display: render`). Per prefab: ready / corrected by you, an estimate / not possible, with the reason and the notes that matter:

- `HAS AN ENTRY ALREADY`: show old and new values, replace only if the maintainer asks for it
- **`⚠ poor asset quality`**, at the top of the vehicle's entry: what is wrong, with the number against vanilla, and your advice to leave it out. Ask about these vehicles separately, never within "write all"
- own Write Everywhere layout: may show double plates, to be checked in the game
- `the body sticks out`, `no body behind it`, `poor fit`: say what it looks like in the picture

Then ask which ones to write. The maintainer may answer with corrections ("rear 3 cm lower"): back to step 1 with `--set`, new picture, ask again.

## 4. Write, after the maintainer's yes and only what was approved

```powershell
python tools/cs2-vehicle-plate-detector/cs2-add-approved-vehicle-plate-positions.py artifacts/cs2-rlp-vehicle-proposal/proposal.json "<prefab>" "<prefab>"
node tools/cs2-rlp-write-lists-of-supported-vehicles-and-countries.mjs --update-mod-names
dotnet run --project tests/RealisticLicencePlates.Core.Tests
npm --prefix country-and-vehicle-editor-page test
```

`--replace` only for entries the maintainer wants replaced. The second command makes the public lists and numbers anew. Check with `git diff --stat` that nothing else changed.

## 5. Test in the game

Give the maintainer a command that copies the file named by the script into the player's folder, and say what to check. Do not run it yourself.

```powershell
Copy-Item "<file>" "$env:USERPROFILE\AppData\LocalLow\Colossal Order\Cities Skylines II\ModsData\RealisticLicencePlates\vehicles\"
```

Then in the game: options of the mod, "Reload vehicle files" (about half a minute). The mod must be on in the playset. After the test the file goes away again (give the command), because a player's file wins over later corrections of the mod.

Last: offer a commit (`feat: add plate positions for <vehicles>`).
