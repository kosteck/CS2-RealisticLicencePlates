# Vehicle Positions Format, Version 1

One JSON file (UTF-8) with any number of vehicles. The curated file of the mod and the files of the player use the same format.

| Source | Place |
|---|---|
| Curated | `vehicle-plate-positions.json` in the mod's folder |
| Player | every `*.json` in `ModsData/RealisticLicencePlates/vehicles` and its subfolders, except `*.schema.json`; linked folders are not read |

## Example

```json
{
  "formatVersion": 1,
  "vehicles": [
    {
      "prefab": "Car07",
      "kind": "standard",
      "front": { "position": [0.0, 0.425, 2.357], "tiltUpDegrees": 0.0 },
      "rear": { "position": [0.0, 0.755, -2.403], "tiltUpDegrees": 5.5 }
    },
    { "prefab": "Another Car07", "sameAs": "Car07" },
    { "prefab": "Some Show Car", "plates": false }
  ]
}
```

## File

| Field | Needed | Meaning |
|---|---|---|
| `formatVersion` | yes | `1` |
| `vehicles` | yes | list of entries, may be empty |
| `$schema` | no | path to the JSON Schema, so that editors can help |

## Entry

`prefab` (needed): name of the prefab, exactly as in the game, including upper and lower case. Then exactly one of three forms:

| Form | Fields | Meaning |
|---|---|---|
| Own places | `kind`, and `front` or `rear` or both | plates in these places |
| Same as | `sameAs`: name of another prefab | takes the whole configuration that counts for that prefab, from either source |
| No plates | `plates`: `false` | this prefab gets no plates from this mod |

- `kind`: `standard` (long plates), `narrow` (little room), `motorcycle` (rear only, `front` is a mistake).
- `position`: x, y, z in metres from the origin of the model. x to the right, y up, z to the front. It is the centre of the model's own plate or of the spot where ours goes; the mod adds a small gap itself. Allowed: x -3 to 3, y 0 to 6, z -30 to 30.
- `tiltUpDegrees`: how far the plate looks up, -60 to 60.
- `turnRightDegrees` (optional, added 2026-12-29 before the first release): how far the plate is turned to the vehicle's right, -90 to 90, negative to the left. Without it 0: straight ahead or straight back.
- For information only, ignored by the mod: `source`, `pdxModId`, `comment` in an entry, `measuredSizeMeters` in a place.
- Any other field is a mistake, so that typing errors are noticed.

"Same as" takes over everything. A prefab that differs in one place gets a full entry of its own.

## Which entry counts

1. Player before curated, for the whole entry.
2. Within the player's files: files directly in the folder before those in subfolders, each by name (ordinal, upper and lower case ignored); within a file the first entry. The others are named in the log.
3. Only then `sameAs` is followed, also over several steps. So a player's entry for `Car07` also changes every prefab that is the same as `Car07`.
4. The prop `Prop_` + exact name of a vehicle is the same as that vehicle, unless it has an entry of its own. The mod Find It makes such props.

Spreading entries over files changes nothing as long as each prefab is named once. To merge files, move the entries into one `vehicles` list.

## Mistakes

| Mistake | Effect |
|---|---|
| File cannot be read, is not JSON, or has an unknown `formatVersion` | the whole file is left out |
| Mistake in an entry | only this entry is left out; a curated entry for the same prefab counts again |
| `prefab` contains a character that is not allowed in file names, or differs from another entry only in upper and lower case | entry left out, because WE wants one file per prefab name |
| `sameAs` leads to a prefab without an entry, or in a circle | entry left out |
| The vehicle of a prop has no usable entry | no mistake: the prop gets no plates either |
| `prefab` or `sameAs` is not installed | no mistake: the entry waits |

The log names file, prefab and reason. A mistake never stops the other entries.
