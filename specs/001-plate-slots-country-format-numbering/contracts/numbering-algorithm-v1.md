# Contract: Numbering Algorithm, Version 1

The number of a vehicle is calculated again whenever it is needed and is never stored (constitution II). Every change to the steps below changes the numbers in all cities. It therefore needs a new version and the maintainer's approval.

## Input

- `seed`: the vehicle's `PseudoRandomSeed`, 0 to 65,535
- `prefab`: name of the vehicle's prefab, not its index, because indexes change between game starts
- `kind`: `standard`, `narrow` or `motorcycle`
- the country: code, code lists, patterns, home region
- the home region chosen in the options, an entry of a code list

## Random values

All text is UTF-8, all arithmetic is unsigned 64-bit with overflow.

1. `h` = FNV-1a (64 bit) of `country code` + `|` + `prefab` + `|` + `purpose`
2. `state` = `h` XOR (`seed` x 0x9E3779B97F4A7C15)
3. The values come from SplitMix64 started with `state`.
4. A value from 0 to n-1 is `((next >> 32) x n) >> 32`.
5. A draw by weight: `p = (next >> 32) / 2^32 x sum of the weights`, in double precision; the first item whose running sum is greater than `p`.

Each purpose has its own series, so a change in one step does not shift the others: `home`, `entry:<list>`, `code:<list>`, `pattern`, `characters`.

The built-in hash functions of .NET are not used, because their results may differ between versions.

## Steps

1. Draw an entry of the code list by weight.
2. If the list is the home region: draw a value from 0 to 9,999. If it is below share x 10,000, the vehicle gets the chosen home entry instead.
   The entry of step 1 is always drawn, so vehicles from elsewhere keep their number when the player picks another home region.
3. Draw one of the entry's codes, each with the same chance.
4. Of the patterns for `kind`, keep those that allow the code. Draw one by weight.
5. Fill in the characters from left to right.
   A digit group of length n without `allowZero` is a value from 0 to 10^n - 2, plus 1. Each letter is one value.
6. If the result is forbidden by the country, repeat step 5 with the next values of the same series, at most 100 times. The country check makes sure that a pattern can give an allowed number.

A purpose for the later list of countries (`country`) can be added without changing any number.

## Tests

- Fixed examples: a table of inputs and expected numbers, checked in with the code. It fails if the algorithm changes by accident.
- All 65,536 seeds for each kind and each built-in country match a pattern (SC-003).
- 1,000 vehicles drawn from the vehicle kinds and shares found in a large city: fewer than 1 % share a number, average of 100 runs (SC-004).
- 100 vehicles: no leading digit after the code on more than 25 % of the plates (SC-005). With evenly drawn digits the most frequent one is at about 15 % on average, and none of 4,000 simulated samples exceeded 25 %.
