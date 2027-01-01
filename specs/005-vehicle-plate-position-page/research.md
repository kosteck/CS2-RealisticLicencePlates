# Research: Page for Placing Plates on Vehicles

All trials on one computer, 2026-12-29 and 30, game 1.7.0f1, Node.js 24.16.0. "Offline" means tried outside the page.

## R1. Unpacking (zstd)

- **Decision**: fzstd 0.1.1 (2024-03-15, MIT), 24 kB of plain JavaScript.
- **Reason**: models and textures are packed with zstd, which browsers do not all unpack by themselves. In the trial it gave the same data as Python's `zstandard` for 15 textured mods.
- **Not chosen**: the browser's own unpacking (not in all browsers); a WebAssembly build of zstd (needs an exception in the page's security rule).
- Its last release is almost three years old. The format is fixed, so this is accepted.

## R2. Models (meshoptimizer)

- **Decision**: the plain JavaScript decoder that is part of meshoptimizer 1.3.0 (2026-09-25, MIT), `meshopt_decoder_reference.js`. The tools go from 0.22 to the same version.
- **Reason**: the page forbids everything but its own script. The usual decoder uses WebAssembly and would need `wasm-unsafe-eval`. Offline: 46 streams of 9 mods, 0 different; 122 ms instead of 22 ms in all, 49 ms for the slowest model.
- The package does not list this file as an entry point, so the build names it by its path. The version is fixed in `package-lock.json`.
- Both licences ask for their notice in copies: the build puts them into the page (today it removes all licence comments).

## R3. Layout of a package

- **Decision**: port of the Python readers, 1:1, with bones. A `.cok` is a ZIP; only the needed parts of the file are read.
- **Proven**: own model in all 83 mods that have one (one vehicle per mod); textures of 15 mods the same to the pixel, decoded by the graphics card.
- **Checked while reading**: number of vertices against the unpacked size, triangles within the vertices, finite numbers, a size below 40 m, number of texture tiles. If one fails, the vehicle is refused with the reason.
- **Open until step 3**: bones in JavaScript. The calculation is known from `bone_matrices` and `at_rest`.
- Left-hand traffic versions of buses are skipped, as in Python (`LEFT_HAND_TRAFFIC`).

## R4. List of vehicles

- **Decision**: `showDirectoryPicker`, read only. The names and tags in `.cache/Mods/pdx_mods_cache.json` decide which packages are opened; of those only the start of each prefab is read. Mods the list does not know are opened too.
- **Reason**: offline 155 of 831 mods, 357 vehicles, 3.4 s, none of 99 known mods missed. Opening all packages ran out of 4 GB of memory; reading only the start of all prefabs managed 144 of 933 packages in 83 s.
- **Consequence for FR-008** ("not left out silently"): the page says how many mods were not opened because of their tags, and any mod can be opened by its ID.
- **Without the game's list**: all packages, one after another, with progress and a way to stop.
- Chrome and Edge do not block `LocalLow`, but `AppData\Local`, `Roaming` and `Program Files` (Chromium source, main branch, 2026-12-29). Confirmed with the real dialog on 2026-12-30.
- Where the browser cannot open folders: file dialog and drag and drop for single packages.

## R5. Measuring

- **Decision**: port of `measure`, `measure_turned` and `fit` with the same 27 x 13 points and steps of half a degree.
- **Proven offline**: 78 places on 39 vehicles from the same spot: depth the same in all, tilt the same in 77. In the other one (CX-90 front, 163001) all tilts from 1.5 to 9 degrees fit equally well, and rounding errors in the last digits decided. At most 44 ms per place.
- **Rule for ties**: tilts whose cost differs by less than 1e-9 m count as equal, and the one closest to upright wins. Tried on the 78 places: only this one changes (5.5 to 1.5 degrees, depth 0.2 mm). The rule stands in both codes during the comparison, so that SC-003 can be met. Curated positions are not measured again.
- A click gives the spot on the body by the ray through the pixel; x and y come from it, depth and tilt from measuring.

## R6. Showing

- **Decision**: own WebGL 2 code. BC7, the format of the game's textures, is decoded by the graphics card through `EXT_texture_compression_bptc`.
- **Not chosen**: three.js 0.188.0. It could do it, but brings far more than one lit model with one texture needs.
- The plate is drawn on a canvas from `text-places.js` and laid on the model as a picture. The SVG of the countries' part cannot be used for this: a picture made from SVG does not get the page's fonts.

## R7. Vehicles that use a model of the game

- **Decision**: a generated table from the id of a game model to the vehicle that has a curated position, `vanilla-vehicle-model-ids.json`. It holds ids and names only, no part of the game.
- **Found**: of 63 such vehicles on the disk, 38 lead to a vehicle with a position. The other 25 name 9 ids that none of the game's packages checked explains, mostly loaded truck trailers. For them the page says so; "same places as" another vehicle can still be chosen by hand.
- **Corrected on 2026-12-30** (game 1.7.0f1): these 9 ids are prefabs built into `Cities2_Data/resources.assets`. Its object `PrefabsMap` lists the ids of all 49,181 prefabs of the game with the object of each. Trucks and trailers among them have positions; the others are loads such as billboards. The table is made from that list, so it no longer depends on names of files.

## R8. Checks of position files

- **Decision**: written a second time in JavaScript after `VehiclePositionReader.cs`, tested with shared examples like the countries. The existing tolerant JSON reader of the page is used.
- The page knows the curated file and the one opened file, not the rest of the player's folder. It says that an entry in another file may count instead.
- Names that differ only in upper and lower case are a mistake in the mod; the page compares in the same way.

## R9. Pictures for the skill

- **Decision**: JavaScript reads the package and hands points, triangles and the still packed texture blocks to Python, which only draws.
- **Reason**: reading and measuring exist once (FR-027), and the drawing scripts can stay. Pillow decodes BC7.
- **Not chosen**: drawing in Node.js (needs a BC7 decoder and a picture library); pictures of the page from a hidden browser (more moving parts).
- The automatic search for plates on the mesh (`cs2-detect-vehicle-plate-positions.py`) measures models too, so it is ported in step 8. The page does not use it (FR-018).
