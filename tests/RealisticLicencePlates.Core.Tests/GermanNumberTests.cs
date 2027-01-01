using System.Collections.Generic;
using System.Linq;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public class GermanNumberTests
    {
        private static readonly Country s_germany = CountryReader.Read(RepositoryFiles.Path("countries", "DE")).Country;

        private static IEnumerable<ushort> AllSeeds => Enumerable.Range(0, ushort.MaxValue + 1).Select(s => (ushort)s);

        /// <summary>The rules are written out here once more, so that a mistake in the country file shows.</summary>
        [Theory]
        [InlineData(VehicleKind.Standard)]
        [InlineData(VehicleKind.Narrow)]
        [InlineData(VehicleKind.Motorcycle)]
        public void German_numbers_follow_the_rules(VehicleKind kind)
        {
            var maker = new NumberMaker(s_germany);
            var codes = s_germany.CodeLists["districts"].Entries.SelectMany(e => e.Codes).ToHashSet();
            var pairs = new[] { "HJ", "KZ", "NS", "SA", "SS" };
            foreach (var seed in AllSeeds)
            {
                var number = maker.Make(seed, "Car01", kind).Whole;
                Assert.Matches("^[A-Z]{1,3} [A-Z]{1,2} [1-9][0-9]{0,3}$", number);
                var parts = number.Split(' ');
                Assert.Contains(parts[0], codes);
                Assert.DoesNotContain(parts[1], pairs);
                Assert.DoesNotContain(parts[0] + parts[1], pairs);
                if (parts[1] == "AH" || parts[1] == "HH") Assert.DoesNotContain(parts[2], new[] { "18", "88", "1933" });
                if (kind != VehicleKind.Standard) Assert.InRange(parts[2].Length, 1, 3);
            }
        }

        // Expected values: second implementation of the contract, in Python (2026-12-26).
        [Theory]
        [InlineData(0, "Car01", VehicleKind.Standard, "B VL 388")]
        [InlineData(12345, "Car01", VehicleKind.Standard, "B PO 477")]
        [InlineData(3, "MuscleCar01", VehicleKind.Narrow, "B VW 959")]
        [InlineData(4711, "Motorbike01", VehicleKind.Motorcycle, "B TZ 145")]
        public void German_examples(int seed, string prefab, VehicleKind kind, string expected) =>
            Assert.Equal(expected, new NumberMaker(s_germany).Make((ushort)seed, prefab, kind).Whole);
    }
}
