using System;
using System.Collections.Generic;
using Colossal.Serialization.Entities;
using Game;
using Game.Prefabs;
using Unity.Collections;
using Unity.Entities;

namespace RealisticLicencePlates
{
    /// <summary>
    /// Knows which prefabs the game has and tells the mod when that may have changed: when the game has loaded them, before WE reads the
    /// layouts, and after each city load. The mod Find It makes its props while the first city loads, long after WE has read the layouts.
    /// </summary>
    public sealed partial class GamePrefabSystem : GameSystemBase
    {
        private PrefabSystem m_prefabSystem;
        private EntityQuery m_prefabs;
        private bool m_areLoaded;

        internal Action PrefabsLoaded;
        internal Action CityLoaded;

        protected override void OnCreate()
        {
            base.OnCreate();
            m_prefabSystem = World.GetOrCreateSystemManaged<PrefabSystem>();
            // PrefabData can be switched off; such a prefab is in the game nevertheless, and WE counts it too.
            m_prefabs = GetEntityQuery(new EntityQueryDesc
            {
                All = new[] { ComponentType.ReadOnly<PrefabData>() },
                Options = EntityQueryOptions.IgnoreComponentEnabledState,
            });
            Enabled = false;   // only the events below
        }

        protected override void OnWorldReady()
        {
            base.OnWorldReady();
            m_areLoaded = true;
            PrefabsLoaded?.Invoke();
        }

        protected override void OnGameLoadingComplete(Purpose purpose, GameMode mode)
        {
            base.OnGameLoadingComplete(purpose, mode);
            m_areLoaded = true;
            if (mode.IsGameOrEditor()) CityLoaded?.Invoke();
            else PrefabsLoaded?.Invoke();
        }

        protected override void OnUpdate()
        {
        }

        /// <summary>Name and numbers of each prefab, as WE has them. Null as long as the game is loading them.</summary>
        internal IReadOnlyDictionary<string, List<int>> Prefabs()
        {
            if (!m_areLoaded) return null;
            var found = new Dictionary<string, List<int>>();
            using (var prefabs = m_prefabs.ToComponentDataArray<PrefabData>(Allocator.Temp))
            {
                foreach (var data in prefabs)
                {
                    if (!m_prefabSystem.TryGetPrefab<PrefabBase>(data, out var prefab)) continue;
                    if (found.TryGetValue(prefab.name, out var numbers)) numbers.Add(data.m_Index);
                    else found.Add(prefab.name, new List<int> { data.m_Index });
                }
            }
            return found;
        }
    }
}
