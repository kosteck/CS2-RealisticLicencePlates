using System;
using System.IO;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;

namespace RealisticLicencePlates.Core.Tests
{
    internal static class RepositoryFiles
    {
        public static readonly string Root = FindRoot();

        public static string Path(params string[] parts) => System.IO.Path.Combine(Root, System.IO.Path.Combine(parts));

        /// <summary>The vehicles of the mod itself, without files of a player.</summary>
        public static VehicleCatalogue CuratedVehicles() => VehiclePositionReader.Read(Path("vehicle-plate-positions", "vehicle-plate-positions.json"), null);

        private static string FindRoot()
        {
            for (var folder = new DirectoryInfo(AppContext.BaseDirectory); folder != null; folder = folder.Parent)
                if (Directory.Exists(System.IO.Path.Combine(folder.FullName, "countries")) && File.Exists(System.IO.Path.Combine(folder.FullName, "CLAUDE.md"))) return folder.FullName;
            throw new DirectoryNotFoundException("Repository not found above " + AppContext.BaseDirectory);
        }
    }

    /// <summary>A copy of a country folder that a test may change.</summary>
    internal sealed class CountryCopy : IDisposable
    {
        private readonly string m_parent = Directory.CreateTempSubdirectory("cs2-licence-plates-test-").FullName;

        public CountryCopy(string source = "PL", string name = null)
        {
            Folder = System.IO.Path.Combine(m_parent, name ?? source);
            var from = source == "TEST" ? RepositoryFiles.Path("tests", "countries", source) : RepositoryFiles.Path("countries", source);
            foreach (var file in Directory.GetFiles(from, "*", SearchOption.AllDirectories))
            {
                var target = System.IO.Path.Combine(Folder, System.IO.Path.GetRelativePath(from, file));
                Directory.CreateDirectory(System.IO.Path.GetDirectoryName(target));
                File.Copy(file, target);
            }
        }

        public string Parent => m_parent;

        public string Folder { get; }

        public string File_(string relative) => System.IO.Path.Combine(Folder, relative);

        public void Replace(string old, string text)
        {
            var path = File_("country.json");
            var json = File.ReadAllText(path);
            if (!json.Contains(old)) throw new InvalidOperationException("Not in country.json: " + old);
            File.WriteAllText(path, json.Replace(old, text));
        }

        public void Dispose() => Directory.Delete(m_parent, true);
    }
}
