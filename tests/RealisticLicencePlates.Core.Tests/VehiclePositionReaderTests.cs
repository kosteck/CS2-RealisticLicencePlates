using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>What concerns folders and several files. The rules for one file are in SharedVehiclePositionExamplesTests.</summary>
    public sealed class VehiclePositionReaderTests : IDisposable
    {
        private const string Car = "\"kind\": \"standard\", \"front\": { \"position\": [0, 0.4, 2], \"tiltUpDegrees\": 0 }, \"rear\": { \"position\": [0, 0.7, -2], \"tiltUpDegrees\": 5 }";
        private readonly string m_folder = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;

        public void Dispose() => Directory.Delete(m_folder, true);

        private static string Entry(string prefab, string rest = Car) => $"{{ \"prefab\": \"{prefab}\", {rest} }}";

        private static string Same(string prefab, string other) => Entry(prefab, $"\"sameAs\": \"{other}\"");

        private static string CarAt(double y) => Car.Replace("0.4", y.ToString(System.Globalization.CultureInfo.InvariantCulture));

        private static string File_(params string[] entries) => "{ \"formatVersion\": 1, \"vehicles\": [" + string.Join(",", entries) + "] }";

        /// <param name="player">File name and content, in turns.</param>
        private VehicleCatalogue Read(string curated, params string[] player)
        {
            var folder = Path.Combine(m_folder, Guid.NewGuid().ToString("N"));
            var vehicles = Path.Combine(folder, "vehicles");
            Directory.CreateDirectory(vehicles);
            File.WriteAllText(Path.Combine(folder, "curated.json"), curated);
            for (var i = 0; i < player.Length; i += 2)
            {
                var file = Path.Combine(vehicles, player[i]);
                Directory.CreateDirectory(Path.GetDirectoryName(file)!);
                File.WriteAllText(file, player[i + 1]);
            }
            return VehiclePositionReader.Read(Path.Combine(folder, "curated.json"), vehicles);
        }

        /// <summary>Without the props that follow each vehicle by themselves; they have tests of their own.</summary>
        private static IEnumerable<VehiclePosition> Vehicles(VehicleCatalogue c) => c.Vehicles.Where(v => !v.Prefab.StartsWith(VehiclePositionReader.PropPrefix));

        private static string[] Shown(VehicleCatalogue c) => Shown(Vehicles(c));

        private static string[] Shown(IEnumerable<VehiclePosition> vehicles) =>
            vehicles.Select(v => $"{v.Prefab} {v.Kind} {Text(v.Front)} {Text(v.Rear)}").Order(StringComparer.Ordinal).ToArray();

        private static string Text(PlatePosition p) => p == null ? "-" : FormattableString.Invariant($"{string.Join("/", p.Position.Select(x => FormattableString.Invariant($"{x}")))}@{p.TiltUpDegrees}");

        private static double FrontHeight(VehicleCatalogue c, string prefab) => c.Vehicles.Single(v => v.Prefab == prefab).Front.Position[1];

        [Fact]
        public void Works_without_the_folder_of_the_player()
        {
            File.WriteAllText(Path.Combine(m_folder, "curated.json"), File_(Entry("A")));
            var c = VehiclePositionReader.Read(Path.Combine(m_folder, "curated.json"), Path.Combine(m_folder, "missing"));
            Assert.Equal(new[] { "A Standard 0/0.4/2@0 0/0.7/-2@5" }, Shown(c));
            Assert.Empty(c.Mistakes);
        }

        [Fact]
        public void One_file_or_several_give_the_same()
        {
            var one = Read(File_(Entry("A")), "all.json", File_(Entry("B"), Same("C", "B"), Entry("D", "\"plates\": false")));
            var several = Read(File_(Entry("A")), "1.json", File_(Same("C", "B")), "2.json", File_(Entry("D", "\"plates\": false")), "3.json", File_(Entry("B")), "4.json", File_());
            Assert.Equal(new[] { "A", "B", "C" }, Vehicles(one).Select(v => v.Prefab).Order());
            Assert.Equal(Shown(one), Shown(several));
            Assert.Empty(one.Mistakes.Concat(several.Mistakes));
        }

        [Fact]
        public void A_notice_names_the_file_that_replaces_a_position_of_the_mod()
        {
            var c = Read(File_(Entry("Car07")), "mine.json", File_(Entry("Car07", CarAt(1.1))));
            Assert.Contains("mine.json", Assert.Single(c.Notices));
            Assert.Contains("Car07", c.Notices[0]);
        }

        [Fact]
        public void The_first_file_of_the_player_counts()
        {
            var c = Read(File_(), "b.json", File_(Entry("X", CarAt(2))), "A.json", File_(Entry("X", CarAt(1)), Entry("X", CarAt(3))));
            Assert.Equal(1, FrontHeight(c, "X"));
            Assert.Equal(2, c.Notices.Count);
            Assert.Contains(c.Notices, n => n.Contains("A.json") && n.Contains("b.json"));
        }

        [Fact]
        public void A_faulty_file_leaves_the_other_files_alone()
        {
            var c = Read(File_(Entry("Good")), "1.json", "[]", "2.json", File_(Entry("Mine")));
            Assert.Equal(new[] { "Good", "Mine" }, Vehicles(c).Select(v => v.Prefab).Order());
            Assert.Equal("1.json", Assert.Single(c.Mistakes).File);
        }

        [Fact]
        public void Schema_and_other_files_are_not_read()
        {
            var c = Read(File_(Entry("Good")), VehiclePositionReader.SchemaFile, "{}", "note.txt", "hello", "pack/" + VehiclePositionReader.SchemaFile, "{}");
            Assert.Empty(c.Mistakes);
        }

        [Fact]
        public void Subfolders_are_read_after_the_folder_itself()
        {
            var c = Read(File_(), "a/1.json", File_(Entry("X", CarAt(2)), Entry("Y", CarAt(2))), "a/deep/1.json", File_(Entry("Y", CarAt(3)), Entry("Z", CarAt(3))), "z.json", File_(Entry("X", CarAt(1))));
            Assert.Equal(1, FrontHeight(c, "X"));
            Assert.Equal(2, FrontHeight(c, "Y"));
            Assert.Equal(3, FrontHeight(c, "Z"));
            Assert.Empty(c.Mistakes);
            Assert.Contains(c.Notices, n => n.Contains("z.json") && n.Contains("a/1.json"));
        }

        [Fact]
        public void A_mistake_in_a_subfolder_names_the_folder_too()
        {
            var c = Read(File_(Entry("Good")), "pack/1.json", "[]", "1.json", File_(Entry("Mine")));
            Assert.Equal(new[] { "Good", "Mine" }, Vehicles(c).Select(v => v.Prefab).Order());
            Assert.Equal("pack/1.json", Assert.Single(c.Mistakes).File);
        }

        [Fact]
        public void A_locked_file_is_a_mistake_and_no_crash()
        {
            var folder = Directory.CreateDirectory(Path.Combine(m_folder, "locked")).FullName;
            File.WriteAllText(Path.Combine(m_folder, "c.json"), File_(Entry("Good")));
            using var _ = new FileStream(Path.Combine(folder, "mine.json"), FileMode.Create, FileAccess.Write, FileShare.None);
            var c = VehiclePositionReader.Read(Path.Combine(m_folder, "c.json"), folder);
            Assert.Single(Vehicles(c));
            Assert.Equal("mine.json", Assert.Single(c.Mistakes).File);
        }
    }
}
