"""Third implementation of the numbering algorithm, only for tests. Neither the mod nor the page uses it.

Written from specs/001-plate-slots-country-format-numbering/contracts/numbering-algorithm-v1.md, not from the C# code, so that
neither side is tested against itself. Takes the countries as correct and checks nothing.

    python tests/shared-country-examples/calculate-number-checksums.py            checksums of all countries, checks the examples
    python tests/shared-country-examples/calculate-number-checksums.py --examples also writes the numbers of the examples anew

Run it after every change to the data of a country.
"""
import csv
import hashlib
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from decimal import ROUND_HALF_EVEN, Decimal
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
EXAMPLES = HERE / "number-examples.json"
CHECKSUMS = HERE / "number-checksums-all-seeds.json"
VEHICLES = ["Car01", "Motorbike01"]
KINDS = ["standard", "narrow", "motorcycle"]

BITS = 2 ** 64 - 1
GOLDEN = 0x9E3779B97F4A7C15


def fnv1a(text):
    value = 0xCBF29CE484222325
    for byte in text.encode("utf-8"):
        value = ((value ^ byte) * 0x100000001B3) & BITS
    return value


class Series:
    """SplitMix64; every value is the upper half."""

    def __init__(self, start, seed):
        self.state = start ^ (seed * GOLDEN & BITS)

    def next(self):
        self.state = (self.state + GOLDEN) & BITS
        z = self.state
        z = ((z ^ z >> 30) * 0xBF58476D1CE4E5B9) & BITS
        z = ((z ^ z >> 27) * 0x94D049BB133111EB) & BITS
        return (z ^ z >> 31) >> 32

    def below(self, count):
        return self.next() * count >> 32

    def by_weight(self, weights):
        point = self.next() / 2 ** 32 * sum_in_order(weights)
        running = 0.0
        for index, weight in enumerate(weights):
            running += weight
            if running > point:
                return index
        return len(weights) - 1


def sum_in_order(values):
    """Python's sum() corrects rounding errors since 3.12, the contract means plain double precision."""
    total = 0.0
    for value in values:
        total += value
    return total


def parts_of(pattern):
    if pattern.get("parts") is not None:
        return pattern["parts"]
    parts = []
    for piece in re.findall(r"9+|L+| |\{[^}]+\}", pattern["pattern"]):
        if piece[0] == "9":
            parts.append({"digits": len(piece)})
        elif piece[0] == "L":
            parts.append({"letters": len(piece)})
        elif piece == " ":
            parts.append({"gap": True})
        else:
            name, _, column = piece[1:-1].partition(".")
            parts.append({"code": name, "value": column or None})
    return parts


class Numbers:
    def __init__(self, files, home=None):
        country = json.loads(files["country.json"])
        self.code = country["code"]
        self.letters = country.get("letters") or "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
        self.forbidden = [re.compile(rule) for rule in country.get("forbidden") or []]
        self.lists = {}
        for name, entry in (country.get("codeLists") or {}).items():
            rows = [{k.strip(): v.strip() for k, v in row.items()} for row in csv.DictReader(files[entry["file"]].splitlines())]
            for row in rows:
                row["weight"] = float(row.get("weight") or 1)
                row["codes"] = row["codes"].split()
            self.lists[name] = rows
        self.home_list = self.home = None
        if country.get("homeRegion"):
            region = country["homeRegion"]
            self.home_list = region["list"]
            by_name = {row["name"]: row for row in self.lists[self.home_list]}
            self.home = by_name.get(home) or by_name[region["default"]]
            self.home_steps = int(Decimal(region["share"] * 10000).to_integral_value(ROUND_HALF_EVEN))
        self.patterns = {kind: [dict(p, parts=parts_of(p), weight=p.get("weight") or 1) for p in patterns] for kind, patterns in country["numbers"].items()}
        self.starts = {}

    def series(self, purpose, vehicle, seed):
        key = f"{self.code}|{vehicle}|{purpose}"
        if key not in self.starts:
            self.starts[key] = fnv1a(key)
        return Series(self.starts[key], seed)

    def make(self, seed, vehicle, kind):
        patterns = self.patterns.get(kind)
        if patterns is None:
            return "", "", ""
        entry = code = None
        name = next((part["code"] for p in patterns for part in p["parts"] if part.get("code")), None)
        if name:
            rows = self.lists[name]
            entry = rows[self.series("entry:" + name, vehicle, seed).by_weight([row["weight"] for row in rows])]
            if name == self.home_list and self.series("home", vehicle, seed).below(10000) < self.home_steps:
                entry = self.home
            code = entry["codes"][self.series("code:" + name, vehicle, seed).below(len(entry["codes"]))]
        fitting = [p for p in patterns if not p.get("codeLength") or code is not None and len(code) in p["codeLength"]]
        pattern = fitting[self.series("pattern", vehicle, seed).by_weight([p["weight"] for p in fitting])]
        characters = self.series("characters", vehicle, seed)
        for _ in range(100):
            pieces = [self.fill(part, entry, code, characters) for part in pattern["parts"]]
            whole = "".join(pieces)
            if not any(rule.search(whole) for rule in self.forbidden):
                break
        breaks = [i for i, part in enumerate(pattern["parts"]) if part.get("rowBreak")] or [i for i, part in enumerate(pattern["parts"]) if part.get("gap")]
        if not breaks:
            return whole, whole, ""
        return whole, "".join(pieces[:breaks[0]]), "".join(pieces[breaks[0] + 1:])

    def fill(self, part, entry, code, characters):
        if part.get("text") is not None:
            return part["text"]
        if part.get("code"):
            return entry[part["value"]] if part.get("value") else code
        if part.get("digits"):
            count = 10 ** part["digits"]
            value = characters.below(count) if part.get("allowZero") else characters.below(count - 1) + 1
            return str(value).zfill(part["digits"])
        if part.get("from") is not None:
            return str(part["from"] + characters.below(part["to"] - part["from"] + 1))
        if part.get("letters"):
            letters = part.get("set") or self.letters
            return "".join(letters[characters.below(len(letters))] for _ in range(part["letters"]))
        return " "


def read_files(folder):
    return {p.relative_to(folder).as_posix(): p.read_text("utf-8-sig") for p in folder.rglob("*") if p.suffix in (".json", ".csv")}


def number_of(example):
    files = read_files(ROOT / example["country"])
    for change in example["changes"]:
        assert change["replace"] in files[change["in"]], change
        files[change["in"]] = files[change["in"]].replace(change["replace"], change["with"])
    return Numbers(files, example["home"]).make(example["seed"], example["vehicle"], example["kind"])


def checksum(job):
    country, vehicle, kind = job
    numbers = Numbers(read_files(ROOT / country))
    text = "".join(numbers.make(seed, vehicle, kind)[0] + "\n" for seed in range(65536))
    return {"country": country, "vehicle": vehicle, "kind": kind, "sha256": hashlib.sha256(text.encode("utf-8")).hexdigest()}


def write(path, examples):
    lines = ",\n".join("    " + json.dumps(e, ensure_ascii=False) for e in examples)
    path.write_text('{\n  "formatVersion": 1,\n  "examples": [\n' + lines + "\n  ]\n}\n", "utf-8", newline="\n")


def main():
    examples = json.loads(EXAMPLES.read_text("utf-8"))["examples"]
    results = [dict(e, **dict(zip(("whole", "row1", "row2"), number_of(e)))) for e in examples]
    if "--examples" in sys.argv:
        write(EXAMPLES, results)
    elif results != examples:
        sys.exit("Other numbers than in number-examples.json: " + ", ".join(f"{a['whole']} -> {b['whole']}" for a, b in zip(examples, results) if a != b))

    countries = ["countries/" + p.parent.name for p in sorted((ROOT / "countries").glob("*/country.json"))] + ["tests/countries/TEST"]
    with ProcessPoolExecutor() as pool:
        write(CHECKSUMS, pool.map(checksum, [(c, v, k) for c in countries for v in VEHICLES for k in KINDS]))
    print(f"{len(examples)} examples agree, checksums of {len(countries)} countries written")


if __name__ == "__main__":
    main()
