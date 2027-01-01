using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>Fixed numbers: <see cref="SharedCountryExamplesTests"/>.</summary>
    public class NumberMakerTests
    {
        private const string L = "[ACEFGHJKLMNPRSTUVWXY]";
        private static readonly Country s_poland = CountryReader.Read(RepositoryFiles.Path("countries", "PL")).Country;

        private static IEnumerable<ushort> AllSeeds => Enumerable.Range(0, ushort.MaxValue + 1).Select(s => (ushort)s);

        [Fact]
        public void Random_values_follow_the_published_algorithms()
        {
            // Reference values of FNV-1a (64 bit) and of SplitMix64 started with 0.
            Assert.Equal(0xAF63DC4C8601EC8CUL, StableRandom.Hash("a"));
            var random = new StableRandom(0, 0);
            Assert.Equal(new[] { 0xE220A839u, 0x6E789E6Au, 0x06C45D18u }, new[] { random.Next(), random.Next(), random.Next() });
        }

        [Theory]
        [InlineData(VehicleKind.Standard, "^(?:[A-Z]{2} (?:D{5}|D{4}L|D{3}LL|DLLD{2})|[A-Z]{3} (?:LD{3}|D{2}LL))$")]
        [InlineData(VehicleKind.Narrow, "^[A-Z] (?!LLL)[DL]{3}$")]
        [InlineData(VehicleKind.Motorcycle, "^(?:[A-Z]{2} D{2}[DL]{2}|[A-Z]{3} (?:D{2}LL|D{2}LD|LD{3}))$")]
        public void All_seeds_match_a_pattern(VehicleKind kind, string form)
        {
            var expected = new Regex(form.Replace("[DL]", "(?:D|L)").Replace("D", "[0-9]").Replace("L", L), RegexOptions.Compiled);
            var maker = new NumberMaker(s_poland);
            var codes = s_poland.CodeLists["districts"].Entries.SelectMany(e => kind == VehicleKind.Narrow ? new[] { e.Values["voivodeship"] } : e.Codes).ToHashSet();
            foreach (var seed in AllSeeds)
            {
                var number = maker.Make(seed, "Car01", kind);
                Assert.Matches(expected, number.Whole);
                Assert.DoesNotMatch("(?<![0-9])0+(?![0-9])", number.Whole);   // no group of zeros only
                Assert.Contains(number.Row1, codes);
                Assert.Equal(number.Whole, number.Row1 + " " + number.Row2);
            }
        }

        [Fact]
        public void Weights_and_home_share_are_kept()
        {
            var maker = new NumberMaker(s_poland, "Gdynia");
            var numbers = AllSeeds.Select(s => maker.Make(s, "Car01", VehicleKind.Standard)).ToList();
            var home = numbers.Count(n => n.Row1 == "GA") / (double)numbers.Count;
            var total = s_poland.CodeLists["districts"].Entries.Sum(e => e.Weight);
            Assert.InRange(home, 0.8 + 0.2 * 3 / total - 0.01, 0.8 + 0.2 * 3 / total + 0.01);
            var twoLetters = numbers.Where(n => n.Row1.Length == 2).ToList();
            Assert.InRange(twoLetters.Count(n => n.Row2.All(char.IsDigit)) / (double)twoLetters.Count, 0.34, 0.36);
        }

        [Fact]
        public void Another_home_region_changes_only_vehicles_from_home()
        {
            var warsaw = new NumberMaker(s_poland, "Warszawa");
            var gdynia = new NumberMaker(s_poland, "Gdynia");
            var same = 0;
            foreach (var seed in AllSeeds)
            {
                var a = warsaw.Make(seed, "Car01", VehicleKind.Standard).Whole;
                var b = gdynia.Make(seed, "Car01", VehicleKind.Standard).Whole;
                if (a == b) same++;
                else Assert.True(a[0] == 'W' && b.StartsWith("GA "), $"{a} became {b}");
            }
            Assert.InRange(same / 65536.0, 0.19, 0.21);
        }

        [Fact]
        public void Unknown_home_region_gives_the_default() =>
            Assert.All(AllSeeds.Take(1000), s => Assert.Equal(new NumberMaker(s_poland).Make(s, "Car01", VehicleKind.Standard).Whole,
                new NumberMaker(s_poland, "Atlantis").Make(s, "Car01", VehicleKind.Standard).Whole));

        [Fact]
        public void Forbidden_numbers_do_not_appear()
        {
            using var copy = new CountryCopy();
            copy.Replace("\"letters\": \"ACE", "\"forbidden\": [\"^\\\\S+ [1-5]\"], \"letters\": \"ACE");
            var result = CountryReader.Read(copy.Folder);
            Assert.True(result.IsUsable, string.Join("; ", result.Errors));
            var maker = new NumberMaker(result.Country);
            Assert.All(AllSeeds, s => Assert.DoesNotMatch(@"^\S+ [1-5]", maker.Make(s, "Car01", VehicleKind.Standard).Whole));
        }

        [Fact]
        public void Every_part_of_the_long_form_works()
        {
            using var copy = new CountryCopy();
            copy.Replace("{ \"weight\": 35, \"codeLength\": [2], \"pattern\": \"{districts} 9999\" }", "{ \"weight\": 1000000000, \"parts\": [{ \"text\": \"X\" }, { \"gap\": true }, { \"code\": \"districts\" }, { \"rowBreak\": true }, "
                + "{ \"from\": 8, \"to\": 11 }, { \"letters\": 2, \"set\": \"XZ\" }, { \"digits\": 1, \"allowZero\": true }] }");
            var result = CountryReader.Read(copy.Folder);
            Assert.True(result.IsUsable, string.Join("; ", result.Errors));
            var numbers = AllSeeds.Take(5000).Select(s => new NumberMaker(result.Country).Make(s, "Motorbike01", VehicleKind.Motorcycle)).ToList();
            Assert.All(numbers, n => Assert.Matches("^X [A-Z]{2,3}$", n.Row1));
            Assert.All(numbers, n => Assert.Matches("^(8|9|10|11)[XZ]{2}[0-9]$", n.Row2));
            Assert.Equal(4, numbers.Select(n => n.Row2.TrimEnd("0123456789".ToCharArray()).TrimEnd('X', 'Z')).Distinct().Count());
            Assert.Contains(numbers, n => n.Row2.EndsWith("0"));
        }

        /// <summary>SC-004 and SC-005. The vehicles are drawn evenly from 20 prefabs, about as many kinds as a city shows most of the time (an assumption).</summary>
        [Fact]
        public void Few_vehicles_share_a_number_and_leading_digits_vary()
        {
            var vehicles = RepositoryFiles.CuratedVehicles().Vehicles;
            var chosen = vehicles.Where(v => v.Kind == VehicleKind.Standard).Take(17)
                .Concat(vehicles.Where(v => v.Kind == VehicleKind.Narrow).Take(1)).Concat(vehicles.Where(v => v.Kind == VehicleKind.Motorcycle).Take(2)).ToList();
            var maker = new NumberMaker(s_poland);
            var random = new Random(1);
            var shared = 0;
            var leading = new int[10];
            for (var run = 0; run < 100; run++)
            {
                var numbers = Enumerable.Range(0, 1000).Select(_ => chosen[random.Next(chosen.Count)])
                    .Select(v => maker.Make((ushort)random.Next(65536), v.Prefab, v.Kind)).ToList();
                shared += numbers.GroupBy(n => n.Whole).Where(g => g.Count() > 1).Sum(g => g.Count());
                foreach (var n in numbers.Where(n => char.IsDigit(n.Row2[0]))) leading[n.Row2[0] - '0']++;
            }
            Assert.True(shared < 0.01 * 100 * 1000, $"{shared / 1000.0} % share a number");
            Assert.True(leading.Max() < 0.15 * leading.Sum(), "one leading digit is too common: " + string.Join(", ", leading));
            TestContext.Current.TestOutputHelper?.WriteLine($"{shared / 1000.0} % share a number");
        }
    }
}
