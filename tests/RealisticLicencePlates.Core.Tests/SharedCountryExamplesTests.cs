using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>
    /// The examples that the page for making countries is tested with too
    /// (specs/003-country-editor-page/contracts/shared-country-examples-v1.md). A new example needs no change here.
    /// </summary>
    public class SharedCountryExamplesTests
    {
        private const string Folder = "tests/shared-country-examples";

        private static readonly List<JObject> s_checks = Read("country-check-examples.json");
        private static readonly List<JObject> s_numbers = Read("number-examples.json");

        public static TheoryData<string> CheckNames => new TheoryData<string>(s_checks.Select(e => (string)e["name"]));

        public static TheoryData<int> NumberIndexes => new TheoryData<int>(Enumerable.Range(0, s_numbers.Count));

        [Theory]
        [MemberData(nameof(CheckNames))]
        public void Country_gets_the_verdict_of_the_example(string name)
        {
            var example = s_checks.Single(e => (string)e["name"] == name);
            var expected = example["expected"];
            using var copy = Prepare(example);
            var result = (string)example["beside"] == "builtIn"
                ? CountryReader.ReadAll(new[] { RepositoryFiles.Path("countries"), copy.Parent }).Last()
                : CountryReader.Read(copy.Folder);

            Assert.Equal(copy.Folder, result.Folder);
            Assert.True((bool)expected["usable"] == result.IsUsable, string.Join("; ", result.Errors));
            Assert.Equal(expected["files"].Values<string>().OrderBy(f => f), result.Errors.Select(e => e.File).Distinct().OrderBy(f => f));
            Assert.All(result.Errors, e => Assert.NotEmpty(e.Reason));
            if (expected["mentions"] != null) Assert.Contains(result.Errors, e => e.Reason.Contains((string)expected["mentions"]));
        }

        [Fact]
        public void Built_in_countries_stay_beside_all_broken_folders()
        {
            var copies = s_checks.Where(e => !(bool)e["expected"]["usable"]).Select(Prepare).ToList();
            try
            {
                var results = CountryReader.ReadAll(copies.Select(c => c.Parent).Prepend(RepositoryFiles.Path("countries")));
                Assert.Equal(Directory.GetDirectories(RepositoryFiles.Path("countries")).OrderBy(f => f), results.Where(r => r.IsUsable).Select(r => r.Folder).OrderBy(f => f));
                Assert.Equal(copies.Select(c => c.Folder), results.Where(r => !r.IsUsable).Select(r => r.Folder));
                Assert.DoesNotContain(results.SelectMany(r => r.Errors), e => e.Reason.StartsWith("cannot be used"));   // the net for unknown mistakes
            }
            finally
            {
                copies.ForEach(c => c.Dispose());
            }
        }

        /// <summary>Expected values: the Python script beside the examples.</summary>
        [Theory]
        [MemberData(nameof(NumberIndexes))]
        public void Number_is_the_one_of_the_example(int index)
        {
            var example = s_numbers[index];
            using var copy = Prepare(example);
            var result = CountryReader.Read(copy.Folder);
            Assert.True(result.IsUsable, string.Join("; ", result.Errors));
            var number = new NumberMaker(result.Country, (string)example["home"]).Make((ushort)example["seed"], (string)example["vehicle"], Enum.Parse<VehicleKind>((string)example["kind"], true));
            Assert.Equal(((string)example["whole"], (string)example["row1"], (string)example["row2"]), (number.Whole, number.Row1, number.Row2));
        }

        /// <summary>
        /// If this fails, vehicles in all cities get other numbers. After a change to the data of a country run
        /// python tests/shared-country-examples/calculate-number-checksums.py; a change of the algorithm needs a new version (numbering contract).
        /// </summary>
        [Fact]
        public void All_seeds_give_the_numbers_of_the_checksums()
        {
            var expected = Read("number-checksums-all-seeds.json").ToDictionary(e => $"{e["country"]} {e["vehicle"]} {e["kind"]}", e => (string)e["sha256"]);
            var countries = Directory.GetDirectories(RepositoryFiles.Path("countries")).Select(f => "countries/" + Path.GetFileName(f)).Append("tests/countries/TEST");
            var actual = new ConcurrentDictionary<string, string>();
            Parallel.ForEach(from c in countries from v in new[] { "Car01", "Motorbike01" } from k in Enum.GetValues<VehicleKind>() select (c, v, k), item =>
            {
                var maker = new NumberMaker(CountryReader.Read(RepositoryFiles.Path(item.c)).Country);
                var text = new StringBuilder();
                for (var seed = 0; seed <= ushort.MaxValue; seed++) text.Append(maker.Make((ushort)seed, item.v, item.k).Whole).Append('\n');
                using var sha = SHA256.Create();
                actual[$"{item.c} {item.v} {item.k.ToString().ToLowerInvariant()}"] = Convert.ToHexString(sha.ComputeHash(Encoding.UTF8.GetBytes(text.ToString()))).ToLowerInvariant();
            });
            Assert.Equal(expected.OrderBy(e => e.Key, StringComparer.Ordinal), actual.OrderBy(e => e.Key, StringComparer.Ordinal));
        }

        private static List<JObject> Read(string file)
        {
            var content = JObject.Parse(File.ReadAllText(RepositoryFiles.Path(Folder, file)));
            Assert.Equal(1, (int)content["formatVersion"]);
            return content["examples"].Cast<JObject>().ToList();
        }

        private static CountryCopy Prepare(JObject example)
        {
            var start = (string)(example["start"] ?? example["country"]);
            var copy = new CountryCopy(Path.GetFileName(start), (string)example["folder"]);
            foreach (JObject change in example["changes"]) Apply(copy, change);
            return copy;
        }

        private static void Apply(CountryCopy copy, JObject change)
        {
            string Text(string name) => (string)change[name];
            string Target(string name)
            {
                var path = copy.File_(Text(name));
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                return path;
            }
            if (change["replace"] != null)
            {
                var path = copy.File_(Text("in"));
                var text = File.ReadAllText(path);
                Assert.Contains(Text("replace"), text);
                File.WriteAllText(path, text.Replace(Text("replace"), Text("with")));
            }
            else if (change["delete"] != null)
            {
                Assert.True(File.Exists(copy.File_(Text("delete"))));
                File.Delete(copy.File_(Text("delete")));
            }
            else if (change["write"] != null) File.WriteAllText(Target("write"), Text("text"));
            else if (change["cut"] != null)
            {
                var bytes = File.ReadAllBytes(copy.File_(Text("cut")));
                Assert.True(bytes.Length > (int)change["bytes"]);
                File.WriteAllBytes(copy.File_(Text("cut")), bytes.Take((int)change["bytes"]).ToArray());
            }
            else if (change["copy"] != null) File.Copy(RepositoryFiles.Path(Folder, "files", Text("copy")), Target("to"), true);
            else Assert.Fail("Unknown change: " + change);
        }
    }
}
