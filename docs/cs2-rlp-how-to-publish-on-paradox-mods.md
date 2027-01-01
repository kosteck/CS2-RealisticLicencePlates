# How to Publish Realistic Licence Plates on Paradox Mods

Read on 2026-12-30 from the toolchain of game version 1.7.0f1 (`Mod.targets`, `ModPublisher.dll`) and from the mod Locomotive Always Leads (172430), published the same way. Only the maintainer publishes.

One command builds the mod and starts the toolchain's `ModPublisher.exe`. It uploads the fresh build in `artifacts/mod` together with everything in `src/RealisticLicencePlates/Properties/PublishConfiguration.xml`. It signs in with the account that is signed in to Paradox Mods in the game; no password is typed anywhere.

## Before the first publication (done 2026-12-31)

- [x] Removal of the mod tried in the game, as the description promises
- [x] Screenshots: eight pictures in `docs/cs2-rlp-paradox-mods-screenshots`, in the order of `PublishConfiguration.xml`. At most 10, at most 2 MB each
- [x] Tests of the page and of the mod pass, `git status` is clean
- [x] Once: `npm --prefix country-and-vehicle-editor-page ci`

## First publication

**Done on 2026-12-31: version 1.0.0, mod ID 175678. Do not run `PublishNewMod` again, it is meant for new mods only.** Open: steps 4 and 5.

1. Be signed in to Paradox Mods in the game (once is enough), then close the game.
2. In the folder of the repository:

       dotnet publish src/RealisticLicencePlates -c Release -p:PublishProfile=PublishNewMod -tl:off

   This publishes; there is no second question. Without `-tl:off` the output hides the messages of the publisher, including the ID of the mod.
3. (Done 2026-12-31.) Write the ID from the output into `<ModId Value="" />` in `PublishConfiguration.xml` and commit. Without it, the next command would make a second mod.
4. A new mod starts as Hidden: only its author sees it and can subscribe to it ([Paradox Mods, Dev Diary #3](https://mods.paradoxplaza.com/news/dev-diary-3), 2026-11-10). The publisher has no setting for it. Check the page and try the mod.
   Before that, remove the local copy from the game's `Mods` folder, otherwise the game finds the mod twice (done 2026-12-31).
5. Make it visible with "Change Visibility", on the website or in the game. The release date is set to that moment.

## Later

| What | Command |
|---|---|
| New version (raise `ModVersion` and `Version` in the csproj, write `ChangeLog`) | `dotnet publish src/RealisticLicencePlates -c Release -p:PublishProfile=PublishNewVersion -tl:off` |
| Only texts and pictures | `dotnet publish src/RealisticLicencePlates -c Release -p:PublishProfile=UpdatePublishedConfiguration -tl:off` |

Both replace the description on Paradox Mods with the one in the file. The page may have been edited on the website since: compare it with the file first and bring such changes into the file.

## Good to know

- "Only texts and pictures" also sends `ModVersion` and `ChangeLog` (read in `ModPublisher.dll`, 2027-01-01). Raise them only when the new version itself goes out.
- The package leaves out the `.pdb` files and the Burst libraries: the code uses no Burst, and they hold paths of the computer that built them.
- Publishing stops with an error if `IncludeTestCountries` or `DeployToGame` is set.
- The publisher knows an optional element `<AiTag Value="..." />` (disclosure of the use of AI). The valid values are only known to the server; it lists them if a value is unknown (read from its texts, not tried).
