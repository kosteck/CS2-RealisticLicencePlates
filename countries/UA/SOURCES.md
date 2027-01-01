# Sources and licences: Ukraine

| Item | Source | Licence / status |
|---|---|---|
| `images/` | Own drawing; sizes and content of the blue field from order No. 166 of the Ministry of Internal Affairs of Ukraine of 2 March 2021, edition of 16 December 2025 (z1709-25), <https://zakon.rada.gov.ua/laws/show/z0353-21>, read 2026-12-28; details by eye. Made by `plate-templates/UA-standard/generate-ua-standard-plate-images.py`, which writes the "UA" with the font below | Own work |
| `fonts/UkrainianLicensePlateFont-Regular.ttf` | Version 1.101 (2026-12-18), <https://github.com/klevytskyi/ukrainian-license-plate-font>, commit `43bbcaf6a55184c56f56c9fa734741f2292ed8da`, downloaded 2026-12-28, unchanged. SHA-256 `9fd26a85ca3e39cfb154df40cb55544664ebbb80090d99bd5ce9cf3180d25ec6`. Its author states that it follows annexes 7 and 8 of the order; not compared with the annexes here | SIL OFL 1.1, see `fonts/UkrainianLicensePlateFont-OFL.txt` |
| `country.json`, number patterns, letters and series | The same order: section III, annexes 2, 3 and 5 | The weights are guesses |
| `codes/regions.csv`, codes | Annex 4 of the same order: the first two of the four codes of each region | Facts only, no text taken over |
| `codes/regions.csv`, weights | Populations in units of 100,000, rounded, from the English Wikipedia, "Oblasts of Ukraine", read 2026-12-28. The city of Kyiv is an estimate. Donetsk and Luhansk oblasts, Crimea and Sevastopol have lower weights, which are guesses | Facts only |

Differences from the order, on purpose:

- The reduced plate (300 x 150 mm) is drawn at 76 % and the two-row motorcycle plate (140 x 114 mm) at 131.5 %, to fit the room on the vehicles.
- The motorcycle plate with three rows, the series of trailers, the yellow plates of buses and taxis and the green characters of electric vehicles are left out: the country format, version 1, cannot tell these cases apart.
- `DI` stands for vehicles registered through the Diia app. The other codes without a region (`PD`, `ED`, `DC`) are left out.
