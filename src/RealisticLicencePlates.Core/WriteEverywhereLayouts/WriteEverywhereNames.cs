using System;
using RealisticLicencePlates.Core.Countries;

namespace RealisticLicencePlates.Core.WriteEverywhereLayouts
{
    /// <summary>Names shared by the layout files, the text functions and the registration in WE.</summary>
    public static class WriteEverywhereNames
    {
        /// <summary>WE uses the name of the assembly as the name of the mod.</summary>
        public const string ModId = "RealisticLicencePlates";
        public const string TemplateNamesClass = ModId + ".PlateTemplateNames";
        public const string PlateNumberClass = ModId + ".PlateNumber";

        /// <summary>File name of a plate template without its extension.</summary>
        public static string Template(string country, PlateSlot slot) => $"{country}_{slot}";

        /// <summary>Name under which WE finds the template of this mod.</summary>
        public static string FullTemplate(string country, PlateSlot slot) => $"{ModId}:{Template(country, slot)}";

        public static string Atlas(string country) => $"Country_{country}";

        /// <summary>WE has one list of fonts for everything, so the name carries mod and country. At most 27 bytes.</summary>
        public static string Font(string country, string font) => $"RLP_{country}_{font}";

        public static string TextFunction(ShownText shown)
        {
            switch (shown)
            {
                case ShownText.Number: return "Whole";
                case ShownText.Row1: return "Row1";
                case ShownText.Row2: return "Row2";
                default: throw new ArgumentOutOfRangeException(nameof(shown), shown, null);
            }
        }
    }
}
