using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Colossal.Serialization.Entities;
using Game;
using Game.SceneFlow;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Unity.Entities;

namespace RealisticLicencePlates
{
    /// <summary>
    /// After each city load, makes the font settings a player would otherwise make by hand in WE, which forgets them at every load.
    /// Touches only the fonts of this mod. WE writes the setting, a short text, into the save (constitution II, specification 001).
    /// </summary>
    public sealed partial class PlateFontSystem : GameSystemBase
    {
        private const int MaxTries = 600;   // frames; WE may still be reading the templates

        private static WriteEverywhereMembers s_members;
        private static Dictionary<string, byte[]> s_fonts = new Dictionary<string, byte[]>();   // stays empty if they cannot be read

        private readonly List<string> m_open = new List<string>();
        private int m_tries;

        internal static void Prepare(WriteEverywhereMembers members, IEnumerable<Country> countries)
        {
            s_members = members;
            s_fonts = FontsOf(countries);
        }

        private static Dictionary<string, byte[]> FontsOf(IEnumerable<Country> countries) =>
            countries.SelectMany(c => c.Designs.Values.SelectMany(d => d.Texts).Select(t => t.Font).Distinct()
                .Select(id => (name: WriteEverywhereNames.Font(c.Code, id), path: Path.Combine(c.Folder, c.Fonts[id].File))))
                .ToDictionary(f => f.name, f => File.ReadAllBytes(f.path));

        /// <summary>Takes changed fonts into the running city. Unchanged ones are left alone.</summary>
        internal static void Reload(IEnumerable<Country> countries)
        {
            var before = s_fonts;
            s_fonts = FontsOf(countries);
            if (GameManager.instance.gameMode != GameMode.Game) return;   // the next city load does the rest
            foreach (var old in before)
            {
                var stays = s_fonts.TryGetValue(old.Key, out var data);
                if (stays && data.SequenceEqual(old.Value)) continue;
                s_members.DropFont(old.Key);
                if (stays) s_members.EnsureFont(old.Key, data);   // at once, or the texts would take WE's default font
            }
            World.DefaultGameObjectInjectionWorld.GetExistingSystemManaged<PlateFontSystem>()?.SetFonts();
        }

        protected override void OnCreate()
        {
            base.OnCreate();
            Enabled = false;
        }

        protected override void OnGamePreload(Purpose purpose, GameMode mode)
        {
            base.OnGamePreload(purpose, mode);
            PlateNumber.Forget();
        }

        protected override void OnGameLoadingComplete(Purpose purpose, GameMode mode)
        {
            base.OnGameLoadingComplete(purpose, mode);
            Enabled = false;
            if (mode != GameMode.Game) return;
            if (Mod.HasConnectionFailed) Mod.Log.Error("The connection to Write Everywhere failed when the game started, so plates may be missing or incomplete. The reason is further up in this log");
            if (s_members == null)
            {
                if (!Mod.HasConnectionFailed) Mod.Log.Error("Write Everywhere is not there, so there are no plates. Add it to the playset (Paradox Mods 92908)");
                return;
            }
            if (!s_members.CanSetFonts)
            {
                Mod.Log.Warn("This version of Write Everywhere lacks what the plate fonts need, so the plates show its default font");
                return;
            }
            if (s_fonts.Count > 0) SetFonts();
        }

        private void SetFonts()
        {
            m_open.Clear();
            m_open.AddRange(s_fonts.Keys);
            m_tries = 0;
            Enabled = true;
        }

        protected override void OnUpdate()
        {
            try
            {
                m_open.RemoveAll(font => s_members.EnsureFont(font, s_fonts[font]) && s_members.SetFontReplacement(WriteEverywhereNames.ModId, font));
            }
            catch (Exception e)
            {
                Mod.Log.Error(e, "The plate fonts could not be set in Write Everywhere");
                Enabled = false;
                return;
            }
            if (m_open.Count == 0)
            {
                Mod.Log.Info($"Plate fonts set in Write Everywhere: {string.Join(", ", s_fonts.Keys)}");
                Enabled = false;
            }
            else if (++m_tries >= MaxTries)
            {
                Mod.Log.Warn($"Write Everywhere did not take these plate fonts: {string.Join(", ", m_open)}");
                Enabled = false;
            }
        }
    }
}
