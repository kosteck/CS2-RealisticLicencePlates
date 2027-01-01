# Data Model: Vehicle Positions, Curated and from the Player

The fields and their limits are defined in [vehicle-positions-format-v1.md](contracts/vehicle-positions-format-v1.md); this page shows how the data flows.

| Entity | Content | Notes |
|---|---|---|
| PositionFile | path, source (curated or player), entries, mistakes | made by reading one file |
| PositionEntry | prefab, form (own places, same as, no plates), file it came from | not resolved yet |
| VehiclePosition | prefab, kind, front, rear | exists today, unchanged; the only thing the layout writer and the number maker see |
| PositionMistake | file, prefab if known, reason | goes to the log; the options show the names of the files |
| VehicleCatalogue | resolved VehiclePositions, mistakes, notices | result of one reading; replaced as a whole when read again |

    curated file ─┐
                  ├─> entries, checked ─> one per prefab ─> sameAs followed ─> VehicleCatalogue
    player files ─┘    (mistakes out)     (player first)    (loops out)          │
                                                             layouts for WE <────┴────> kind of number per prefab

Rules:

- A prefab with "no plates" is in no VehiclePosition, so no layout is written for it.
- A prop `Prop_` + name of a vehicle without an entry is treated as "same as" that vehicle.
- A resolved "same as" is a VehiclePosition with its own prefab name and the places and kind of the other one. The number is made from the prop's own seed and name.
- Reading again builds a new catalogue first. Only then the layouts are written and the old catalogue is replaced.
