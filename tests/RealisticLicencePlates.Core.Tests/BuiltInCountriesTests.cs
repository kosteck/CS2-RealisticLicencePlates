using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public class BuiltInCountriesTests
    {
        public static TheoryData<string> Countries => new TheoryData<string>(Folders.Select(Path.GetFileName));

        private static string[] Folders => Directory.GetDirectories(RepositoryFiles.Path("countries"));

        private static IEnumerable<ushort> AllSeeds => Enumerable.Range(0, ushort.MaxValue + 1).Select(s => (ushort)s);

        [Theory]
        [MemberData(nameof(Countries))]
        public void Every_seed_gives_an_allowed_number_for_every_kind(string code)
        {
            var result = CountryReader.Read(RepositoryFiles.Path("countries", code));
            Assert.True(result.IsUsable, string.Join("; ", result.Errors));
            Assert.True(File.Exists(RepositoryFiles.Path("countries", code, "SOURCES.md")));
            var maker = new NumberMaker(result.Country);
            var forbidden = (result.Country.Forbidden ?? new List<string>()).Select(f => new Regex(f)).ToList();
            foreach (var kind in Enum.GetValues<VehicleKind>())
                foreach (var seed in AllSeeds)
                {
                    var number = maker.Make(seed, "Car01", kind);
                    // A number without a gap stands in the first row as a whole.
                    Assert.Equal(number.Whole, number.Row2 == "" ? number.Row1 : number.Row1 + " " + number.Row2);
                    Assert.Equal(number.Whole.Contains(' '), number.Row2 != "");
                    Assert.InRange(number.Whole.Count(c => c != ' '), 3, 8);
                    Assert.DoesNotContain(forbidden, f => f.IsMatch(number.Whole));
                }
        }

        /// <summary>SC-006: countries are data. The code must not mention any of them.</summary>
        [Fact]
        public void Source_code_knows_no_country()
        {
            var words = Folders.SelectMany(f =>
            {
                var country = CountryReader.Read(f).Country;
                return country.CodeLists.Values.SelectMany(l => l.Entries).Select(e => e.Name)
                    .Append(country.Name.For("en-US")).Select(Regex.Escape).Append("\"" + country.Code + "\"");
            }).ToList();
            var pattern = new Regex(string.Join("|", words.Select(w => w.StartsWith("\"") ? w : $@"\b{w}\b")));
            var files = Directory.GetFiles(RepositoryFiles.Path("src"), "*.cs", SearchOption.AllDirectories)
                .Where(f => !Regex.IsMatch(f, @"[\\/](bin|obj)[\\/]")).ToList();
            Assert.NotEmpty(files);
            foreach (var file in files)
            {
                var match = pattern.Match(File.ReadAllText(file));
                Assert.False(match.Success, $"{file} mentions {match.Value}");
            }
        }
    }
}
