using System.Linq;
using System.Text.RegularExpressions;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public class ChirperlandNumberTests
    {
        private static Country Chirperland(string code) => CountryReader.Read(RepositoryFiles.Path("countries", code)).Country;

        /// <summary>The rules are written out here once more, so that a mistake in the country file shows.</summary>
        [Theory]
        [InlineData("CHIRP", VehicleKind.Standard, "^[AC-FHJ-NPRT-Z][0-9]{2} [0-9]{2}[AC-FHJ-NPRT-Z]$")]
        [InlineData("CHIRP", VehicleKind.Narrow, "^[AC-FHJ-NPRT-Z][1-9] [1-9][AC-FHJ-NPRT-Z]$")]
        [InlineData("CHIRP", VehicleKind.Motorcycle, "^[AC-FHJ-NPRT-Z][0-9]{2} [0-9]{2}[AC-FHJ-NPRT-Z]$")]
        [InlineData("CHIRP_BAND", VehicleKind.Standard, "^[AC-FHJ-NPRT-Z][0-9]{2} [0-9]{2}[AC-FHJ-NPRT-Z]$")]
        [InlineData("CHIRP_BAND", VehicleKind.Narrow, "^[AC-FHJ-NPRT-Z][1-9] [1-9][AC-FHJ-NPRT-Z]$")]
        [InlineData("CHIRP_BAND", VehicleKind.Motorcycle, "^[AC-FHJ-NPRT-Z][0-9]{2} [0-9]{2}[AC-FHJ-NPRT-Z]$")]
        public void Chirperland_numbers_follow_the_rules(string code, VehicleKind kind, string form)
        {
            var maker = new NumberMaker(Chirperland(code));
            foreach (var seed in Enumerable.Range(0, ushort.MaxValue + 1))
            {
                var number = maker.Make((ushort)seed, "Car01", kind);
                Assert.True(Regex.IsMatch(number.Whole, form), number.Whole);
                Assert.Equal(number.Whole, number.Row1 + " " + number.Row2);
            }
        }

        /// <summary>CHIRP has the emblem between the two groups, and both share the design, so no plate may show the number as one text.</summary>
        [Theory]
        [InlineData("CHIRP")]
        [InlineData("CHIRP_BAND")]
        public void Every_plate_shows_two_groups(string code) =>
            Assert.All(Chirperland(code).Designs.Values, d => Assert.Equal(new[] { ShownText.Row1, ShownText.Row2 }, d.Texts.Select(t => t.Show)));
    }
}
