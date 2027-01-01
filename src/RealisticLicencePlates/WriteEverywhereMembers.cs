using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Colossal.IO.AssetDatabase;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;

namespace RealisticLicencePlates
{
    /// <summary>
    /// The members of WE this mod uses, found by name. WE offers its "Bridge" classes to other mods but asks not to reference its
    /// file. FontServer and WETemplateManager are not part of the bridge (specification 001, research R3).
    /// Checked in WE 2.2.1.1225, 2.2.2.1225 and 2.2.1227.0. A missing member is null and switches off only what needs it.
    /// </summary>
    internal sealed class WriteEverywhereMembers
    {
        private const string AssemblyName = "BelzontWE";
        private const BindingFlags Any = BindingFlags.Static | BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;

        private readonly Assembly m_assembly;
        private readonly List<string> m_missing = new List<string>();

        public readonly MethodInfo RegisterCustomTemplates;
        public readonly MethodInfo RegisterImageAtlas;
        private readonly MethodInfo m_ensureAtlasDeleted;
        private readonly MethodInfo m_forceReloadLayouts;
        private readonly PropertyInfo m_fontServer;
        private readonly MethodInfo m_fontExists;
        private readonly MethodInfo m_registerFont;
        private readonly MethodInfo m_cleanTextCache;
        private readonly MethodInfo m_destroyFont;
        private readonly PropertyInfo m_templateManager;
        private readonly MethodInfo m_setModFontReplacement;
        private readonly MethodInfo m_reloadSubtemplates;
        private readonly PropertyInfo m_isLoadingLayouts;
        private readonly PropertyInfo m_templatesDirty;
        private readonly MethodInfo m_prefabTemplates;
        private readonly MethodInfo m_mapContent;
        private readonly MethodInfo m_layoutFromXml;
        private readonly MethodInfo m_preCompileFormulas;
        private readonly FieldInfo m_layoutSelf;

        private WriteEverywhereMembers(Assembly assembly)
        {
            m_assembly = assembly;
            RegisterCustomTemplates = Method("BelzontWE.Bridge.TemplatesManagementBridge", "RegisterCustomTemplates", typeof(bool), typeof(Assembly), typeof(string));
            RegisterImageAtlas = Method("BelzontWE.Bridge.ImageManagementBridge", "RegisterImageAtlas", typeof(void), typeof(Assembly), typeof(string), typeof(string[]), typeof(Action<string>));
            m_ensureAtlasDeleted = Method("BelzontWE.Bridge.ImageManagementBridge", "EnsureAtlasDeleted", typeof(void), typeof(Assembly), typeof(string));

            m_forceReloadLayouts = Method("BelzontWE.Bridge.TemplatesManagementBridge", "ForceReloadLayouts", typeof(void));

            var fontServer = TypeByName("FontServer");
            m_fontServer = Instance(fontServer);
            m_fontExists = Method(fontServer, "FontExists", typeof(bool), typeof(string));
            m_registerFont = Method(fontServer, "RegisterFont", typeof(bool), typeof(string), typeof(byte[]), typeof(bool), typeof(bool));
            m_cleanTextCache = Method(fontServer, "CleanTextCache", typeof(void), typeof(string));
            m_destroyFont = Method(fontServer, "DestroyFont", typeof(void), typeof(string));
            var templateManager = TypeByName("WETemplateManager");
            m_templateManager = Instance(templateManager);
            m_setModFontReplacement = Method(templateManager, "SetModFontReplacement", typeof(string), typeof(string), typeof(string), typeof(string));
            m_reloadSubtemplates = Method(templateManager, "ReloadSubtemplates", typeof(void));

            m_isLoadingLayouts = Flag(templateManager, "IsLoadingLayouts");
            m_templatesDirty = Flag(templateManager, "TemplatesDirty");
            var layout = TypeByName("WETextDataXmlTree");
            if (layout == null) return;
            m_prefabTemplates = Method(templateManager, "GetPrefabTemplatesReadOnly", typeof(IReadOnlyDictionary<,>).MakeGenericType(typeof(long), layout));
            m_mapContent = Method(templateManager, "ExtractReplaceableContent", typeof(void), layout, typeof(string), typeof(string));
            m_layoutFromXml = Method(layout, "FromXML", layout, typeof(string));
            m_preCompileFormulas = Method(layout, "PreCompileFormulas", typeof(void));
            m_layoutSelf = layout.GetField("self", Any);
            if (m_layoutSelf == null) m_missing.Add("WETextDataXmlTree.self");
        }

        public bool CanSetFonts => m_fontServer != null && m_fontExists != null && m_registerFont != null && m_templateManager != null && m_setModFontReplacement != null;

        public bool CanReloadLayouts => m_forceReloadLayouts != null;

        public bool CanReloadCountries => CanReloadLayouts && CanSetFonts && RegisterImageAtlas != null && m_ensureAtlasDeleted != null
            && m_cleanTextCache != null && m_destroyFont != null && m_reloadSubtemplates != null;

        public bool CanSeeLayoutLoading => m_templateManager != null && m_isLoadingLayouts != null;

        public bool CanSeeTemplateRenewal => CanSeeLayoutLoading && m_templatesDirty != null;

        public bool CanAddLayouts => CanSeeLayoutLoading && m_prefabTemplates != null && m_mapContent != null
            && m_layoutFromXml != null && m_preCompileFormulas != null && m_layoutSelf != null;

        /// <summary>WE is reading the layout files of all mods. Only with <see cref="CanSeeLayoutLoading"/>.</summary>
        public bool IsLoadingLayouts => (bool)m_isLoadingLayouts.GetValue(m_templateManager.GetValue(null));

        /// <summary>
        /// Templates were read, but the things in the city still show the old ones. WE renews them all in the first frame in which no text waits
        /// to be drawn, but not while it reads layouts. Only with <see cref="CanSeeTemplateRenewal"/>.
        /// </summary>
        public bool AreTemplatesDirty => (bool)m_templatesDirty.GetValue(m_templateManager.GetValue(null));

        /// <summary>WE's own list of layouts by number of the prefab. Empty until WE has read the files for the first time. Only with <see cref="CanAddLayouts"/>.</summary>
        public IDictionary Layouts() => (IDictionary)m_prefabTemplates.Invoke(m_templateManager.GetValue(null), null);

        /// <summary>
        /// Gives prefabs a layout without a new reading of all files, with the steps WE takes for a file. Things WE has already looked at stay as
        /// they are, so this belongs before the first frame of a city.
        /// </summary>
        public void AddLayout(string xml, IEnumerable<int> prefabs)
        {
            var layout = m_layoutFromXml.Invoke(null, new object[] { xml });
            if (layout == null) throw new InvalidOperationException("Write Everywhere cannot read a layout of this mod");
            m_layoutSelf.SetValue(layout, Activator.CreateInstance(m_layoutSelf.FieldType));
            m_mapContent.Invoke(m_templateManager.GetValue(null), new[] { layout, WriteEverywhereNames.ModId, WriteEverywhereNames.ModId });
            m_preCompileFormulas.Invoke(layout, null);
            var layouts = Layouts();
            foreach (var prefab in prefabs) layouts[(long)prefab] = layout;
        }

        public void DeleteImageAtlas(Assembly mod, string atlas) => m_ensureAtlasDeleted.Invoke(null, new object[] { mod, atlas });

        /// <summary>WE reads the plate templates of all mods again, one file per mod and frame. <see cref="ReloadLayouts"/> leaves them out.</summary>
        public void ReloadTemplates() => m_reloadSubtemplates.Invoke(m_templateManager.GetValue(null), null);

        /// <summary>WE reads the layouts of all mods again, spread over many frames, and gives them to everything in the city.</summary>
        public void ReloadLayouts() => m_forceReloadLayouts.Invoke(null, null);

        /// <summary>Null until WE is loaded and has started.</summary>
        public static WriteEverywhereMembers Find()
        {
            var asset = AssetDatabase.global.GetAsset(SearchFilter<ExecutableAsset>.ByCondition(a => a.isLoaded && a.name == AssemblyName));
            if (asset?.assembly == null) return null;
            var members = new WriteEverywhereMembers(asset.assembly);
            // Loaded but not started yet: its functions would fail.
            if (members.m_templateManager != null && members.m_templateManager.GetValue(null) == null) return null;
            Mod.Log.Info($"Write Everywhere {asset.assembly.GetName().Version}, "
                + (members.m_missing.Count == 0 ? "all needed members found" : "missing: " + string.Join(", ", members.m_missing)));
            return members;
        }

        /// <summary>True as soon as the font is loaded in WE. It is weak: WE does not write it into the save.</summary>
        public bool EnsureFont(string name, byte[] data)
        {
            var server = m_fontServer.GetValue(null);
            if (server == null) return false;
            // Register a name only once; to replace a font, the old one is removed first.
            if ((bool)m_fontExists.Invoke(server, new object[] { name })) return true;
            return (bool)m_registerFont.Invoke(server, new object[] { name, data, true, true });
        }

        /// <summary>Takes the font out of WE, if it is there. The texts made with it are dropped first, otherwise WE would go on drawing them.</summary>
        public void DropFont(string name)
        {
            var server = m_fontServer.GetValue(null);
            if (server == null) return;
            m_cleanTextCache.Invoke(server, new object[] { name });
            m_destroyFont.Invoke(server, new object[] { name });
        }

        /// <summary>False until WE has read the templates that use the font.</summary>
        public bool SetFontReplacement(string modId, string font)
        {
            var manager = m_templateManager.GetValue(null);
            return manager != null && (string)m_setModFontReplacement.Invoke(manager, new object[] { modId, font, font }) == font;
        }

        private Type TypeByName(string name)
        {
            Type[] types;
            try
            {
                types = m_assembly.GetTypes();
            }
            catch (ReflectionTypeLoadException e)
            {
                types = e.Types;
            }
            var type = types.FirstOrDefault(t => t != null && t.Name == name && !t.IsNested);
            if (type == null) m_missing.Add(name);
            return type;
        }

        private PropertyInfo Instance(Type type)
        {
            var property = type?.GetProperty("Instance", Any);
            if (type != null && property == null) m_missing.Add(type.Name + ".Instance");
            return property;
        }

        private PropertyInfo Flag(Type type, string name)
        {
            var property = type?.GetProperty(name, Any);
            if (property != null && property.PropertyType == typeof(bool)) return property;
            if (type != null) m_missing.Add($"{type.Name}.{name}");
            return null;
        }

        private MethodInfo Method(string type, string name, Type result, params Type[] parameters)
        {
            var found = m_assembly.GetType(type);
            if (found == null) m_missing.Add(type);
            return Method(found, name, result, parameters);
        }

        private MethodInfo Method(Type type, string name, Type result, params Type[] parameters)
        {
            var method = type?.GetMethod(name, Any, null, parameters, null);
            if (method != null && method.ReturnType != result) method = null;
            if (type != null && method == null) m_missing.Add($"{type.Name}.{name}");
            return method;
        }
    }
}
