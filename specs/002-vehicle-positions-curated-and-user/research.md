# Research: Vehicle Positions, Curated and from the Player

Date: 2026-12-28. WE code: read from Write Everywhere 2.2.1227.0. Nothing here was seen in the game yet unless stated.

## R1. Reloading while a city runs: is it worth keeping?

**Decision**: Keep user story 2. It needs one more function of WE and one button.

**Findings**:

- `TemplatesManagementBridge.ForceReloadLayouts()` is a public static function of WE's bridge without parameters. It was also present in 2.2.2.1225 (research of 001, R3). It calls `WETemplateManager.MarkPrefabsDirty()`.
- WE then forgets all vehicle layouts, reads all layout folders again and ends with `DropAllWEDrawingForLayoutReload()`: every object in the city is checked anew, also those that had no layout. So a new entry reaches vehicles that are already there, and a removed one disappears.
- WE does the same at every start, after our `RegisterCustomTemplates`, and through a function of its own user interface (`WELayoutController`).
- The template files of the countries are not read again by this call. They do not change here.

**What it costs the player**: the call reloads the layouts of all mods, not only ours. WE waits one frame per file and one per three old layouts. In the playset used for testing there are 738 files of 30 other mods and about 130 of ours, so roughly 1,200 frames: 20 seconds at 60 frames per second, 40 at 30 (estimated). During this time all WE lettering in the city can be missing. Hence 2 minutes in SC-002 instead of 30 seconds.

**Risk**: `DropAllWEDrawingForLayoutReload` removes the marks from the vehicles but, as far as read, does not delete the old text objects in the same step. They may stay in memory or show as a second plate. This is the first thing to test (SC-005). If it fails, user story 2 goes to the backlog; the others do not depend on it.

**Alternatives considered**: `RegisterCustomTemplates` again (returns without effect for the same folder); a new folder name each time (works around WE and leaves folders behind); changing WE's objects ourselves (deep in its inner workings).

## R2. Reaching props

**Decision**: Props get a layout file like vehicles. No other mechanism.

- WE looks at every object with a prefab and a place in the world, not only at vehicles (`WETemplateUpdateSystem`, query of unchecked objects).
- The layout file is found by the name of the prefab. A name that is not loaded is skipped without an error when the file comes from a mod.
- Props get a random seed from the game (`ObjectGeometryPrefab`, component `PseudoRandomSeed`, `Game.dll` 1.7.0f1), so `PlateNumber` works for them unchanged.

`Prop_Car07` has the same shape and origin as `Car07`: Find It gives it the same meshes (R3).

**Open until the game test**: the cost of plates on many props.

## R3. Linking a prop to its vehicle

**Decision** (2026-12-28, the second one of that day): the prop `Prop_` + name of the vehicle follows its vehicle by a rule; an entry for the prop comes first. `sameAs` stays for all other cases.

- Find It (77240, version folder 62, code read 2026-12-28) makes the props itself, in `AutoVehiclePropGeneratorSystem`: for every prefab with `VehicleData`, also those of mods, it adds a `StaticObjectPrefab` named `"Prop_" + prefab.name` with the same `m_Meshes`. The log of the game used for testing names 208 of them. No package holds such a prefab.
- The list of names in Find It, from which the 56 entries came at first, only maps old names to new ones. It missed 16 of the 72 vehicles supported by then.

**Replaced decision of the same day**: one `sameAs` entry per prop, one visible way instead of two hidden ones. What changed: the origin of the props and their equal shape are known now, and every new vehicle would have needed a second entry.
**Risk**: the rule depends on the names Find It gives. If they change, props lose their plates; vehicles are not affected.

**Alternative considered**: taking over the configuration and changing parts of it. Left out: no case for it is known, and a full entry has only a few lines.

## R4. Format of the files

**Decision**: An object with `formatVersion` and `vehicles` instead of today's bare list. The entries stay as they are, so the values of the 72 vehicles do not change.

**Rationale**: The constitution asks for a version in formats other people use. Moving entries between files is copying lines.

**What has to follow**: `VehiclePositions.cs`, the tests, and two scripts that read or write the list (`cs2-measure-vanilla-plate-positions.py`, `cs2-draw-plate-layouts-on-vehicles-preview.py`). The measuring script keeps entries it did not measure, so the 56 prop entries survive it.

## R5. Unsafe names

**Decision**: Names with characters that are not allowed in file names are refused.

**Rationale**: The mod writes one file per prefab, named after it. A name like `..\..\x` from a file passed on between players could otherwise write outside the folder.

## R6. Recognising K45WE_VehiclePlates

**Decision**: The note shows when the game has loaded a program file named `K45WE_VehiclePlates`, looked up the way the mod already finds WE. It is checked when the options are shown, because the game may load that mod after ours.

**Findings**: version folder 95683_6 holds `K45WE_VehiclePlates.dll` and 61 vehicle layouts, nearly all for vehicles we support too. WE joins the layouts of several mods (`MergeChildren`). So the mod being on is enough for double plates, and no comparison per vehicle is needed.

## R7. Existing WE layouts of vehicle authors

29 of the vehicles looked at have one. They come from two authors: 19 draw logos and texts only, 10 name plate templates of K45WE_VehiclePlates, which are missing while that mod is off. Because WE joins layouts, no exception is needed for either group.
