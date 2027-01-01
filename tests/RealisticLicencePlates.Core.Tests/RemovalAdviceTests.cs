using System.IO;
using System.Xml.Linq;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>FR-024: the player finds the same advice in both places.</summary>
    public class RemovalAdviceTests
    {
        private const string Advice = "You can remove this mod at any time. Keep a copy of your save, turn the mod off, load the city and save it. "
            + "The plates disappear, nothing else changes. Write Everywhere keeps a tiny unused entry in the save; it does no harm.";
        private const string AdviceForWriteEverywhere = "Do you want to remove Write Everywhere too? Remove this mod first, then follow the advice of Write Everywhere.";

        [Theory]
        [InlineData("README.md")]
        [InlineData("src/RealisticLicencePlates/Properties/PublishConfiguration.xml")]
        public void Same_advice_in_every_place(string file)
        {
            var text = File.ReadAllText(RepositoryFiles.Path(file));
            Assert.Contains(Advice, text);
            Assert.Contains(AdviceForWriteEverywhere, text);
        }

        [Fact]
        public void Description_for_Paradox_Mods_is_valid_and_needs_Write_Everywhere() =>
            Assert.Equal("92908", (string)XElement.Load(RepositoryFiles.Path("src/RealisticLicencePlates/Properties/PublishConfiguration.xml")).Element("Dependency").Attribute("Id"));
    }
}
