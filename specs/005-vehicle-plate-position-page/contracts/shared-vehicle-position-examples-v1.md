# Contract: Shared Examples of Position Files, Version 1

Files in `tests/shared-vehicle-position-examples/`, read by the tests of the page and of the mod. The rules themselves are in the [contract of the format](../../002-vehicle-positions-curated-and-user/contracts/vehicle-positions-format-v1.md).

`position-check-examples.json` is a list of:

| Field | Meaning |
|---|---|
| `name` | what the example shows |
| `curated` | content of the curated file |
| `file` | content of one player's file as text, so that broken JSON can be written too |
| `mistakes` | expected: list of `{ "prefab": name or null, "field": name or null }`. `prefab` null means the whole file; an entry without a name is `entry <number>`. `field` null: the rule belongs to no single field |
| `result` | expected: per prefab `{ "kind", "front", "rear" }` with a place as `[x, y, z, tilt, turn]` or null, or `false` for no plates. All vehicles are listed; props only where the example is about them |

Rules:

- Expected results are written by hand, never taken from one of the two sides.
- At least one example for each kind of message in `VehiclePositionReader.cs`, and files without mistakes: places, turned plates, "same as" over several steps and across both sources, no plates, a prop with and without an entry.
- Reasons are not compared word for word, only prefab and field.
- The cases that are in the C# tests today move here, none is lost.
- Examples use made-up prefab names.
