using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Xml.Linq;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public class VehicleLayoutTests
    {
        private const string PropPrefix = VehiclePositionReader.PropPrefix;
        private static readonly VehicleCatalogue Catalogue = RepositoryFiles.CuratedVehicles();
        private static readonly List<VehiclePosition> Vehicles = Catalogue.Vehicles.Where(v => !v.Prefab.StartsWith(PropPrefix)).ToList();
        /// <summary>The vehicles of the PoC; vehicles added later have no layout there to compare with.</summary>
        private static readonly List<VehiclePosition> PocVehicles = Vehicles.Where(v => PocLayouts.Files.ContainsKey(v.Prefab + VehicleLayoutWriter.Extension)).ToList();
        private static readonly List<VehiclePosition> Props = Catalogue.Vehicles.Where(v => v.Prefab.StartsWith(PropPrefix)).ToList();

        // 2026-12-26: long plates instead of short ones on these five, so some of them moved. The others must stay as in the PoC.
        private static readonly string[] NowLong = { "mustang22us01VG", "MuscleCar02", "MuscleCar04", "MuscleCar05", "Family SUV" };
        private static readonly string[] Moved = { "MuscleCar02", "MuscleCar04", "Family SUV" };   // Family SUV: own measurement since 2027-01-01

        [Fact]
        public void Every_vehicle_of_the_poc_is_there()
        {
            Assert.Equal(72, PocVehicles.Count);
            Assert.Equal(PocLayouts.Files.Keys.Where(f => f.EndsWith(VehicleLayoutWriter.Extension)).OrderBy(f => f),
                PocVehicles.Select(v => v.Prefab + VehicleLayoutWriter.Extension).OrderBy(f => f));
        }

        [Fact]
        public void The_file_of_the_mod_has_no_mistakes()
        {
            Assert.Empty(Catalogue.Mistakes);
            Assert.Empty(Catalogue.Notices);
        }

        /// <summary>SC-007 of specification 002: without entries of their own.</summary>
        [Fact]
        public void Each_prop_has_the_places_of_its_vehicle()
        {
            Assert.Equal(Vehicles.Count, Props.Count);
            foreach (var prop in Props)
            {
                var vehicle = Vehicles.Single(v => v.Prefab == prop.Prefab.Substring(PropPrefix.Length));
                Assert.Equal(VehicleLayoutWriter.Write(vehicle).ToString(), VehicleLayoutWriter.Write(prop).ToString());
                Assert.Equal(vehicle.Kind, prop.Kind);
            }
        }

        /// <summary>Each narrow model is chosen on purpose (docs/decisions.md), so a new one has to be added here on purpose.</summary>
        [Fact]
        public void Only_approved_models_have_narrow_plates() =>
            Assert.Equal(
                new[]
                {
                    "Fiat Topolino", "MuscleCar01", "MuscleCar03", "Powerwagon24us01RTIE", "Powerwagon24us02RTIE", "altima24us01SH", "ami22eu01VG",
                    "escape20us01VG", "f45022us01VG", "f45022us02VG", "galant98us01VG", "galant98us02VG", "golf95us01VG",
                    "golf95us02VG", "phantom24us01VG", "phantom24us02VG", "tahoe22US01VGSH", "tonale22us01VG",
                },
                Vehicles.Where(v => v.Kind == VehicleKind.Narrow).Select(v => v.Prefab).OrderBy(p => p, System.StringComparer.Ordinal));

        [Fact]
        public void Positions_and_tilt_are_those_of_the_poc()
        {
            foreach (var vehicle in PocVehicles.Where(v => !Moved.Contains(v.Prefab)))
            {
                var expected = PocLayouts.Files[vehicle.Prefab + VehicleLayoutWriter.Extension];
                var actual = VehicleLayoutWriter.Write(vehicle);
                Assert.Equal(expected.Elements().Count(), actual.Elements().Count());
                foreach (var (e, a) in expected.Descendants("self").Zip(actual.Descendants("self")))
                {
                    Assert.Equal((string)e.Attribute("itemName"), (string)a.Attribute("itemName"));
                    PocLayouts.AssertSame(e.Element("transform"), a.Element("transform"), vehicle.Prefab);
                }
            }
        }

        /// <summary>Both plates turned to the vehicle's right: each stands 6 mm in front of its place, along the way it looks.</summary>
        [Theory]
        [InlineData(true, 30)]
        [InlineData(false, 150)]
        public void A_turned_plate_looks_to_the_right_of_the_vehicle(bool front, double expectedRotation)
        {
            var place = new PlatePosition { Position = new double[] { 0, 0.5, front ? 2 : -2 }, TurnRightDegrees = 30 };
            var transform = VehicleLayoutWriter.Write(new VehiclePosition { Prefab = "X", Front = front ? place : null, Rear = front ? null : place }).Descendants("transform").Single();
            double Value(string vector, string axis) => (double)transform.Element(vector).Attribute(axis);
            Assert.Equal(expectedRotation, Value("offsetRotation", "y"), 3);
            Assert.Equal(0.003, Value("offsetPosition", "x"), 4);
            Assert.Equal(front ? 2.0052 : -2.0052, Value("offsetPosition", "z"), 4);
        }

        [Fact]
        public void Each_plate_asks_for_the_template_of_its_place()
        {
            var pocSlots = new Dictionary<string, VehicleKind>
            {
                ["PlateSlot_Long"] = VehicleKind.Standard, ["PlateSlot_Short"] = VehicleKind.Narrow, ["PlateSlot_Motorcycle"] = VehicleKind.Motorcycle,
            };
            foreach (var vehicle in PocVehicles)
            {
                var poc = PocLayouts.Files[vehicle.Prefab + VehicleLayoutWriter.Extension].Descendants("layout").Select(l => pocSlots[l.Value]).Distinct().Single();
                Assert.Equal(NowLong.Contains(vehicle.Prefab) ? VehicleKind.Standard : poc, vehicle.Kind);
            }
            foreach (var vehicle in Vehicles)
            {
                foreach (var plate in VehicleLayoutWriter.Write(vehicle).Descendants("self"))
                {
                    var slot = vehicle.SlotOf((string)plate.Attribute("itemName") == "Front plate");
                    Assert.Equal(vehicle.Kind, CountryReader.KindOf(slot));
                    Assert.Equal($"&RealisticLicencePlates.PlateTemplateNames;{slot}", (string)plate.Descendants("layout").Single().Attribute("formulae"));
                }
            }
        }

        [Fact]
        public void Folder_contains_exactly_the_generated_layouts()
        {
            var folder = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;
            try
            {
                File.WriteAllText(Path.Combine(folder, "OldCountry_Front.welayout.xml"), "<WELayout/>");
                File.WriteAllText(Path.Combine(folder, "note.txt"), "not ours");
                var countries = CountryReader.ReadAll(new[] { RepositoryFiles.Path("countries"), RepositoryFiles.Path("tests", "countries") }).Select(r => r.Country).ToList();
                GeneratedLayoutFolder.Write(folder, Catalogue.Vehicles, countries);
                GeneratedLayoutFolder.Write(folder, Catalogue.Vehicles, countries);
                Assert.False(File.Exists(Path.Combine(folder, "OldCountry_Front.welayout.xml")));
                Assert.True(File.Exists(Path.Combine(folder, "note.txt")));
                Assert.Equal(Catalogue.Vehicles.Count, Directory.GetFiles(folder, "*.wedefault.xml").Length);
                Assert.Equal(countries.Count * 5, Directory.GetFiles(folder, "*.welayout.xml").Length);
                foreach (var file in Directory.GetFiles(folder, "*.xml")) Assert.Equal("WELayout", XElement.Load(file).Name);
            }
            finally
            {
                Directory.Delete(folder, true);
            }
        }
    }
}
