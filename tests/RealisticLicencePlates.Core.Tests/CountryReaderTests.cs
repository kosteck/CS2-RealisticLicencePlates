using System;
using System.IO;
using System.Linq;
using RealisticLicencePlates.Core.Countries;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public class CountryReaderTests
    {
        [Fact]
        public void Reads_the_built_in_and_the_test_country()
        {
            var results = CountryReader.ReadAll(new[] { RepositoryFiles.Path("countries"), RepositoryFiles.Path("tests", "countries") });
            Assert.All(results, r => Assert.True(r.IsUsable, string.Join("; ", r.Errors)));
            Assert.Equal(new[] { "CHIRP", "CHIRP_BAND", "DE", "GB", "PL", "UA", "US_CA", "TEST" }, results.Select(r => r.Country.Code));
            Assert.NotNull(results.SingleOrDefault(r => r.Country.Code == File.ReadAllText(RepositoryFiles.Path("countries", "default-country.txt")).Trim()));
            var poland = results.Single(r => r.Country.Code == "PL").Country;
            Assert.Equal("Polska", poland.Name.For("pl-PL"));
            Assert.Equal("Poland", poland.Name.For("de-DE"));
            Assert.Equal(Enum.GetValues<PlateSlot>().Length, poland.Slots.Count);
        }

        [Fact]
        public void Test_country_has_different_plates_in_front_and_at_the_back()
        {
            var slots = CountryReader.Read(RepositoryFiles.Path("tests", "countries", "TEST")).Country.Slots;
            Assert.NotEqual(slots[PlateSlot.Front], slots[PlateSlot.Rear]);
            Assert.NotEqual(slots[PlateSlot.NarrowFront], slots[PlateSlot.NarrowRear]);
        }

        [Fact]
        public void Missing_description() => Fails(c => File.Delete(c.File_("country.json")), "country.json", "missing");

        [Fact]
        public void Broken_json() => Fails(c => File.WriteAllText(c.File_("country.json"), "{ \"code\": "), "country.json", "");

        [Fact]
        public void Empty_description() => Fails(c => File.WriteAllText(c.File_("country.json"), "null"), "country.json", "");

        [Theory]
        [InlineData("\"code\": \"PL\",", "", "code")]
        [InlineData("\"width\": 520,", "", "width")]
        [InlineData("\"code\": \"PL\"", "\"code\": \"PL\", \"colour\": 1", "colour")]
        [InlineData("\"middle\": 57,", "\"midle\": 57,", "midle")]
        [InlineData("\"width\": 520", "\"width\": \"wide\"", "wide")]
        [InlineData("\"width\": 520", "\"width\": 0", "width")]
        [InlineData("\"width\": 520", "\"width\": NaN", "width")]
        [InlineData("\"right\": 489", "\"right\": 60", "right")]
        [InlineData("#121212", "black", "colour")]
        [InlineData("\"show\": \"row1\"", "\"show\": \"row3\"", "row3")]
        [InlineData("\"NarrowRear\"", "\"Roof\"", "Roof")]
        [InlineData("\"en\": \"Poland\",", "", "English")]
        [InlineData("\"formatVersion\": 1", "\"formatVersion\": 2", "newer version of the mod")]
        [InlineData("\"formatVersion\": 1", "\"formatVersion\": 0", "formatVersion 0")]
        [InlineData("images/PlateLong.png", "images/Nothing.png", "missing")]
        [InlineData("images/PlateLong.png", "../PL/images/PlateLong.png", "inside the folder")]
        [InlineData("images/PlateLong.png", "C:/PlateLong.png", "inside the folder")]
        [InlineData("\"Front\": \"long\"", "\"Front\": \"huge\"", "huge")]
        [InlineData("\"font\": \"car\"", "\"font\": \"van\"", "van")]
        [InlineData("codes/districts.csv", "codes/nothing.csv", "missing")]
        [InlineData("\"default\": \"Warszawa\"", "\"default\": \"Atlantis\"", "Atlantis")]
        [InlineData("\"list\": \"districts\"", "\"list\": \"towns\"", "towns")]
        [InlineData("{districts} 99999", "{towns} 99999", "towns")]
        [InlineData("{districts} 99999", "{districts} 9999X", "not understood")]
        [InlineData("{districts} 99999", "", "empty")]
        [InlineData("{districts} 99999", "99999", "codeLength needs a code")]
        [InlineData("{districts.voivodeship} 999\"", "{districts.county} 999\"", "county")]
        [InlineData("\"codeLength\": [3]", "\"codeLength\": [4]", "no pattern for the code")]
        [InlineData("\"letters\": \"ACE", "\"forbidden\": [\"[\"], \"letters\": \"ACE", "regular expression")]
        [InlineData("\"letters\": \"ACE", "\"forbidden\": [\"^KRA\"], \"letters\": \"ACE", "forbidden")]
        public void Mistake_in_the_description(string old, string text, string reason) => Fails(c => c.Replace(old, text), null, reason);

        [Theory]
        [InlineData("{ \"gap\": true }", "{ \"gap\": true, \"digits\": 3 }", "exactly one")]
        [InlineData("{ \"digits\": 3 }", "{ \"digits\": 0 }", "digits")]
        [InlineData("\"weight\": 1", "\"weight\": 1, \"pattern\": \"999\"", "either pattern or parts")]
        public void Mistake_in_the_parts_of_a_pattern(string old, string text, string reason)
        {
            const string parts = "{ \"weight\": 1, \"parts\": [{ \"code\": \"districts\" }, { \"gap\": true }, { \"digits\": 3 }] }";
            Fails(c => c.Replace("{ \"weight\": 35, \"codeLength\": [2], \"pattern\": \"{districts} 9999\" }", parts.Replace(old, text)), "country.json", reason);
        }

        [Theory]
        [InlineData("name,weight,codes", "name;weight;codes", "missing in the first line")]
        [InlineData("Sopot,1", "Sopot,0", "weight")]
        [InlineData("Sopot,1", "Sopot,much", "weight")]
        [InlineData("Sopot,1,GSP,G", "Sopot,1,,G", "no code")]
        [InlineData("Sopot,1,GSP,G", "Sopot,1,GSP", "3 fields instead of 4")]
        [InlineData("Sopot,1,GSP,G", "Sopot,1,GSP,", "voivodeship")]
        [InlineData("Sopot,1", "Gdynia,1", "twice")]
        public void Mistake_in_the_code_list(string old, string text, string reason) => Fails(c =>
        {
            var path = c.File_("codes/districts.csv");
            var list = File.ReadAllText(path);
            Assert.Contains(old, list);
            File.WriteAllText(path, list.Replace(old, text));
        }, "codes/districts.csv", reason);

        [Fact]
        public void Folder_name_differs()
        {
            using var copy = new CountryCopy("PL", "Poland");
            Assert.Contains("folder name", Assert.Single(CountryReader.Read(copy.Folder).Errors).Reason);
        }

        [Fact]
        public void Image_is_no_png() => Fails(c => File.WriteAllText(c.File_("images/PlateLong.png"), "no image, but long enough to have a header"), "images/PlateLong.png", "PNG");

        [Fact]
        public void Image_is_too_large() => Fails(c =>
        {
            var bytes = File.ReadAllBytes(c.File_("images/PlateLong.png"));
            bytes[18] = 8;    // width 2048 + 16
            File.WriteAllBytes(c.File_("images/PlateLong.png"), bytes);
        }, "images/PlateLong.png", "2046");

        [Fact]
        public void Image_name_is_too_long()
        {
            var name = new string('x', 30);
            Fails(c =>
            {
                File.Copy(c.File_("images/PlateLong.png"), c.File_($"images/{name}.png"));
                File.Copy(c.File_("images/PlateLong_MaskMap.png"), c.File_($"images/{name}_MaskMap.png"));
                c.Replace("images/PlateLong", "images/" + name);
            }, $"images/{name}.png", "29");
        }

        [Fact]
        public void Font_is_no_font() => Fails(c => File.WriteAllText(c.File_("fonts/PolishLicencePlate.ttf"), "text"), "fonts/PolishLicencePlate.ttf", "TrueType");

        [Fact]
        public void All_mistakes_are_listed()
        {
            using var copy = new CountryCopy();
            copy.Replace("#121212", "black");
            File.Delete(copy.File_("fonts/PolishLicencePlate.ttf"));
            var files = CountryReader.Read(copy.Folder).Errors.Select(e => e.File).ToList();
            Assert.Contains("country.json", files);
            Assert.Contains("fonts/PolishLicencePlate.ttf", files);
        }

        [Fact]
        public void First_folder_wins_if_two_have_the_same_code()
        {
            using var copy = new CountryCopy();
            var results = CountryReader.ReadAll(new[] { RepositoryFiles.Path("countries"), copy.Parent, Path.Combine(copy.Parent, "does-not-exist") });
            var second = Assert.Single(results, r => !r.IsUsable);
            Assert.Same(second, results.Last());
            Assert.Contains(RepositoryFiles.Path("countries", "PL"), Assert.Single(second.Errors).Reason);
        }

        private static void Fails(Action<CountryCopy> change, string file, string reason)
        {
            using var copy = new CountryCopy();
            change(copy);
            var result = CountryReader.Read(copy.Folder);
            Assert.False(result.IsUsable);
            Assert.Null(result.Country);
            Assert.Contains(result.Errors, e => (file == null || e.File == file) && e.ToString().Contains(reason));
        }
    }
}
