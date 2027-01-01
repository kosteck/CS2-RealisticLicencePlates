using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using Newtonsoft.Json.Linq;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>ZIPs that the tests of the page for making countries wrote: the mod must read them and make the same numbers.</summary>
    public class CountryEditorPageZipTests
    {
        [Fact]
        public void Mod_reads_the_countries_of_the_page_and_makes_the_same_numbers()
        {
            var folder = RepositoryFiles.Path("artifacts", "country-editor-page-zips");
            var expected = Path.Combine(folder, "expected-numbers.json");
            Assert.SkipUnless(File.Exists(expected), "No ZIPs of the page. Run first: npm --prefix country-and-vehicle-editor-page test");
            foreach (JObject country in JArray.Parse(File.ReadAllText(expected)))
            {
                var parent = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;
                try
                {
                    ZipFile.ExtractToDirectory(Path.Combine(folder, (string)country["zip"]), parent);
                    Assert.Equal(new[] { (string)country["code"] }, Directory.GetFileSystemEntries(parent).Select(Path.GetFileName));
                    var result = Assert.Single(CountryReader.ReadAll(new[] { parent }));
                    Assert.True(result.IsUsable, $"{country["zip"]}: {string.Join("; ", result.Errors)}");
                    var maker = new NumberMaker(result.Country);
                    foreach (var number in country["numbers"])
                    {
                        var made = maker.Make((ushort)number["seed"], (string)number["vehicle"], Enum.Parse<VehicleKind>((string)number["kind"], true));
                        Assert.Equal(((string)number["whole"], (string)number["row1"], (string)number["row2"]), (made.Whole, made.Row1, made.Row2));
                    }
                }
                finally
                {
                    Directory.Delete(parent, true);
                }
            }
        }
    }
}
