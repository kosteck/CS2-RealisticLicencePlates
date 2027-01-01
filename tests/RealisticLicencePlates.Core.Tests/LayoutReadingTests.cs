using System;
using System.IO;
using System.Linq;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;
using Change = RealisticLicencePlates.Core.WriteEverywhereLayouts.LayoutReadingWatch.Change;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>When WE has to read the layouts of all mods again, and what the player and the log see of it.</summary>
    public class LayoutReadingTests
    {
        private static VehiclePosition Vehicle(string prefab, double height = 0.4) =>
            new VehiclePosition { Prefab = prefab, Kind = VehicleKind.Standard, Front = new PlatePosition { Position = new[] { 0, height, 2 } } };

        [Fact]
        public void Only_changed_vehicles_need_a_new_reading_not_countries()
        {
            var countries = CountryReader.ReadAll(new[] { RepositoryFiles.Path("countries") }).Select(r => r.Country).ToList();
            var folder = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;
            try
            {
                var one = countries.Take(1).ToList();
                Assert.True(GeneratedLayoutFolder.Write(folder, new[] { Vehicle("A"), Vehicle("B") }, one));
                Assert.False(GeneratedLayoutFolder.Write(folder, new[] { Vehicle("A"), Vehicle("B") }, one));
                Assert.False(GeneratedLayoutFolder.Write(folder, new[] { Vehicle("A"), Vehicle("B") }, countries));
                Assert.False(GeneratedLayoutFolder.Write(folder, new[] { Vehicle("A"), Vehicle("B") }, one));
                Assert.True(GeneratedLayoutFolder.Write(folder, new[] { Vehicle("A", 0.5), Vehicle("B") }, one));
                Assert.True(GeneratedLayoutFolder.Write(folder, new[] { Vehicle("A", 0.5) }, one));
                Assert.True(GeneratedLayoutFolder.Write(folder, new[] { Vehicle("A", 0.5), Vehicle("C") }, one));
            }
            finally
            {
                Directory.Delete(folder, true);
            }
        }

        [Fact]
        public void A_changed_template_is_written_though_no_new_reading_is_needed()
        {
            var countries = CountryReader.ReadAll(new[] { RepositoryFiles.Path("countries") }).Select(r => r.Country).ToList();
            var folder = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;
            try
            {
                GeneratedLayoutFolder.Write(folder, new[] { Vehicle("A") }, countries);
                var template = Directory.GetFiles(folder, "*.welayout.xml").First();
                var right = File.ReadAllText(template);
                File.WriteAllText(template, "old");
                Assert.False(GeneratedLayoutFolder.Write(folder, new[] { Vehicle("A") }, countries));
                Assert.Equal(right, File.ReadAllText(template));
            }
            finally
            {
                Directory.Delete(folder, true);
            }
        }

        private static TimeSpan Seconds(double s) => TimeSpan.FromSeconds(s);

        [Fact]
        public void Note_shows_while_WE_reads_and_goes_away_with_the_time_taken()
        {
            var watch = new LayoutReadingWatch();
            Assert.Equal(Change.None, watch.Update(false, Seconds(1)));
            Assert.False(watch.IsReading);
            Assert.Equal(Change.None, watch.Update(true, Seconds(5)));
            Assert.True(watch.IsReading);
            Assert.Equal(Change.Finished, watch.Update(false, Seconds(42)));
            Assert.False(watch.IsReading);
            Assert.Equal(Seconds(37), watch.Duration);
            Assert.Equal(Change.None, watch.Update(false, Seconds(43)));
        }

        [Fact]
        public void Note_does_not_stay_if_WE_never_finishes_and_works_again_afterwards()
        {
            var watch = new LayoutReadingWatch();
            watch.Update(true, Seconds(0));
            Assert.Equal(Change.TooLong, watch.Update(true, LayoutReadingWatch.Limit));
            Assert.False(watch.IsReading);
            Assert.Equal(Change.None, watch.Update(true, LayoutReadingWatch.Limit + Seconds(1)));
            Assert.Equal(Change.Finished, watch.Update(false, LayoutReadingWatch.Limit + Seconds(2)));
            watch.Update(true, LayoutReadingWatch.Limit + Seconds(3));
            Assert.True(watch.IsReading);
        }
    }
}
