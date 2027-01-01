using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public class VehiclesInGameTests
    {
        private static VehiclePosition Vehicle(string prefab, double height = 0.4) =>
            new VehiclePosition { Prefab = prefab, Kind = VehicleKind.Standard, Front = new PlatePosition { Position = new[] { 0, height, 2 } } };

        private static Dictionary<string, List<int>> Game(params (string Name, int Number)[] prefabs) =>
            prefabs.GroupBy(p => p.Name).ToDictionary(g => g.Key, g => g.Select(p => p.Number).ToList());

        [Fact]
        public void Every_vehicle_counts_as_long_as_the_prefabs_are_not_known()
        {
            var vehicles = new[] { Vehicle("A"), Vehicle("B") };
            Assert.Equal(vehicles, VehiclesInGame.Of(vehicles, null));
        }

        /// <summary>WE compares the names exactly, too.</summary>
        [Fact]
        public void Only_vehicles_of_the_game_stay()
        {
            var vehicles = new[] { Vehicle("A"), Vehicle("b"), Vehicle("C"), Vehicle("Prop_A") };
            Assert.Equal(new[] { "A" }, VehiclesInGame.Of(vehicles, Game(("A", 0), ("B", 1), ("Other", 2))).Select(v => v.Prefab));
        }

        [Fact]
        public void Props_that_came_later_get_the_layout_and_vehicles_keep_theirs()
        {
            var vehicles = new[] { Vehicle("A"), Vehicle("Prop_A"), Vehicle("Prop_B", 0.7) };
            var missing = VehiclesInGame.MissingLayouts(vehicles, Game(("A", 3), ("Prop_A", 8)), n => n == 3);
            Assert.Equal(new[] { 8 }, Assert.Single(missing).Value);
            Assert.Equal(VehicleLayoutWriter.Write(vehicles[1]).ToString(), missing.Keys.Single());
        }

        [Fact]
        public void Equal_layouts_are_put_together_and_prefabs_of_the_same_name_all_get_one()
        {
            var vehicles = new[] { Vehicle("A"), Vehicle("B"), Vehicle("C", 0.7) };
            var missing = VehiclesInGame.MissingLayouts(vehicles, Game(("A", 1), ("A", 2), ("B", 3), ("C", 4)), n => false);
            Assert.Equal(new[] { "1,2,3", "4" }, missing.Values.Select(n => string.Join(",", n)).OrderBy(n => n));
        }

        [Fact]
        public void Nothing_to_add_in_the_second_city_of_a_session() =>
            Assert.Empty(VehiclesInGame.MissingLayouts(new[] { Vehicle("A") }, Game(("A", 1)), n => true));

        /// <summary>First without the props, then with them: the folder is the same as if it had been written in one go.</summary>
        [Fact]
        public void Folder_follows_the_vehicles_of_the_game()
        {
            var all = RepositoryFiles.CuratedVehicles().Vehicles;
            var countries = CountryReader.ReadAll(new[] { RepositoryFiles.Path("countries") }).Select(r => r.Country).ToList();
            var root = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;
            try
            {
                string whole = Path.Combine(root, "whole"), changed = Path.Combine(root, "changed");
                GeneratedLayoutFolder.Write(whole, all, countries);
                GeneratedLayoutFolder.Write(changed, all, countries);
                File.WriteAllText(Path.Combine(changed, "note.txt"), "not ours");

                var few = all.Where(v => !v.Prefab.StartsWith(VehiclePositionReader.PropPrefix)).Take(10).ToList();
                GeneratedLayoutFolder.SetVehicles(changed, few);
                Assert.Equal(few.Select(v => v.Prefab + ".wedefault.xml").Order(StringComparer.Ordinal), Names(changed, "*.wedefault.xml"));
                Assert.Equal(Names(whole, "*.welayout.xml"), Names(changed, "*.welayout.xml"));
                Assert.True(File.Exists(Path.Combine(changed, "note.txt")));

                GeneratedLayoutFolder.SetVehicles(changed, all);
                Assert.Equal(Names(whole, "*.xml"), Names(changed, "*.xml"));
                foreach (var name in Names(whole, "*.xml")) Assert.Equal(File.ReadAllBytes(Path.Combine(whole, name)), File.ReadAllBytes(Path.Combine(changed, name)));
            }
            finally
            {
                Directory.Delete(root, true);
            }
        }

        [Fact]
        public void Entries_of_the_player_are_known_with_their_file()
        {
            var root = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;
            try
            {
                File.WriteAllText(Path.Combine(root, "mine.json"), "{ \"formatVersion\": 1, \"vehicles\": [{ \"prefab\": \"MyCar\", \"sameAs\": \"Car07\" }] }");
                var catalogue = VehiclePositionReader.Read(RepositoryFiles.Path("vehicle-plate-positions", "vehicle-plate-positions.json"), root);
                Assert.Equal(new[] { new KeyValuePair<string, string>("MyCar", "mine.json") }, catalogue.PlayerEntries);
                Assert.Contains(catalogue.Vehicles, v => v.Prefab == "Prop_MyCar");
            }
            finally
            {
                Directory.Delete(root, true);
            }
        }

        private static string[] Names(string folder, string pattern) =>
            Directory.GetFiles(folder, pattern).Select(Path.GetFileName).Order(StringComparer.Ordinal).ToArray()!;
    }
}
