# Data Model: Page for Placing Plates on Vehicles

Units are metres and degrees; x to the right of the vehicle, y up, z to the front.

## From the disk

| Thing | Fields | Rules |
|---|---|---|
| Mod | id, version, name, thumbnail, files | only the newest version of an id; id and version from the folder `<id>_<version>` |
| Vehicle | prefab, mod, type (car, trailer, motorcycle), models | type from the prefab: `CarPrefab`, `CarTrailerPrefab`, `MotorcyclePrefab`; bicycles are left out |
| Model | own: points, triangles, texture coordinates, texture; of the game: id | points as they stand in the game, after bones and place on the vehicle |
| Texture | size, tiles as stored (BC7) | missing or unreadable: grey, with a note |

## Position (one per prefab)

| Form | Fields |
|---|---|
| Places | kind (`standard`, `narrow`, `motorcycle`), front, rear; at least one side; no front on a motorcycle |
| Same as | name of the other prefab |
| No plates | - |

| Place | Default | Range in the format |
|---|---|---|
| x, y, z | from the click and measuring | -3 to 3, 0 to 6, -30 to 30 |
| tilt | measured | -60 to 60; the search covers -30 to 30 |
| turn | 0 | -90 to 90 |
| depth fixed, tilt fixed | no | only on the page, not in the file |

Written with three decimals for metres and one for degrees. `source` says "placed on the page". Of an opened entry `comment` and `pdxModId` stay, and `measuredSizeMeters` as long as its place is not changed. Whether depth and tilt were fixed is read from their difference from the body when an entry is opened.

## State of a vehicle in the list

The first that fits:

1. **Changed**: the player's entry differs from the opened file or, without one, from the curated position
2. **In your file**: comes from the opened file
3. **In the mod**: curated, or a prop that follows its vehicle
4. **Model of the game**: no entry, but the vehicle of the game is known
5. **Nothing set**

"No plates" is shown as such, whichever source it comes from.

## What the page keeps while it is open

- Curated positions (carried in the page), the opened file, the player's entries, the steps back.
- Opening adds to what is there: an entry that is here already stays. The dialog for the download names the opened files, and those downloaded earlier in the same visit, as files to remove.
- A step is the whole set of entries before a change; a drag of a slider is one step.
- The downloaded file holds the opened entries and the player's changes, nothing curated. An entry put back to the curated position leaves the file.

## Warnings

| Warning | Rule, as in the skill today |
|---|---|
| The body covers the plate | sticks out in front of it by more than the skill's `COVERED` |
| No body behind it | more than 2 % of the plate |
| Lies badly | mean gap or tilt above the skill's `LOOSE` or `STEEP` |
| Wider than the vehicle | an edge of the plate lies outside the body's width |
