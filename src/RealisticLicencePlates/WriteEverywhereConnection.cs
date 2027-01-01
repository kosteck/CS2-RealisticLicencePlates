using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;

namespace RealisticLicencePlates
{
    /// <summary>Hands the images and layouts of all countries to WE.</summary>
    internal static class WriteEverywhereConnection
    {
        /// <summary>The backgrounds WE has, by country.</summary>
        private static readonly Dictionary<string, string[]> s_images = new Dictionary<string, string[]>();

        /// <summary>Once per start of the game.</summary>
        public static void RegisterLayouts(WriteEverywhereMembers members, string layoutFolder)
        {
            if (members.RegisterCustomTemplates == null) throw new InvalidOperationException("This version of Write Everywhere takes no layouts from other mods");
            if (!(bool)members.RegisterCustomTemplates.Invoke(null, new object[] { typeof(Mod).Assembly, layoutFolder }))
                throw new InvalidOperationException($"Write Everywhere did not take the layouts from {layoutFolder}");
            Mod.Log.Info($"Layouts handed to Write Everywhere from {layoutFolder}");
        }

        /// <summary>Gives WE the images that are new or changed and takes away those of countries that are gone.</summary>
        public static void UpdateImages(WriteEverywhereMembers members, string imageFolder, IEnumerable<Country> countries)
        {
            if (members.RegisterImageAtlas == null) throw new InvalidOperationException("This version of Write Everywhere takes no images from other mods");
            var mod = typeof(Mod).Assembly;
            var images = GeneratedImageFolder.Write(imageFolder, countries, warning => Mod.Log.Warn(warning));
            foreach (var code in s_images.Keys.Where(c => !images.TryGetValue(c, out var now) || !now.SequenceEqual(s_images[c])).ToArray())
            {
                members.DeleteImageAtlas(mod, WriteEverywhereNames.Atlas(code));
                s_images.Remove(code);
            }
            foreach (var country in images.Where(i => !s_images.ContainsKey(i.Key)).ToArray())
            {
                Action<string> done = name => Mod.Log.Info($"Images of {country.Key}: Write Everywhere finished {name}");
                members.RegisterImageAtlas.Invoke(null, new object[] { mod, WriteEverywhereNames.Atlas(country.Key), country.Value, done });
                s_images.Add(country.Key, country.Value);
            }
        }
    }
}
