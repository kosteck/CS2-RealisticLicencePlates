# British Licence Plate font

Typefaces of British car and motorcycle plates, drawn from schedule 4 of the Road Vehicles (Display of Registration Marks) Regulations 2001 (SI 2001/561).
Contains A-Z without Q, digits and space; lower case maps to capitals.

- `BritishLicencePlate.ttf`: characters 79 mm high, 50 mm wide, stroke 14 mm, 11 mm apart
- `BritishLicencePlateMotorcycle.ttf`: characters 64 mm high, 44 mm wide, stroke 10 mm, 10 mm apart

Scale: capitals are 800 of 1000 font units high.
Heights, widths, strokes and gaps come from schedule 3, table B. The regulations give no other measures: the rest is read from the drawings by eye.
The drawings have no 0 and no I; here 0 looks like O and I like 1.

Regenerate: `python generate-british-licence-plate-font.py` (needs fontTools); add `../../countries/GB/fonts` for the copies of the mod.
Licence: SIL OFL 1.1, see `OFL.txt`.
Source of the shapes: <https://www.legislation.gov.uk/uksi/2001/561/schedule/4>. Contains public sector information licensed under the
[Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
