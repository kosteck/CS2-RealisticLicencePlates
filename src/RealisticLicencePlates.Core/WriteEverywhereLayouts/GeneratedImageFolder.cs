using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using RealisticLicencePlates.Core.Countries;

namespace RealisticLicencePlates.Core.WriteEverywhereLayouts
{
    /// <summary>
    /// Copies the images of each country into a folder named after their content. WE keeps images in a cache on disk and notices a change only
    /// by path and file length of the backgrounds, so another image of the same length or another mask alone would show the old one, even
    /// after a restart (WE 2.2.1227.0, read 2026-12-28).
    /// </summary>
    public static class GeneratedImageFolder
    {
        /// <param name="warn">Told about old folders that could not be deleted. They do no harm and are tried again the next time.</param>
        /// <returns>For each country code the full paths of the copied backgrounds. The paths change if and only if the images do.</returns>
        public static Dictionary<string, string[]> Write(string folder, IEnumerable<Country> countries, Action<string> warn)
        {
            var backgrounds = new Dictionary<string, string[]>();
            var needed = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var country in countries)
            {
                var names = country.Designs.Values.Select(d => d.Background).Distinct().OrderBy(n => n, StringComparer.Ordinal).ToArray();
                var files = names.SelectMany(n => WithCompanions(country.Folder, n)).Distinct().ToDictionary(n => n, n => File.ReadAllBytes(Path.Combine(country.Folder, n)));
                var name = $"{country.Code}-{HashOf(files)}";
                var target = Path.Combine(folder, name);
                needed.Add(name);
                foreach (var file in files)
                {
                    var copy = Path.Combine(target, file.Key);
                    // The folder is named after the content, so only a copy broken off half way can differ. Not opened, as another program may hold it.
                    var there = new FileInfo(copy);
                    if (there.Exists && there.Length == file.Value.Length) continue;
                    Directory.CreateDirectory(Path.GetDirectoryName(copy));
                    File.WriteAllBytes(copy, file.Value);
                }
                backgrounds.Add(country.Code, names.Select(n => Path.GetFullPath(Path.Combine(target, n))).ToArray());
            }
            if (Directory.Exists(folder))
                foreach (var old in Directory.GetDirectories(folder).Where(d => !needed.Contains(Path.GetFileName(d)))) Delete(old, warn);
            return backgrounds;
        }

        private static void Delete(string folder, Action<string> warn)
        {
            try
            {
                Directory.Delete(folder, true);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
                warn($"The old images in {folder} could not be deleted: {e.Message}");
            }
        }

        /// <summary>The background and the files WE finds by itself beside it, such as the mask map.</summary>
        private static IEnumerable<string> WithCompanions(string folder, string background)
        {
            yield return background;
            var inside = Path.GetDirectoryName(background);
            foreach (var file in Directory.GetFiles(Path.Combine(folder, inside), Path.GetFileNameWithoutExtension(background) + "_*").OrderBy(f => f, StringComparer.Ordinal))
                yield return Path.Combine(inside, Path.GetFileName(file)).Replace('\\', '/');
        }

        private static string HashOf(Dictionary<string, byte[]> files)
        {
            using (var sha = SHA256.Create())
            {
                var list = string.Join("\n", files.OrderBy(f => f.Key, StringComparer.Ordinal).Select(f => f.Key + ":" + Hex(sha.ComputeHash(f.Value))));
                return Hex(sha.ComputeHash(Encoding.UTF8.GetBytes(list))).Substring(0, 12);
            }
        }

        private static string Hex(byte[] bytes) => BitConverter.ToString(bytes).Replace("-", "");
    }
}
