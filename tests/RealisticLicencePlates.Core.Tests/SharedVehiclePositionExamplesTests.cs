using System;
using System.IO;
using System.Linq;
using Newtonsoft.Json.Linq;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>
    /// The examples that the page for placing plates is tested with too
    /// (specs/005-vehicle-plate-position-page/contracts/shared-vehicle-position-examples-v1.md). A new example needs no change here.
    /// </summary>
    public class SharedVehiclePositionExamplesTests
    {
        private static readonly JObject[] s_examples = ((JArray)JObject.Parse(File.ReadAllText(
            RepositoryFiles.Path("tests", "shared-vehicle-position-examples", "position-check-examples.json")))["examples"]).Cast<JObject>().ToArray();

        public static TheoryData<string> Names => new TheoryData<string>(s_examples.Select(e => (string)e["name"]));

        [Theory]
        [MemberData(nameof(Names))]
        public void File_gets_the_verdict_of_the_example(string name)
        {
            var example = s_examples.Single(e => (string)e["name"] == name);
            var folder = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;
            try
            {
                var curated = Path.Combine(folder, "curated.json");
                var player = Directory.CreateDirectory(Path.Combine(folder, "vehicles")).FullName;
                File.WriteAllText(curated, example["curated"].ToString());
                File.WriteAllText(Path.Combine(player, "mine.json"), (string)example["file"]);
                Compare(example, VehiclePositionReader.Read(curated, player));
            }
            finally
            {
                Directory.Delete(folder, true);
            }
        }

        private static void Compare(JObject example, VehicleCatalogue found)
        {
            Assert.All(found.Mistakes, m => Assert.Equal("mine.json", m.File));
            var expected = example["mistakes"].OrderBy(m => (string)m["prefab"], StringComparer.Ordinal).ToList();
            var mistakes = found.Mistakes.OrderBy(m => m.Prefab, StringComparer.Ordinal).ToList();
            Assert.Equal(expected.Select(m => (string)m["prefab"]), mistakes.Select(m => m.Prefab));
            foreach (var (wanted, mistake) in expected.Zip(mistakes))
            {
                Assert.NotEmpty(mistake.Reason);
                if ((string)wanted["field"] is string field) Assert.Contains($"\"{field}\"", mistake.Reason);
            }

            var result = (JObject)example["result"];
            foreach (var vehicle in found.Vehicles)
                if (!vehicle.Prefab.StartsWith(VehiclePositionReader.PropPrefix)) Assert.True(result.ContainsKey(vehicle.Prefab), "not expected: " + vehicle.Prefab);
            foreach (var wanted in result.Properties())
            {
                var vehicle = found.Vehicles.SingleOrDefault(v => v.Prefab == wanted.Name);
                if (wanted.Value.Type == JTokenType.Boolean)
                {
                    Assert.Null(vehicle);
                    continue;
                }
                Assert.NotNull(vehicle);
                Assert.Equal((string)wanted.Value["kind"], vehicle.Kind.ToString().ToLowerInvariant());
                Assert.Equal(Numbers(wanted.Value["front"]), Numbers(vehicle.Front));
                Assert.Equal(Numbers(wanted.Value["rear"]), Numbers(vehicle.Rear));
            }
        }

        private static double[] Numbers(JToken place) => place is JArray numbers ? numbers.Values<double>().ToArray() : null;

        private static double[] Numbers(PlatePosition place) => place == null ? null : place.Position.Append(place.TiltUpDegrees).Append(place.TurnRightDegrees).ToArray();
    }
}
