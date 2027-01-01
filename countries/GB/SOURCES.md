# Sources and licences: United Kingdom

| Item | Source | Licence / status |
|---|---|---|
| `images/` | Own drawing, made by `plate-templates/GB-standard/generate-gb-standard-plate-images.py`. White in front, yellow at the back: schedule 2 of SI 2001/561 and DVLA leaflet INF104 (April 2022). 520 x 111 mm and 229 x 178 mm are common sizes, not legal ones; the motorcycle plate is reduced to 83 % | Own work |
| `fonts/BritishLicencePlate.ttf`, `fonts/BritishLicencePlateMotorcycle.ttf` | Own fonts, made by `fonts/british-licence-plate-font/generate-british-licence-plate-font.py`, drawn after schedule 4 of the Road Vehicles (Display of Registration Marks) Regulations 2001, <https://www.legislation.gov.uk/uksi/2001/561/schedule/4> (images `uksi_20010561_en_sld_021` and `_022`, viewed 2026-12-28; not part of this repository) | SIL OFL 1.1, see `fonts/BritishLicencePlate-OFL.txt`. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |
| Number format, age identifiers, letters not used | DVLA leaflet INF104 (April 2022), <https://www.gov.uk/government/publications/vehicle-registration-numbers-and-number-plates> | Facts only |
| Format before 2001 (`A123 BCD`), its letters and the numbers 21 to 999 | English Wikipedia, "Vehicle registration plates of the United Kingdom", read 2026-12-28 | Facts only |
| `codes/areas.csv` | Codes and towns: INF104, page 5. Codes for select issue only (`AH AL BY DR ED EH GO HO MO MR MS MY OK ON OR OS RU SU VD VW WC`) and `MN` (Isle of Man) are left out; that they are select issue is from the same Wikipedia article. `Luton` stands for the office the leaflet calls Borehamwood (`KA` to `KL`), `Reading` for Theale, `London` for Wimbledon, Borehamwood and Sidcup | Facts only. The weights are guesses: population around each town in units of 100,000, from memory |
| Forbidden endings | `ARS`, `ASS`, `BNP`, `BUM`, `DAM`, `GOD`, `JEW`, `KKK`, `SEX`, `SOD` from the same Wikipedia article, the others are our own choice. DVLA's own lists are much longer (over 500 numbers for each new series) | Facts only |

The shares of the years are guesses: 55 % from 2017 to 2026, 32 % from 2009 to 2016, 11 % from 2001 to 2008, 2 % older. The only figure behind them is the average age of about 10 years
of a car in the UK at the end of 2024 (Department for Transport, vehicle licensing statistics 2024). The newest identifier is 76 (September 2026 to February 2027).

Narrow plates show short numbers without a year (`AB 12`, `A 123`, `123 A`), as on older cars and private plates: the current format does not fit on them at full size.
Left out on purpose: the optional band with flag and `UK`, the green field of zero-emission vehicles, the marks of the maker, and Northern Ireland, whose numbers have another format.
