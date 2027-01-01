using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public class PlateTemplateTests
    {
        private static readonly Country Poland = CountryReader.Read(RepositoryFiles.Path("countries", "PL")).Country;

        [Theory]
        [InlineData(PlateSlot.Front, "PlateSlot_Long")]
        [InlineData(PlateSlot.Rear, "PlateSlot_Long")]
        [InlineData(PlateSlot.NarrowFront, "PlateSlot_Short")]
        [InlineData(PlateSlot.NarrowRear, "PlateSlot_Short")]
        [InlineData(PlateSlot.Motorcycle, "PlateSlot_Motorcycle")]
        public void Polish_plates_look_as_in_the_poc(PlateSlot slot, string poc)
        {
            var country = CountryReader.Read(RepositoryFiles.Path("countries", "PL")).Country;
            var design = country.Designs[country.Slots[slot]];
            if (slot == PlateSlot.Motorcycle) (design.Texts[0].Left, design.Texts[0].Right) = (63, 133);   // wider since 2026-12-29, for codes of three letters
            var expected = WithoutNames(PocLayouts.Files[poc + PlateTemplateWriter.Extension]);
            var actual = WithoutNames(PlateTemplateWriter.Write(country, design));
            // Half a unit of the last digit written by the PoC generator.
            PocLayouts.AssertSame(expected, actual, slot.ToString(), 0.51e-6);
        }

        [Fact]
        public void Plates_stay_visible_close_up_and_numbers_can_change()
        {
            foreach (var design in Poland.Designs.Values)
            {
                var template = PlateTemplateWriter.Write(Poland, design);
                Assert.All(template.Descendants("emissiveIntensity"), e => Assert.Equal("4", e.Value));
                Assert.All(template.Descendants("emissiveColor"), e => Assert.Equal("000000FF", e.Value));
                Assert.Same(template, template.Descendants("updateGroup").Single().Parent);
            }
        }

        [Fact]
        public void Text_comes_from_the_functions_of_the_mod()
        {
            var formulas = Poland.Designs.Values.SelectMany(d => PlateTemplateWriter.Write(Poland, d).Descendants("text")).Select(t => (string)t.Attribute("formulae"));
            Assert.Equal(new[] { "Whole", "Whole", "Row1", "Row2" }.Select(m => $"&RealisticLicencePlates.PlateNumber;{m}"), formulas);
        }

        [Fact]
        public void Names_fit_the_limits_of_write_everywhere()
        {
            const string longestCode = "ABCDEFGHIJ", longestFont = "abcdefghijkl";
            Assert.True(Encoding.UTF8.GetByteCount(WriteEverywhereNames.Font(longestCode, longestFont)) <= 29);
            Assert.True($"{WriteEverywhereNames.ModId}:{WriteEverywhereNames.Atlas(longestCode)}".Length <= 60);
            Assert.Matches(new Regex(@"\A[A-Za-z0-9_]{3,}\z"), WriteEverywhereNames.Atlas("PL"));
        }

        /// <summary>Names, formulas and samples are meant to differ from the PoC.</summary>
        private static XElement WithoutNames(XElement template)
        {
            template = new XElement(template);
            foreach (var attribute in template.Descendants().Attributes().Where(a => a.Name == "itemName" || a.Name == "atlas" || a.Name == "fontName").ToList()) attribute.Value = "";
            foreach (var text in template.Descendants("text")) text.ReplaceAll();
            return template;
        }
    }
}
