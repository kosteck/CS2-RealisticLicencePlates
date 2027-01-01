using System;
using System.Collections.Generic;
using System.Linq;

namespace RealisticLicencePlates.Core.WriteEverywhereLayouts
{
    /// <summary>
    /// Compares the vehicles that have positions with the prefabs of the running game. WE spends at least one frame on each layout file,
    /// also if the prefab is not there, so only the files of prefabs that exist are kept. Names are compared exactly, as WE does.
    /// </summary>
    public static class VehiclesInGame
    {
        /// <param name="prefabs">Name and numbers of each prefab in the game. Null: not known yet, so every vehicle counts.</param>
        public static IReadOnlyList<VehiclePosition> Of(IReadOnlyList<VehiclePosition> vehicles, IReadOnlyDictionary<string, List<int>> prefabs) =>
            prefabs == null ? vehicles : vehicles.Where(v => prefabs.ContainsKey(v.Prefab)).ToList();

        /// <summary>
        /// The layouts to hand to WE directly, with the numbers of the prefabs that need them. Prefabs that came after WE had read the
        /// files have none, such as the props of Find It. Equal layouts are put together, because reading one takes WE some time.
        /// </summary>
        /// <param name="hasLayout">Whether WE has a layout for the prefab with this number.</param>
        public static IReadOnlyDictionary<string, List<int>> MissingLayouts(
            IEnumerable<VehiclePosition> vehicles, IReadOnlyDictionary<string, List<int>> prefabs, Func<int, bool> hasLayout)
        {
            var missing = new Dictionary<string, List<int>>();
            foreach (var vehicle in vehicles)
            {
                if (!prefabs.TryGetValue(vehicle.Prefab, out var all)) continue;
                var numbers = all.Where(n => !hasLayout(n)).ToList();
                if (numbers.Count == 0) continue;
                var layout = VehicleLayoutWriter.Write(vehicle).ToString();
                if (missing.TryGetValue(layout, out var others)) others.AddRange(numbers);
                else missing.Add(layout, numbers);
            }
            return missing;
        }
    }
}
