using System;
using System.IO;
using System.Linq;
using Newtonsoft.Json.Linq;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>Position files that the tests of the page wrote: the mod must read them without a mistake and find the same places.</summary>
    public class VehiclePositionFilesOfPageTests
    {
        [Fact]
        public void Mod_reads_the_position_files_of_the_page()
        {
            var written = RepositoryFiles.Path("artifacts", "vehicle-position-files-of-page");
            var expected = Path.Combine(written, "expected-places.json");
            Assert.SkipUnless(File.Exists(expected), "No position files of the page. Run first: npm --prefix country-and-vehicle-editor-page test");
            foreach (var file in JArray.Parse(File.ReadAllText(expected)))
            {
                var folder = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;
                try
                {
                    var curated = Path.Combine(folder, "curated.json");
                    var player = Directory.CreateDirectory(Path.Combine(folder, "vehicles")).FullName;
                    File.WriteAllText(curated, "{ \"formatVersion\": 1, \"vehicles\": [] }");
                    File.Copy(Path.Combine(written, (string)file["file"]), Path.Combine(player, "mine.json"));
                    var found = VehiclePositionReader.Read(curated, player);

                    Assert.Empty(found.Mistakes);
                    var vehicles = found.Vehicles.Where(v => !v.Prefab.StartsWith(VehiclePositionReader.PropPrefix)).ToDictionary(v => v.Prefab);
                    var withPlates = file["result"].Where(v => (string)v["kind"] != null).ToList();
                    Assert.Equal(withPlates.Select(v => (string)v["prefab"]).Order(StringComparer.Ordinal), vehicles.Keys.Order(StringComparer.Ordinal));
                    foreach (var wanted in withPlates)
                    {
                        var vehicle = vehicles[(string)wanted["prefab"]];
                        Assert.Equal((string)wanted["kind"], vehicle.Kind.ToString().ToLowerInvariant());
                        Assert.Equal(Numbers(wanted["front"]), Numbers(vehicle.Front));
                        Assert.Equal(Numbers(wanted["rear"]), Numbers(vehicle.Rear));
                    }
                }
                finally
                {
                    Directory.Delete(folder, true);
                }
            }
        }

        [Fact]
        public void Curated_file_opened_and_written_by_the_page_has_the_same_places()
        {
            var written = RepositoryFiles.Path("artifacts", "vehicle-position-round-trip-of-page", "curated.json");
            Assert.SkipUnless(File.Exists(written), "No round trip of the page. Run first: npm --prefix country-and-vehicle-editor-page test");
            var before = VehiclePositionReader.Read(RepositoryFiles.Path("vehicle-plate-positions", "vehicle-plate-positions.json"), null);
            var after = VehiclePositionReader.Read(written, null);
            Assert.Empty(after.Mistakes);
            Assert.NotEmpty(before.Vehicles);
            Assert.Equal(before.Vehicles.Select(Describe), after.Vehicles.Select(Describe));
        }

        private static string Describe(VehiclePosition vehicle) => $"{vehicle.Prefab} {vehicle.Kind} {Describe(vehicle.Front)} {Describe(vehicle.Rear)}";

        private static string Describe(PlatePosition place) => place == null ? "-" : string.Join(" ", Numbers(place).Select(n => (n + 0.0).ToString("R", System.Globalization.CultureInfo.InvariantCulture)));

        private static double[] Numbers(JToken place) => place is JArray numbers ? numbers.Values<double>().ToArray() : null;

        private static double[] Numbers(PlatePosition place) => place == null ? null : place.Position.Append(place.TiltUpDegrees).Append(place.TurnRightDegrees).ToArray();
    }
}
