# Research: Plate Slots, Country Format and Numbering

Date: 2026-12-26. Sources, unless stated otherwise:

- **WE code**: read from Write Everywhere 2.2.1.1225. The members the mod calls were also looked up in the installed `BelzontWE.dll` 2.2.2.1225 (R3 lists them).
- **Not seen in game**: everything below about WE is read from code. The first test build (see [quickstart.md](quickstart.md), round 1) proves or refutes it.

One topic has its own file: [number patterns of Poland and Germany](research-number-patterns-poland-germany.md). Source and licence of the German font: `countries/DE/SOURCES.md`.

## R1. How the plates get to WE

**Decision**: The mod writes all WE layout files itself into one folder, `ModsData/RealisticLicencePlates/generated-we-layouts`, and registers this folder once with `TemplatesManagementBridge.RegisterCustomTemplates`. It holds the 72 vehicle layouts and one template per country and slot.

**Rationale**:

- WE keeps exactly one layout folder per mod (`WETemplateManager.RegisterModTemplatesForLoading`, keyed by the assembly name) and reads templates only from its top level. Built-in countries and countries from the user's folder therefore have to end up in the same folder.
- All template files in the folder have to be valid, because WE reads them together (`LoadModSubtemplates_Item`). Files written by the mod from checked data cannot be broken by a country author.
- Country authors describe a plate in millimetres and never see WE's XML, so a change in WE is repaired in one place.
- Templates of a mod are found by the name `RealisticLicencePlates:<template>` without an import into the city (`TryGetTargetTemplate`).

**Alternatives considered**: ready WE files in the mod folder (cannot include the user's countries); copying into WE's own user folder (mixes our files with the player's); country authors write WE XML (one mistake breaks all countries).

## R2. How the country is chosen

**Decision**: Each vehicle layout names its template through a function: `Front`, `Rear`, `NarrowFront`, `NarrowRear`, `Motorcycle` in the class `RealisticLicencePlates.PlateTemplateNames`. The function returns `RealisticLicencePlates:<country>_<slot>` for the vehicle.

**Rationale**:

- The layout reference in WE is a text value with a formula, like the number (`MeshDataPlaceholderXml.layout`). When its value changes, WE replaces the template (`UpdatePlaceholder`, then `UpdateLayouts`).
- WE asks again regularly for plates that are drawn, so another country shows without a restart, a reload or an import.
- The answer is given **per vehicle**. The later list of countries with weights only changes this function, not the layouts.
- An empty answer leaves the place without a plate, as the spec asks for a slot the country does not define.

**Alternatives considered**: writing the files again and calling `ForceReloadLayouts` (reloads the layouts of all mods and rules out several countries at once). It stays the fallback if WE does not follow the changed name in the game.

## R3. Fonts: the one place where the bridge is not enough

**Finding**: A font named in a template of a mod is always looked up in WE's list of font replacements, which the player fills in for each city by hand. Without an entry WE uses its default font (`MapFontAtlasesTemplates`, `GetFontFor`, `TryGetFont`). `FontManagementBridge.RegisterModFonts` only offers the font files for a manual import. WE forgets fonts and replacements at every city load (`FontServer.Deserialize`, `WETemplateManager.Deserialize`).

**Decision (2026-12-26)**: After each city load the mod makes the two settings the player would make by hand, through reflection:

1. `FontServer.RegisterFont(name, data, isWeak: true, scheduleNotify: true)`, private. A weak font is not written to the save. The mod registers a name only if it is not loaded yet; to replace a font it removes the old one first.
2. `WETemplateManager.SetModFontReplacement(modId, font, name)`, internal. It works only after WE has read the templates, so the mod tries again until it succeeds, with a limit and a log entry.

**What gets into the save**: WE writes its replacement list, about a hundred bytes of text for each country. No font data and no data of the mod's own. If the mod is removed, WE has an unused entry.

**Alternatives considered**:

| Alternative | Result |
|---|---|
| Harmony patch on `GetFontFor` | Nothing in the save, but changes WE's behaviour for all callers. Constitution III allows it only if there is no other way |
| Characters as images | Needs no font at all and only the bridge. WE creates its objects for every vehicle with a layout, not only visible ones: 20,600 vehicles in a large city would need about 8 times as many text objects. Kept as the fallback |
| Font under an empty name | Would change the font of other mods too |
| Player imports the font | Breaks FR-016 |
| A bridge method in WE | Best in the long run. The mod would then drop the reflection |

**Members checked in WE 2.2.2.1225 (2026-12-26)**: `FontServer.Instance`, `FontServer.FontExists`, both `RegisterFont`; `WETemplateManager.Instance`, `SetModFontReplacement`; `TemplatesManagementBridge.RegisterCustomTemplates`, `ForceReloadLayouts`; `ImageManagementBridge.RegisterImageAtlas`, `CheckImageAtlasExists`, `EnsureAtlasDeleted`. All present.

**How the members are called (2026-12-26)**: the bridge classes are plain static methods with simple parameters, so reflection is enough. Harmony, which other WE mods use to reach the bridge, is not needed.

**Files read by WE itself (2026-12-26, without the game)**: `WETextDataXmlTree.FromXML` of the installed WE 2.2.2.1225 and 2.1.1.0 read all 82 files written by the compiled mod (72 vehicles, 10 templates); names, formulas, scale and `emissiveIntensity` arrived as written. Both versions have all members listed above that the mod uses. Lettering and switching remain open until round 1.

## R4. Images

**Decision**: One image atlas per country, `Country_<code>`, registered with `ImageManagementBridge.RegisterImageAtlas` when the mod starts. Images of mods need no replacement entry: without one WE uses the original name (`GetAtlasFor`).

**Limits from WE**: atlas name at least 3 characters and with the mod's name at most 60; image names at most 29 bytes; an image at most 2046 x 2046 px.

## R5. Text size

**Decision**: The mod calculates WE's text scale from the wanted height of the capitals in millimetres:
`scale = capital height in m / (1.0125 x r)`, where `r` is the height of the capitals divided by the height of the small "j" above the baseline. The country file gives `r` for each font (1 for ours, because their "j" is a capital J).

**Rationale**: same calculation as `TEXT_SCALE` of the PoC generator, checked: 80 mm gives 0.0790.

**Risk**: a font without a "j" is scaled by its replacement glyph. So our fonts have to have a "j" (`Font.RecalculateBasedOnHeight`), and the country check refuses a font without one. GL-Nummernschild was expected to lack one, but version 2.026 has a "j" with the shape of the capital J, as in our own fonts (checked in the file, 2026-12-26), so `r` is 1 and the font stays unchanged.

## R6. Text functions

WE accepts any public static method with one `Entity` parameter, by class and method name. It calls them on the main thread (`WEUpdateFormulaesJob` is started with `Run`), so the functions may read the game's data directly but have to be quick.

**Risk**: WE lists all available methods once, at the first formula. If the mod's assembly is loaded later, its functions are not found. The game calls `OnLoad` of all mods before it loads the prefabs, and WE needs the prefabs for its vehicle layouts, so this should not happen. Test round 1 checks it.

## R7. Two plates on one vehicle

WE merges the layouts of its own user folder with those of mods (`MergeChildren`). The PoC files in the WE user folder would therefore draw a second plate. They had to be moved out before the first test. Templates left in a city from the PoC are not used by anything and do no harm.

## R8. What stays in a save after the mod is removed

Read in the code of WE 2.2.1.1225 on 2026-12-26, not yet tried in the game.

| Data | In the save? |
|---|---|
| Plate templates of the mod | No. WE saves only templates imported into the city |
| Plates on vehicles | No. WE saves only layouts attached to the object itself (`m_prefabsDataToSerialize`: `WESubTextRef` with `PrefabRef`). Layouts of a prefab are attached in another way (`TARGET_IS_SELF_FOR_PARENT`) |
| Fonts | No. Weak fonts are skipped (`FontServer.Serialize`) |
| Font replacements | **Yes**, a short text for each country. Without the mod WE reads it, does not use it and writes it again |

**Result**: by the code, a player needs no special step before removing this mod. WE looks up replacements only by the name of a mod that uses them.

**Text for the player (FR-024)**, final after test round 1 has shown that a city loads without the mod:

> You can remove this mod at any time. Keep a copy of your save, turn the mod off, load the city and save it. The plates disappear, nothing else changes. Write Everywhere keeps a tiny unused entry in the save; it does no harm.
> Do you want to remove Write Everywhere too? Remove this mod first, then follow the advice of Write Everywhere.

Whether a city loads after WE itself is removed is not known and not a promise of this mod.
