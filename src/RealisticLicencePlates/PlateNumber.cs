using System.Collections.Generic;
using System.Linq;
using Game.Common;
using Game.Prefabs;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Unity.Entities;

namespace RealisticLicencePlates
{
    /// <summary>Called by WE on the main thread for every vehicle: the text on its plate. Calculated from the vehicle's seed and prefab, never stored in the city.</summary>
    public static class PlateNumber
    {
        private sealed class VehiclePrefab
        {
            public string Name;
            public VehicleKind Kind;
            public readonly Dictionary<ushort, NumberText> Numbers = new Dictionary<ushort, NumberText>();   // WE asks again and again
        }

        private static Dictionary<string, VehicleKind> s_kinds = new Dictionary<string, VehicleKind>();
        private static readonly Dictionary<Entity, VehiclePrefab> s_prefabs = new Dictionary<Entity, VehiclePrefab>();
        private static NumberMaker s_maker;

        public static string Whole(Entity vehicle) => Number(vehicle).Whole;

        public static string Row1(Entity vehicle) => Number(vehicle).Row1;

        public static string Row2(Entity vehicle) => Number(vehicle).Row2;

        internal static void SetVehicles(IEnumerable<VehiclePosition> vehicles)
        {
            s_kinds = vehicles.ToDictionary(v => v.Prefab, v => v.Kind);
            Forget();
        }

        /// <param name="maker">Null: no numbers.</param>
        internal static void Use(NumberMaker maker)
        {
            s_maker = maker;
            Forget();
        }

        /// <summary>Prefab entities may change with every city load.</summary>
        internal static void Forget() => s_prefabs.Clear();

        private static NumberText Number(Entity vehicle)
        {
            var world = World.DefaultGameObjectInjectionWorld;
            var entities = world.EntityManager;
            if (s_maker == null || !entities.HasComponent<PrefabRef>(vehicle) || !entities.HasComponent<PseudoRandomSeed>(vehicle)) return NumberText.Empty;

            var prefabEntity = entities.GetComponentData<PrefabRef>(vehicle).m_Prefab;
            if (!s_prefabs.TryGetValue(prefabEntity, out var prefab))
            {
                var name = world.GetOrCreateSystemManaged<PrefabSystem>().GetPrefabName(prefabEntity);
                s_kinds.TryGetValue(name, out var kind);   // Standard if a player put our plate on another vehicle
                s_prefabs.Add(prefabEntity, prefab = new VehiclePrefab { Name = name, Kind = kind });
            }
            var seed = entities.GetComponentData<PseudoRandomSeed>(vehicle).m_Seed;
            if (!prefab.Numbers.TryGetValue(seed, out var number))
                prefab.Numbers.Add(seed, number = s_maker.Make(seed, prefab.Name, prefab.Kind));
            return number;
        }
    }
}
