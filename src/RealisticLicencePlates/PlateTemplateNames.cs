using System;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Unity.Entities;

namespace RealisticLicencePlates
{
    /// <summary>
    /// Called by WE for every vehicle: which template goes to this place? One method per <see cref="PlateSlot"/>, with the same name.
    /// An empty name means no plate.
    /// </summary>
    public static class PlateTemplateNames
    {
        private static string[] s_names = NamesOf(null);

        internal static void Use(Country country) => s_names = NamesOf(country);

        private static string[] NamesOf(Country country)
        {
            var slots = (PlateSlot[])Enum.GetValues(typeof(PlateSlot));
            var names = new string[slots.Length];
            foreach (var slot in slots)
                names[(int)slot] = country != null && country.Slots.ContainsKey(slot) ? WriteEverywhereNames.FullTemplate(country.Code, slot) : "";
            return names;
        }

        public static string Front(Entity vehicle) => s_names[(int)PlateSlot.Front];

        public static string Rear(Entity vehicle) => s_names[(int)PlateSlot.Rear];

        public static string NarrowFront(Entity vehicle) => s_names[(int)PlateSlot.NarrowFront];

        public static string NarrowRear(Entity vehicle) => s_names[(int)PlateSlot.NarrowRear];

        public static string Motorcycle(Entity vehicle) => s_names[(int)PlateSlot.Motorcycle];
    }
}
