using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using Newtonsoft.Json.Linq;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>The JSON Schema for editors and the guide must say the same as the program.</summary>
    public class VehiclePositionSchemaTests
    {
        private static readonly JObject s_schema = JObject.Parse(File.ReadAllText(RepositoryFiles.Path("vehicle-plate-positions", VehiclePositionReader.SchemaFile)));

        private static string[] Fields(JToken schema) => ((JObject)schema["properties"]).Properties().Select(p => p.Name).ToArray();

        [Fact]
        public void Same_fields_as_the_program()
        {
            Assert.Equal(VehiclePositionReader.FileFields, Fields(s_schema));
            Assert.Equal(VehiclePositionReader.EntryFields, Fields(s_schema["definitions"]["entry"]));
            Assert.Equal(VehiclePositionReader.PlaceFields, Fields(s_schema["definitions"]["place"]));
        }

        [Fact]
        public void Accepts_the_file_of_the_mod() =>
            Assert.Empty(SchemaCheck.Mistakes(File.ReadAllText(RepositoryFiles.Path("vehicle-plate-positions", "vehicle-plate-positions.json")), s_schema));

        [Theory]
        [InlineData("{ \"prefab\": \"A\", \"sameAs\": \"B\" }", true)]
        [InlineData("{ \"prefab\": \"A\", \"plates\": false }", true)]
        [InlineData("{ \"prefab\": \"A\", \"plates\": true }", false)]
        [InlineData("{ \"prefab\": \"A\", \"sameAs\": \"B\", \"plates\": false }", false)]
        [InlineData("{ \"prefab\": \"A\", \"kind\": \"standard\" }", false)]
        [InlineData("{ \"prefab\": \"A/B\", \"plates\": false }", false)]
        [InlineData("{ \"prefab\": \" \", \"plates\": false }", false)]
        [InlineData("{ \"plates\": false }", false)]
        public void Judges_an_entry_like_the_program(string entry, bool isFine)
        {
            var json = "{ \"formatVersion\": 1, \"vehicles\": [" + entry + "] }";
            Assert.Equal(isFine, SchemaCheck.Mistakes(json, s_schema).Count == 0);
        }

        [Fact]
        public void The_example_in_the_guide_works()
        {
            var guide = File.ReadAllText(RepositoryFiles.Path("docs", "vehicle-positions-guide.md"));
            var example = Regex.Match(guide, "```json\n(.*?)```", RegexOptions.Singleline).Groups[1].Value;
            Assert.Empty(SchemaCheck.Mistakes(example, s_schema));
            var file = Path.GetTempFileName();
            try
            {
                File.WriteAllText(file, example);
                var read = VehiclePositionReader.Read(file, null);
                Assert.Empty(read.Mistakes);
                Assert.Equal(new[] { "MyCar01", "MyCar01_Red" }, read.Vehicles.Select(v => v.Prefab).Where(p => !p.StartsWith(VehiclePositionReader.PropPrefix)));
            }
            finally
            {
                File.Delete(file);
            }
        }
    }
}
