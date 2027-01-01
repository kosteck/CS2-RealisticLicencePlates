# Polish Licence Plate font

Typefaces of Polish car and motorcycle plates, drawn from the dimensions in Dz.U. 2024 poz. 1709 (figures 7 and 27).
Contains A-Z without Q, digits and space; lower case maps to capitals.

- `PolishLicencePlate.ttf`: spacing of the 520 mm plate
- `PolishLicencePlateReduced.ttf`: spacing of the 305 mm plate
- `PolishLicencePlateMotorcycle.ttf`: characters of the two-row 190 x 150 mm plate

Scale: capitals are 800 of 1000 font units high, 80 mm on car plates and 45 mm on motorcycle plates.
Terminal cut angles (C, G, J, S, 2, 3, 5) are not given in the regulation and are the authors' interpretation.
So are 3, 5 and 8 of the motorcycle variant, which follow the construction of the car digits.

Regenerate: `python generate-polish-licence-plate-font.py` (needs fontTools). Licence: SIL OFL 1.1, see `OFL.txt`.
