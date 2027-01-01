using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>The guide for own countries. Folders with mistakes: <see cref="SharedCountryExamplesTests"/>.</summary>
    public class CountryFormatGuideTests
    {
        private const string Font = "fonts/PolishLicencePlate.ttf";
        private const string Description = "country.json";

        [Fact]
        public void Example_of_the_guide_works()
        {
            var guide = File.ReadAllText(RepositoryFiles.Path("docs", "country-format-guide.md")).Replace("\r", "");
            var json = Regex.Match(guide, "```json\n(.*?)```", RegexOptions.Singleline).Groups[1].Value;
            Assert.Empty(CountrySchemaTests.Mistakes(json));
            var parent = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;
            try
            {
                var folder = Path.Combine(parent, "DEMO");
                foreach (var part in new[] { "codes", "fonts", "images" }) Directory.CreateDirectory(Path.Combine(folder, part));
                File.WriteAllText(Path.Combine(folder, Description), json);
                File.WriteAllText(Path.Combine(folder, "codes", "towns.csv"), Regex.Match(guide, "```csv\n(.*?)```", RegexOptions.Singleline).Groups[1].Value);
                File.Copy(RepositoryFiles.Path("countries", "PL", Font), Path.Combine(folder, "fonts", "PlateFont.ttf"));
                File.Copy(RepositoryFiles.Path("countries", "PL", "images", "PlateLong.png"), Path.Combine(folder, "images", "Plate.png"));
                var result = Assert.Single(CountryReader.ReadAll(new[] { parent }));
                Assert.True(result.IsUsable, string.Join("; ", result.Errors));
                var maker = new NumberMaker(result.Country);
                for (var seed = 0; seed < 5000; seed++)
                    Assert.Matches("^(N|SF|SG) [0-9]{2}([0-9]|[A-Z])$", maker.Make((ushort)seed, "Car01", VehicleKind.Standard).Whole);
                Assert.Same(NumberText.Empty, maker.Make(1, "Motorbike01", VehicleKind.Motorcycle));
                var layouts = Path.Combine(parent, "layouts");
                Directory.CreateDirectory(layouts);
                GeneratedLayoutFolder.Write(layouts, RepositoryFiles.CuratedVehicles().Vehicles, new[] { result.Country }.ToList());
                Assert.NotEmpty(Directory.GetFiles(layouts, "DEMO_*.welayout.xml"));
            }
            finally
            {
                Directory.Delete(parent, true);
            }
        }
    }
}
