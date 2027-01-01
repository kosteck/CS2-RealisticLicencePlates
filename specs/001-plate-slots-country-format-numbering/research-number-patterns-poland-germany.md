# Research: Number Patterns for Poland and Germany

Date: 2026-12-26. Input for the plan of feature 001 (FR-011 to FR-015, FR-022, SC-003 to SC-005).

**How to read this**

- Each fact has a source key like [PL1]; the URLs are at the end.
- *Calculated*: worked out here from the sourced rule. *Guess* and *not verified* mean exactly that.
- Pattern notation, only for this document: `9` is a digit, `L` is a letter from the country's set, `+` is the gap after the area code. A run of `9` is one digit group.

## 1. Poland

### 1.1 Legal state on 2026-12-26

The regulation of 2024-11-08, Dz.U. 2024 poz. 1709, is in force since 2024-11-30 [PL1]. It was amended three times:

| Amendment | In force | Effect on numbers |
|---|---|---|
| Dz.U. 2025 poz. 939 [PL3] | 2025-07-30 | 3 new district codes (annex 13): wrocławski `WW`, lubelski `VB`, nyski `NX` |
| Dz.U. 2026 poz. 891 [PL4] | codes: one month after 2026-07-03 | 6 new district codes: chełmiński `CE`, `CM`; tarnogórski `TR`, `TN`; olsztyński `OZ`, `OP` |
| Dz.U. 2026 poz. 1582 [PL5] | 2027-01-18 | none, it changes the registration procedure and form |

The patterns in § 30 are unchanged by all three. The code list changed in both 2025 and 2026, so the country data should record the date of the list.

### 1.2 Letters, digits and zero

- Numbers use 25 letters (A to Z without Q) and the digits 0 to 9 (§ 30(1)) [PL2].
- The vehicle part must not use B, D, I, O, Z (§ 31(1)) [PL2]. That leaves 20 letters: `A C E F G H J K L M N P R S T U V W X Y` (*calculated*).
- This ban does not apply to area codes. Codes such as `WB`, `WD`, `WI` and `PO` exist (annex 13) [PL2].
- Every digit group starts at 1, written with leading zeros: `001` to `999`, `01` to `99`, `1` to `9` (§ 30(2)) [PL2]. So 0 is allowed, but **no digit group may be all zeros**. This holds for each group separately, e.g. in `9L999` both the first digit and the last three.

### 1.3 Cars, trucks, buses and trailers

First letter: voivodeship. Second, or second and third letter: district. Then the vehicle part, in the order of § 30(2)(1) [PL2]. The counts are *calculated* with 20 letters.

| Order | Two-letter code | Numbers | Three-letter code | Numbers |
|---|---|---:|---|---:|
| 1 | `99999` | 99,999 | `L999` | 19,980 |
| 2 | `9999L` | 199,980 | `99LL` | 39,600 |
| 3 | `999LL` | 399,600 | `9L99` | 17,820 |
| 4 | `9L999` | 179,820 | `99L9` | 17,820 |
| 5 | `9LL99` | 356,400 | `9LL9` | 32,400 |
| 6 | | | `LL99` | 39,600 |
| 7 | | | `99999` | 99,999 |
| 8 | | | `9999L` | 199,980 |
| 9 | | | `999LL` | 399,600 |
| **Total** | | **1,235,799** | | **866,799** |

**The 100,000 rule holds for both code lengths**, but only if the weights are spread. No single three-letter pattern except the last two reaches it, and `99999` misses it by one.

Weights lower the useful number. The effective count is `1 / sum(share² / numbers)`:

| Weights (in the order above) | Effective count (*calculated*) |
|---|---:|
| Two-letter: 50, 20, 10, 10, 10 | 356,000 |
| Three-letter: 10, 15, 8, 8, 12, 12, 15, 10, 10 | 345,000 |
| Three-letter: all equal | 310,000 |

These weights are a *guess* at a realistic mix. No statistics on patterns in use were found.

**Gap.** There is one gap, between the area code and the vehicle part. It is 42 mm, 40 mm (three letters with `99LL`, `9LL9`, `LL99`) or 35 mm (three letters with `99999`, `9999L`, `999LL`); the validation sticker sits there. Inside the vehicle part the spacing is even, 8 to 14 mm (annex 12, figure 9, p. 61) [PL2].

**Width.** The last three three-letter patterns have 8 characters, are set tighter and start further left (55 mm instead of 68 mm) [PL2]. The layout must cope with 7 and 8 characters.

**Trailers.** They use the same patterns and codes as cars. Differences: a trailer has a single plate (annex 12, 2.4), and reduced plates are only for motor vehicles (§ 26(1)(1)(b)) [PL2]. No separate patterns are needed.

### 1.4 Reduced plates (305 x 114 mm)

The number has **only the voivodeship letter**, no district (§ 27(3), § 30(2)(2)). The gap comes after that letter (figure 10, p. 62) [PL2].

| Order | Pattern | Numbers (*calculated*) |
|---|---|---:|
| 1 | `L+999` | 999 |
| 2 | `L+99L` | 1,980 |
| 3 | `L+9L9` | 1,620 |
| 4 | `L+L99` | 1,980 |
| 5 | `L+9LL` | 3,600 |
| 6 | `L+LL9` | 3,600 |
| 7 | `L+L9L` | 3,600 |
| **Total per voivodeship letter** | | **17,379** |

The first `L` in this table is the voivodeship letter and is not counted. The PoC sample `W 1A2` is pattern 3.

**This is far below 100,000.** If all 1,000 vehicles of SC-004 had reduced plates with one letter, about 5.6 % would share a number (*calculated*). The share stays under 1 % up to about 175 such vehicles. Only 7 of the 72 vehicle kinds use narrow slots, so SC-004 may still hold for a normal mix, but this needs the offline test. Weights should follow the size of the patterns; equal weights reduce the effective count to about 14,150.

### 1.5 Motorcycles and mopeds

Both use the same patterns (§ 30(2)(3)) [PL2]. Counts are *calculated*.

| Order | Two-letter code | Numbers | Three-letter code | Numbers |
|---|---|---:|---|---:|
| 1 | `9999` | 9,999 | `L999` | 19,980 |
| 2 | `999L` | 19,980 | `99LL` | 39,600 |
| 3 | `99L9` | 17,820 | `9L99` | 17,820 |
| 4 | `9L99` | 17,820 | `99L9` | 17,820 |
| 5 | `L999` | 19,980 | `9LL9` | 32,400 |
| 6 | `99LL` | 39,600 | `LL99` | 39,600 |
| 7 | `9LL9` | 32,400 | `L99L` | 39,600 |
| 8 | `LL99` | 39,600 | `L9LL` | 72,000 |
| **Total** | | **197,199** | | **278,820** |

**Rows.** Upper row: the whole area code (2 or 3 letters). Lower row: the whole vehicle part, always 4 characters (figures 14 and 16, pp. 66 and 68) [PL2]. The split is always at the gap, never at a fixed position. WE's cut in the middle of the number is therefore wrong for three-letter codes.

### 1.6 Codes

**Official list:** annex 13, pp. 79-88 of the PDF, columns 4 (voivodeship) and 5 (district) [PL2]. Numbers below were counted by a script from the PDF table and are *calculated*.

| | Original 2024 text | With the 2025 and 2026 amendments |
|---|---:|---:|
| Districts, including cities with district rights | 380 | 380 |
| Area codes (first voivodeship letter only) | 428 | 437 |
| of which two-letter / three-letter | 92 / 336 | 92 / 345 |
| Districts with several codes | 25 | 31 |

- One district can have several codes. Warsaw has 15, Piaseczno 4, Kielce district 4.
- Seven voivodeships have a second letter: D/V, K/J, W/A, R/Y, G/X, S/I, P/M (annex 13). It is used only after the first letter is exhausted, separately for each plate type (§ 31(3)) [PL2]. Which second letters are already in use was *not verified*. Proposal: leave them out for cars.
- No code appears twice.
- The regulation does not say which Warsaw code belongs to which part of the city.

**Consequence for the format:** a home region is a *district*, and a district can have several codes. The list entry needs a name, a weight and one or more codes.

### 1.7 Weights

**Proposal:** registered passenger cars per district, GUS Local Data Bank (BDL), variable 32561, level 5, year 2025. The API returns exactly 380 districts for it, e.g. Warsaw 1,404,969, Kraków 521,108, Sanok district 50,405 [PL6].

- Licence: CC BY 4.0, stated in the metadata of this subgroup [PL7]. The source (GUS) must be named; add it to `SOURCES.md`.
- Do not use variable 32553 (all vehicles): its district data in the API is from 2002 only.
- A district's weight is split equally between its codes. This is a *guess*; no statistics per code were found.

**How a script could derive the list**

1. Read the table of annex 13, pp. 79-88, with a table-aware PDF reader. Plain text extraction shifts the columns against each other, so it gives wrong pairs. On p. 88 the first two columns are missing, so the columns move by two. The HTML version of the act does not contain the annex.
2. Take the voivodeship from the numbered heading rows and the first letter from column 4.
3. Apply the 9 added codes from the two amendments as a small, dated patch table.
4. Get variable 32561 from the BDL API, 100 rows per page, 4 pages.
5. Join by voivodeship **and** name. Names repeat across voivodeships (e.g. brzeski, bielski, tomaszowski). BDL writes cities as `Powiat m. Kraków`. Digits 3-4 of the BDL unit id look like the voivodeship number (*inferred* from examples).
6. Stop with an error unless there are 380 districts, 437 codes, no duplicates and no district without a match.

## 2. Germany

### 2.1 Pattern rules

- A number is a district code of 1 to 3 letters plus an identification number (FZV § 9(1)) [DE1].
- Letters: A to Z without Ä, Ö, Ü, one or two of them (FZV annex 1, no. 1) [DE2]. I, O and Q are allowed by the text. Some districts are said to avoid them in ordinary ranges [DE3]; no general rule was found.
- At most **8 characters** in total, code included (FZV annex 4, section 1) [DE4].
- Numbers have no leading zeros: the ranges start at 1, 100 and 1000 (annex 1, no. 2) [DE2].

| Group (annex 1) | Letters and number | Numbers (*calculated*) |
|---|---|---:|
| a | 1 letter, 1-999 | 25,974 |
| b | 2 letters, 1-99 | 66,924 |
| c | 2 letters, 100-999 | 608,400 |
| d | 1 letter, 1000-9999 | 234,000 |
| e | 2 letters, 1000-9999 | 6,084,000 |

| Code length | Groups that fit in 8 characters | Numbers per code | Without the five banned pairs |
|---|---|---:|---:|
| 1 or 2 letters | a to e | 7,019,298 | 6,969,303 |
| 3 letters | a to d | 935,298 | 930,303 |

The 100,000 rule holds with a wide margin. Suggested weights (*guess*): a 5, b 10, c 45, d 15, e 25 for short codes (effective about 1.46 million); a 10, b 15, c 55, d 20 for three-letter codes (about 720,000).

**Gaps.** On one-line plates: about 24 to 30 mm between code and identification number, 8 to 10 mm between characters of one group (annex 4) [DE4]. There is also a gap between the letters and the digits of the identification number; its exact size was *not verified*. Text form: `B AB 1234`.

### 2.2 Forbidden combinations

- Neither the identification number nor its combination with the code may offend public decency (§ 9(1)) [DE1]. The paragraphs and annexes read here contain no list.
- `HJ`, `KZ`, `NS`, `SA`, `SS` are not issued anywhere in Germany, by nationwide agreement (Brandenburg interior ministry, June 2026) [DE5]. A parliament paper from Lower Saxony (2021) counts `NS` as an additional ban of that state [DE6].
- Lower Saxony also bans `AH 18`, `AH 88`, `HH 18`, `HH 88`, `AH 1933`, `HH 1933` (decree of 2021-05-20) [DE6]. Brandenburg blocks further combinations, among them `BH 28` and `C 18` [DE5].
- The ban can also arise across the gap. Nuremberg does not issue `N-S...` and `N-PD...` [DE7].

**Proposal for the trial:** ban the five pairs, both as the letters of the identification number and when code plus letters form the pair (`S-A`, `S-S`, `K-Z`, `H-J`). Also ban the six Lower Saxon combinations for all codes. Applying them to all of Germany is our choice, not a rule.

### 2.3 Other plates

| Kind | Finding |
|---|---|
| Motorcycle | Two rows: code above, identification number below. 200 mm high, 180 to 220 mm wide (annex 4) [DE4]. Annex 1 has no separate patterns [DE2]. |
| Reduced, 255 x 130 mm | Two rows, same split. Only for light motorcycles and some special vehicles, or if a normal rear plate is impossible or too costly [DE4]. It is **not** a match for the Polish-style narrow plate, which is one-line. |
| Trailer | Rear plate only (§ 12(5)) [DE8]. Annex 1 names no separate patterns for trailers [DE2]. |
| Seasonal, `H`, `E` | Out of scope. They shorten the allowed length and add a suffix or a field [DE4]. |

For narrow and motorcycle slots, short numbers look best: groups a and b, or a to c. Groups a and b give 92,898 numbers per code, a to c 701,298 (*calculated*). **Recommendation: a to c.** How many characters fit on the slot must be checked with the font.

### 2.4 Trial codes

Codes and districts: [DE9]. All are free of umlauts and include one-, two- and three-letter codes. The weight is the population in units of 100,000, rounded, at least 1.

| Code | Name | Population | Date | Weight |
|---|---|---:|---|---:|
| `B` | Berlin | 3,677,472 | 2021-12-31 [DE10] | 37 |
| `HH` | Hamburg | 1,906,411 | 2021-12-31 [DE10] | 19 |
| `M` | München | 1,487,708 | 2021-12-31 [DE10] | 15 |
| `H` | Region Hannover | 1,141,128 | 2025-12-31 [DE11] | 11 |
| `K` | Köln | 1,073,096 | 2021-12-31 [DE10] | 11 |
| `F` | Frankfurt am Main | 759,224 | 2021-12-31 [DE10] | 8 |
| `S` | Stuttgart | 626,275 | 2021-12-31 [DE10] | 6 |
| `HB` | Bremen | 563,290 | 2021-12-31 [DE10] | 6 |
| `DD` | Dresden | 555,351 | 2021-12-31 [DE10] | 6 |
| `ERZ` | Erzgebirgskreis | 315,274 | 2025-12-31 [DE12] | 3 |
| `MTK` | Main-Taunus-Kreis | 238,783 | 2025-12-31 [DE13] | 2 |
| `GAP` | Garmisch-Partenkirchen | 89,350 | 2025-12-31 [DE14] | 1 |

The population figures were read on Wikipedia and their dates are mixed. That is enough for a trial. For the full German feature use one of these instead:

- KBA table FZ 1, vehicles per registration district, as of 1 January [DE15]. KBA open data is under Datenlizenz Deutschland - Namensnennung 2.0 [DE16]; that this covers the FZ 1 file was *not verified*. The file was not opened.
- Destatis Genesis-Online, same licence [DE17]; that it has the population per district was *not verified*.

**Official code list:** codes are set by the transport ministry and published in the Bundesanzeiger (§ 9(3)) [DE1]. The ministry links to a KBA leaflet, dated 2022-01-11 [DE18]; the leaflet itself could not be opened. An unofficial list has about 690 codes [DE9].

## 3. What a pattern language needs

### 3.1 Other countries in brief

| Country | Cars | Motorcycles | Trailers |
|---|---|---|---|
| UK | 2 letters (area) + 2 digits (age), space, 3 random letters. No I, Q, Z in the area part; Z only among the random letters [UK1] | Same number in two rows, split after the digits [UK1] | *Not verified:* a trailer shows the number of the towing vehicle |
| Ukraine | 2 letters (region, several codes each), 4 digits without 0000, 2 letters. Only 12 letters: A B C E H I K M O P T X [UA1] | Three-line plates 220 x 174 mm exist [UA1]; format *not verified* | As cars, last letter pair begins with X [UA1] |
| France | `AA-001-AA`, national series, digits 001-999, no I, O, U, no SS; WW reserved as first pair [FR1] | *Not verified* | *Not verified* |
| Italy | 2 letters, 3 digits, 2 letters, national series, no I, O, Q, U [IT1, IT2] | 2 letters, 5 digits [IT2] | As cars, with the reserved letter X [IT2] |

### 3.2 Features tested against each country

"Yes" means the country needs the feature, "-" that it does not, "?" not verified.

| Feature | PL | DE | UK | UA | FR | IT |
|---|---|---|---|---|---|---|
| Fixed characters | - | - | - | X for trailers | hyphens | X for trailers |
| Digits | Yes | Yes | from a list | Yes | Yes | Yes |
| Letters from a set | 20 letters | 26 | Yes | 12 | 23 | 22 |
| Code from a list | Yes | Yes | Yes | Yes | - | - |
| Patterns limited to certain codes | by code length | by code length | - | - | - | - |
| Weights for patterns | Yes | Yes | - | - | - | - |
| Weights for codes | Yes | Yes | Yes | Yes | - | - |
| Excluded values | zero groups | letter pairs, also with the code | - | 0000 | 000, SS, WW | ? |
| Row split | after the code | after the code | after the age | 3 rows | ? | ? |
| Spaces | one | two | one | two | hyphens | two |

### 3.3 Features missing in the current list

1. **Several codes per list entry** (PL, UK, UA; some German districts). FR-015 speaks of a code with a name and a weight. The home region must be the district, not the code.
2. **A second value per entry, or a part of the code** (PL). Reduced plates show only the voivodeship letter. The home region must still decide it: Kraków `KR` gives `K`. Simple solution: each entry may carry several named values, e.g. `area` and `voivodeship`.
3. **Number ranges with or without leading zeros** (PL `001`-`999`, DE `1`-`999`). A range with a minimum, a maximum and a width covers this and also "no zero group" (PL, UA, FR).
4. **More than one list in a pattern** (UK). The age identifier is a second weighted list next to the area.
5. **A set per position** (UK, FR, IT). The area part and the random part of a UK number use different letters. French and Italian series run in order, so a realistic first letter comes from the part already issued.
6. **Bans on the joined text** (DE). `S` + `A 123` must be caught as `SA`. A ban needs to say whether it means the letters only, the letters with a number, or the code plus the letters. On a hit, the generator must pick again in a repeatable way, so that the same vehicle keeps its number.
7. **Limits by code length** (PL, DE). "Codes with three letters" is enough; a list of codes per pattern is not needed.
8. **The row split as a mark in the pattern**, at any place, not at a fixed character count.

### 3.4 What would not fit

- **Ukraine, motorcycles:** three rows; FR-008 allows two.
- **Ukraine and Italy, trailers:** own patterns for trailers. Slots do not tell a car from a trailer, so the program would have to pass on a general vehicle class. Poland and Germany do not need it. The plan should at least not rule it out.
- **UK, trailers:** if they show the number of the towing vehicle, this contradicts the spec (a trailer shows its own number) and needs the link between the vehicles.
- **France:** the department number and region logo in the right band are independent of the number [FR1]. This is a second text field and an image chosen per vehicle, not a number pattern.
- **UK, age:** a real age identifier depends on the age of the car, which our seed does not tell. A weighted random choice is good enough.
- **Order of issue:** real numbers are issued in sequence. The generator picks at random, so a plate may show a number not issued yet. This would hardly be noticed in the game (*guess*).

### 3.5 Recommendation

Build items 1, 2, 3, 6, 7 and 8 now; Poland and Germany need them. Items 4 and 5 cost little if a pattern is a list of parts, where each part names its own set or list. Leave trailers, three rows and extra bands for later format versions.

## 4. Not verified

- Which second voivodeship letters (V, J, A, Y, X, I, M) are in use, and for which plates.
- How common each Polish and German pattern is on the road; all pattern weights are guesses.
- How vehicles are spread over the codes of one Polish district.
- The current official German code list, and the KBA FZ 1 figures and their licence.
- Exact gap between letters and digits on German plates.
- German motorcycle plate width: annex 4 was read through a summary that gave 180-220 mm in one place and up to 340 mm in another.
- The German rules were read on the consolidated text online. Two Bundesrat papers of 2025 and 2026 on the FZV (622/25, 24/26) could not be opened, so planned changes are unknown.
- France: the decree itself could not be opened (HTTP 403), only Wikipedia. The Italian and Ukrainian formats also rest partly on Wikipedia, which marks its Ukrainian section as outdated.
- Italian motorcycles and trailers: Wikipedia gives 2 letters + 5 digits for motorcycles and the car format for trailers. The regulation's annex XII as read on [IT1] gave the car format for motorcycles and 2 letters + 5 digits for trailers. The sources disagree.
- UK rules come from the April 2020 edition of INF104, not the current one.

## 5. Sources

All read on 2026-12-26.

| Key | Source |
|---|---|
| PL1 | Metadata and amendments: https://api.sejm.gov.pl/eli/acts/DU/2024/1709 |
| PL2 | Dz.U. 2024 poz. 1709: https://isap.sejm.gov.pl/isap.nsf/download.xsp/WDU20240001709/O/D20241709.pdf |
| PL3 | https://api.sejm.gov.pl/eli/acts/DU/2025/939/text.pdf |
| PL4 | https://api.sejm.gov.pl/eli/acts/DU/2026/891/text.pdf |
| PL5 | https://api.sejm.gov.pl/eli/acts/DU/2026/1582/text.pdf |
| PL6 | https://bdl.stat.gov.pl/api/v1/data/by-variable/32561?unit-level=5&year=2025&format=json&page-size=100&lang=pl |
| PL7 | https://bdl.stat.gov.pl/bdl/metadane/metryka/1733?lang=en |
| DE1 | FZV § 9: https://www.gesetze-im-internet.de/fzv_2023/__9.html |
| DE2 | FZV annex 1: https://www.gesetze-im-internet.de/fzv_2023/anlage_1.html |
| DE3 | https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Germany |
| DE4 | FZV annex 4: https://www.gesetze-im-internet.de/fzv_2023/anlage_4.html |
| DE5 | https://mik.brandenburg.de/sixcms/media.php/9/Faltblatt_6_2026_Missbrauch_von_Kfz_Kennzeichen.pdf |
| DE6 | https://www.landtag-niedersachsen.de/drucksachen/drucksachen_18_10000/09501-10000/18-09647.pdf |
| DE7 | https://www.lto.de/recht/hintergruende/h/kfz-kennzeichen-sittenwidrig-kz-hj-ns |
| DE8 | FZV § 12: https://www.gesetze-im-internet.de/fzv_2023/__12.html |
| DE9 | Unofficial list: https://www.bussgeldkatalog.org/autokennzeichen/deutschland/ |
| DE10 | https://en.wikipedia.org/wiki/List_of_cities_in_Germany_by_population |
| DE11 | https://en.wikipedia.org/wiki/Hanover_Region |
| DE12 | https://en.wikipedia.org/wiki/Erzgebirgskreis |
| DE13 | https://en.wikipedia.org/wiki/Main-Taunus-Kreis |
| DE14 | https://en.wikipedia.org/wiki/Garmisch-Partenkirchen_(district) |
| DE15 | https://www.kba.de/DE/Statistik/Fahrzeuge/Bestand/ZulassungsbezirkeGemeinden/zulassungsbezirke_node.html |
| DE16 | https://www.kba.de/DE/Service/OpenData/opendata_node.html |
| DE17 | https://www.destatis.de/DE/Service/Impressum/copyright-genesis-online.html |
| DE18 | https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/ueberblick-ueber-die-kraftfahrzeugkennzeichen.html |
| UK1 | DVLA INF104, April 2020, copy: https://www.tennantsuk.com/wp-content/uploads/2020/04/INF104-APRIL2020.pdf |
| UA1 | https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Ukraine |
| FR1 | https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_France |
| IT1 | Italian regulation, annex XII to art. 257: https://www.patente.it/normativa/appendice-xii-articolo-257?idc=1078 |
| IT2 | https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_Italy |
