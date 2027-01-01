using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public class BritishNumberTests
    {
        private static readonly Country s_unitedKingdom = CountryReader.Read(RepositoryFiles.Path("countries", "GB")).Country;

        // Memory tags of DVLA leaflet INF104 (April 2022) by first letter, without those for select issue only.
        private static readonly Dictionary<char, string> s_secondLetters = new Dictionary<char, string>
        {
            ['A'] = "ABCDEFGJKMNOPRSTUVWXY", ['B'] = "ABCDEFGHJKLMNOPRSTUVWX", ['C'] = "ABCDEFGHJKLMNOPRSTUVWXY", ['D'] = "ABCDEFGHJKLMNOPSTUVWXY",
            ['E'] = "ABCEFGJKLMNOPRSTUVWXY", ['F'] = "ABCDEFGHJKLMNPRSTVWXY", ['G'] = "ABCDEFGHJKLMNPRSTUVWXY", ['H'] = "ABCDEFGHJKLMNPRSTUVWXY",
            ['K'] = "ABCDEFGHJKLMNOPRSTUVWXY", ['L'] = "ABCDEFGHJKLMNOPRSTUVWXY", ['M'] = "ABCDEFGHJKLMPTUVWX", ['N'] = "ABCDEGHJKLMNOPRSTUVWXY",
            ['O'] = "ABCDEFGHJLMOPTUVWXY", ['P'] = "ABCDEFGHJKLMNOPRSTUVWXY", ['R'] = "ABCDEFGHJKLMNOPRSTVWXY", ['S'] = "ABCDEFGHJKLMNOPRSTVWXY",
            ['V'] = "ABCEFGHJKLMNOPRSTUVXY", ['W'] = "ABDEFGHJKLMNOPRSTUVWXY", ['Y'] = "ABCDEFGHJKLMNOPRSTUVWXY",
        };

        private static readonly string[] s_forbidden = { "ASS", "BNP", "BUM", "GOD", "JEW", "KKK", "SEX", "SOD" };

        private static IEnumerable<ushort> AllSeeds => Enumerable.Range(0, ushort.MaxValue + 1).Select(s => (ushort)s);

        private static IEnumerable<string> Numbers(VehicleKind kind)
        {
            var maker = new NumberMaker(s_unitedKingdom);
            return AllSeeds.Select(s => maker.Make(s, "Car01", kind).Whole);
        }

        [Fact]
        public void Codes_are_the_tags_of_the_leaflet() =>
            Assert.Equal(s_secondLetters.SelectMany(t => t.Value.Select(second => $"{t.Key}{second}")).OrderBy(c => c),
                s_unitedKingdom.CodeLists["areas"].Entries.SelectMany(e => e.Codes).OrderBy(c => c));

        /// <summary>The rules are written out here once more, so that a mistake in the country file shows.</summary>
        [Theory]
        [InlineData(VehicleKind.Standard)]
        [InlineData(VehicleKind.Motorcycle)]
        public void British_numbers_follow_the_rules(VehicleKind kind)
        {
            var years = new HashSet<int>();
            var old = 0;
            foreach (var number in Numbers(kind))
            {
                Assert.DoesNotContain(number.Split(' ')[1], s_forbidden);
                var current = Regex.Match(number, "^([A-Z])([A-Z])([0-9]{2}) [A-HJ-PR-Z]{3}$");   // no I and no Q
                if (current.Success)
                {
                    Assert.Contains(current.Groups[2].Value, s_secondLetters[current.Groups[1].Value[0]]);
                    var identifier = int.Parse(current.Groups[3].Value);
                    Assert.True(identifier >= 2 && identifier <= 26 || identifier >= 51 && identifier <= 76, number);   // March: year, September: year + 50
                    years.Add(identifier);
                    continue;
                }
                var previous = Regex.Match(number, "^[A-HJ-NPR-TV-Y]([1-9][0-9]{1,2}) [A-HJ-PR-Y]{3}$");   // 1983 to 2001: no I, O, Q, U, Z in front
                Assert.True(previous.Success, number);
                Assert.True(int.Parse(previous.Groups[1].Value) > 20, number);
                old++;
            }
            Assert.Equal(51, years.Count);
            Assert.InRange(old / 65536.0, 0.015, 0.025);
        }

        [Fact]
        public void Narrow_plates_show_short_numbers_without_a_year()
        {
            foreach (var number in Numbers(VehicleKind.Narrow))
            {
                Assert.Matches("^([A-HJ-PR-Y]{2} [1-9][0-9]?|[A-HJ-PR-Y] [1-9][0-9]{2}|[1-9][0-9]{2} [A-HJ-PR-Y])$", number);
                Assert.DoesNotMatch("^SS ", number);
            }
        }

        [Fact]
        public void White_in_front_and_yellow_at_the_back()
        {
            string Background(PlateSlot slot) => s_unitedKingdom.Designs[s_unitedKingdom.Slots[slot]].Background;
            Assert.All(new[] { PlateSlot.Front, PlateSlot.NarrowFront }, s => Assert.Contains("White", Background(s)));
            Assert.All(new[] { PlateSlot.Rear, PlateSlot.NarrowRear, PlateSlot.Motorcycle }, s => Assert.Contains("Yellow", Background(s)));
        }

        // Expected values: second implementation of the contract, in Python (2026-12-28).
        [Theory]
        [InlineData(0, "Car01", VehicleKind.Standard, null, "LX67 WED")]
        [InlineData(12345, "Car01", VehicleKind.Standard, null, "LA74 MDB")]
        [InlineData(65535, "Van01", VehicleKind.Standard, null, "LC20 STF")]
        [InlineData(110, "Car01", VehicleKind.Standard, null, "V807 DTX")]
        [InlineData(0, "Car01", VehicleKind.Standard, "Glasgow", "SJ67 WED")]
        [InlineData(3, "MuscleCar01", VehicleKind.Narrow, null, "S 950")]
        [InlineData(4711, "Motorbike01", VehicleKind.Motorcycle, null, "LE13 TDW")]
        public void British_examples(int seed, string prefab, VehicleKind kind, string home, string expected) =>
            Assert.Equal(expected, new NumberMaker(s_unitedKingdom, home).Make((ushort)seed, prefab, kind).Whole);
    }
}
