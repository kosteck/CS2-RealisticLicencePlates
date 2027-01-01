using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public class UkrainianNumberTests
    {
        private static readonly Country s_ukraine = CountryReader.Read(RepositoryFiles.Path("countries", "UA")).Country;

        /// <summary>The first two codes of each region, order No. 166 of the Ministry of Internal Affairs, annex 4 (edition of 2025-12-16).</summary>
        private static readonly Dictionary<string, string> s_codes = new Dictionary<string, string>
        {
            ["Crimea"] = "AK MA", ["Vinnytsia Oblast"] = "AB KB", ["Volyn Oblast"] = "AC KC", ["Dnipropetrovsk Oblast"] = "AE KE",
            ["Donetsk Oblast"] = "AH KH", ["Zhytomyr Oblast"] = "AM KM", ["Zakarpattia Oblast"] = "AO KO", ["Zaporizhzhia Oblast"] = "AP KP",
            ["Ivano-Frankivsk Oblast"] = "AT KT", ["Kyiv Oblast"] = "AI KI", ["Kyiv"] = "AA KA", ["Kirovohrad Oblast"] = "BA HA",
            ["Luhansk Oblast"] = "BB HB", ["Lviv Oblast"] = "BC HC", ["Mykolaiv Oblast"] = "BE HE", ["Odesa Oblast"] = "BH HH",
            ["Poltava Oblast"] = "BI HI", ["Rivne Oblast"] = "BK HK", ["Sumy Oblast"] = "BM HM", ["Ternopil Oblast"] = "BO HO",
            ["Kharkiv Oblast"] = "AX KX", ["Kherson Oblast"] = "BT HT", ["Khmelnytskyi Oblast"] = "BX HX", ["Cherkasy Oblast"] = "CA IA",
            ["Chernihiv Oblast"] = "CB IB", ["Chernivtsi Oblast"] = "CE IE", ["Sevastopol"] = "CH IH",
        };

        private static IEnumerable<ushort> AllSeeds => Enumerable.Range(0, ushort.MaxValue + 1).Select(s => (ushort)s);

        [Fact]
        public void Codes_are_those_of_the_order()
        {
            var entries = s_ukraine.CodeLists["regions"].Entries;
            Assert.Equal(s_codes.OrderBy(c => c.Key).Select(c => c.Key + ": " + c.Value),
                entries.OrderBy(e => e.Name).Select(e => e.Name + ": " + string.Join(" ", e.Codes)));
        }

        /// <summary>The rules are written out here once more, so that a mistake in the country file shows.</summary>
        [Theory]
        [InlineData(VehicleKind.Standard, "^(?<code>[A-Z]{2}) (?<digits>[0-9]{4}) (?<series>[A-Z]{2})$")]
        [InlineData(VehicleKind.Narrow, "^(?<code>[A-Z]{2})   (?<series>[A-Z]{2}) (?<digits>[0-9]{4})$")]
        [InlineData(VehicleKind.Motorcycle, "^(?<code>[A-Z]{2})(?<series>[A-Z]{2}) (?<digits>[0-9]{4})$")]
        public void Ukrainian_numbers_follow_the_rules(VehicleKind kind, string form)
        {
            var maker = new NumberMaker(s_ukraine);
            var codes = s_codes.Values.SelectMany(c => c.Split(' ')).ToHashSet();
            if (kind != VehicleKind.Motorcycle) codes.Add("DI");
            var used = new HashSet<string>();
            foreach (var seed in AllSeeds)
            {
                var number = maker.Make(seed, "Car01", kind);
                var match = Regex.Match(number.Whole, form);
                Assert.True(match.Success, number.Whole);
                Assert.Contains(match.Groups["code"].Value, codes);
                used.Add(match.Groups["code"].Value);
                Assert.NotEqual("0000", match.Groups["digits"].Value);
                var series = match.Groups["series"].Value;
                var common = Regex.IsMatch(series, "^[ABCEHIKMOPTX]{2}$");
                var motorcycle = Regex.IsMatch(series, "^[JL][A-PR-VX-Z]$");   // annex 5: no Q and W
                Assert.True(common || (kind == VehicleKind.Motorcycle && motorcycle), number.Whole);
                if (kind != VehicleKind.Standard) Assert.Equal(match.Groups["digits"].Value, number.Row2);
            }
            Assert.Equal(codes.OrderBy(c => c), used.OrderBy(c => c));
        }

        // Expected values: second implementation of the contract, in Python (2026-12-28).
        [Theory]
        [InlineData(0, "Car01", VehicleKind.Standard, "AA 2412 IM")]
        [InlineData(134, "Car01", VehicleKind.Standard, "DI 2599 OK")]
        [InlineData(12345, "Car01", VehicleKind.Standard, "KA 6997 TK")]
        [InlineData(3, "MuscleCar01", VehicleKind.Narrow, "AB   CI 0256")]
        [InlineData(4711, "MuscleCar01", VehicleKind.Narrow, "KA   CC 9084")]
        [InlineData(0, "Motorbike01", VehicleKind.Motorcycle, "HHLV 0566")]
        [InlineData(17, "Motorbike01", VehicleKind.Motorcycle, "KAEO 2460")]
        public void Ukrainian_examples(int seed, string prefab, VehicleKind kind, string expected) =>
            Assert.Equal(expected, new NumberMaker(s_ukraine).Make((ushort)seed, prefab, kind).Whole);
    }
}
