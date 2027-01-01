# How to Add Plates to a Vehicle or Prop

A small text file tells the mod where the plates sit. You need no programming and no change to the vehicle. There are two ways to make the file:

- **In the RLP Editor** (easier): you see the vehicle in 3D and click where the plate belongs. Start here. First look at the [list of vehicles](supported-vehicles.md) that have plates already.
- **By hand**, in a text editor: for vehicles the editor cannot show, such as those of the game itself, and for props. See [By hand](#by-hand).

Both give the same kind of file, and the editor opens files made by hand.

## In the RLP Editor

The RLP Editor comes with the mod: press "Open the editor for vehicles and countries" in the options of the mod. It opens in your browser; Edge or Chrome is best. It needs no internet connection, only reads the folder of the game and sends nothing anywhere.
It is one file, `cs2-realistic-licence-plates-editor.html`, in the folder of the mod. You can also open it by a double click while the game is closed.

### 1. Find your vehicle

1. Choose "Vehicles" at the top and press "Copy path".
2. Press "Game folder…". Click the address bar at the top of the window, paste the path, press Enter and then "Select folder". Allow the page to view the files.
3. Choose a vehicle from the list. You can search by name, author or mod ID, and show only vehicles with plates, without plates, or changed by you.

Firefox cannot open the folder of the game. There, press "Open one mod…" and choose the `.cok` file of a mod, or drop it onto the page. Where the files are: [Finding the name of a prefab](#finding-the-name-of-a-prefab).

### 2. Place the plates

1. Choose the size: "Long" for most vehicles, "Narrow" where there is little room, "Motorcycle" for two-wheelers, "None" for no plates.
2. Click on the front and on the rear where the plate belongs. The editor measures depth and tilt, so that the plate lies on the body.
3. Correct it with the sliders or numbers: height, sideways, depth, tilt, and turn for a plate beside the middle of a rounded bumper.

- An orange frame and a text warn when the body covers the plate, when it hangs in the air, does not lie on the body or is wider than the vehicle. It is only advice, you can go on.
- "Same places for other vehicles…" gives the same plates to other versions of the vehicle. They follow later changes.
- A mod that only repaints a vehicle of the game shows no picture. The editor offers the places of that vehicle instead.
- "Undo" takes back one step. "Reset to mod default values" drops what you set, so the plates that come with the mod count again. "Reset and remove" is for vehicles the mod has no plates for.
- "Show plates of" changes only the picture. The places are the same for every country.

### 3. Take the file into the game

1. Press "Download file…". The window names plates that may look wrong and entries the mod would leave out.
2. Follow the steps there: put the file into the folder of the mod and press "Reload vehicle files" in the options, or start the game.

To change something later, press "Open position file…" first. The new file then holds everything, and you can delete the old one. If both stay, the older one counts for vehicles that are in both.
The editor asks before you close it with changes that are not downloaded.

## By hand

### Quick start

1. Start the game once with the mod. It makes this folder:

       %USERPROFILE%\AppData\LocalLow\Colossal Order\Cities Skylines II\ModsData\RealisticLicencePlates\vehicles

2. Put a file there, with any name that ends in `.json`, e.g. `my-vehicles.json`:

```json
{
  "$schema": "vehicle-positions-format-v1.schema.json",
  "formatVersion": 1,
  "vehicles": [
    {
      "prefab": "MyCar01",
      "kind": "standard",
      "front": { "position": [0.0, 0.42, 2.30], "tiltUpDegrees": 0 },
      "rear": { "position": [0.0, 0.75, -2.38], "tiltUpDegrees": 5 }
    },
    { "prefab": "MyCar01_Red", "sameAs": "MyCar01" },
    { "prefab": "MyShowCar", "plates": false }
  ]
}
```

3. Start the game, or press "Reload vehicle files" in the options of the mod while your city runs.

If a file has a mistake, the options name it and `Logs/RealisticLicencePlates.log` gives the vehicle and the reason. The other vehicles are not affected.

### The three kinds of entries

| Entry | What it does |
|---|---|
| `kind` with `front`, `rear` or both | plates in these places |
| `sameAs` | the prefab takes everything from another one, e.g. a second version of a car. If that one changes, this one changes too |
| `"plates": false` | no plates on this prefab |

An entry counts for all vehicles of that model, not for a single one in the city.

The mod Find It makes a prop of every vehicle, named `Prop_` and the name of the vehicle, e.g. `Prop_MyCar01`. It gets the plates of its vehicle by itself. Only a prop that should differ needs an entry, e.g. `{ "prefab": "Prop_MyCar01", "plates": false }`.

- `kind`: `standard` for long plates, `narrow` for vehicles with little room, `motorcycle` for two-wheelers (rear only).
- `position`: three numbers in metres from the origin of the model: to the right, up, to the front. So the rear plate has a negative third number. It is the centre of the plate.
- `tiltUpDegrees`: how far the plate looks up. 0 is upright.
- `turnRightDegrees`: only for a plate that does not look straight ahead or back, e.g. one beside the grille on a rounded bumper. Positive turns it to the right of the vehicle, negative to the left.

### Finding the name of a prefab

The name must be exactly the one in the game, with upper and lower case. It is written in the package of the vehicle:

1. Mods from Paradox Mods lie in `Cities Skylines II\.cache\Mods\pdx_mods`, one folder per mod, which starts with the number from the web address of the mod.
2. Copy the `.cok` file from there to another folder and change the ending of the copy to `.zip`.
3. Open it. The text file that ends in `.Prefab` has a line `"name": "..."`. Files with `Mesh` in the name are not the vehicle.

### Finding the position

If the editor can show the vehicle, place the plates there. Otherwise take the values of a similar vehicle from `vehicle-plate-positions.json` in the folder of the mod. Then change them step by step: save the file, press "Reload vehicle files", look at the vehicle.
Change height and tilt first. If the plate is not visible, it is inside the body: make the third number larger in front, or smaller (more negative) at the back.

Reloading takes a while, because Write Everywhere reads the texts and pictures of all mods again. They may disappear for that time.

A new vehicle has no plates? The name may be wrong, also in upper and lower case. After a city has loaded, the log `RealisticLicencePlates.log` names each entry of yours whose prefab is not in the game.

## One file or many

Both give the same. To merge files, move the entries into one `vehicles` list. To pass a vehicle on, give away a file with only that entry.

- Your entry comes before the one of the mod.
- Subfolders are read too, so a pack of files can keep its own folder.
- If a prefab is in several of your files, the first file by name counts. Files directly in `vehicles` come before those in subfolders.
- An update of the mod never changes your files. Your places keep counting, also if the update has better ones: to go back, remove the entry.
