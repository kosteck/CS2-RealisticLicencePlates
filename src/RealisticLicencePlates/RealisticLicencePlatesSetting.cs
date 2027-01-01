using System.Collections.Generic;
using System.Linq;
using Colossal.Json;
using Colossal.IO.AssetDatabase;
using Colossal.Localization;
using Game.Modding;
using Game.SceneFlow;
using Game.Settings;
using Game.UI.Localization;
using Game.UI.Widgets;
using CountryData = RealisticLicencePlates.Core.Countries.Country;

namespace RealisticLicencePlates
{
    // The game finds stored settings by the name of the class, so it must be unique among all mods.
    [FileLocation("ModsSettings/RealisticLicencePlates/RealisticLicencePlates")]
    public sealed class RealisticLicencePlatesSetting : ModSetting
    {
        private const string Tab = "Main";
        private const string Group = "Plates";

        private readonly Mod m_mod;
        private string m_country;
        private int m_itemsVersion;

        public RealisticLicencePlatesSetting(IMod mod) : base(mod)
        {
            m_mod = (Mod)mod;
            SetDefaults();
        }

        [SettingsUISection(Tab, Group)]
        [SettingsUIDropdown(typeof(RealisticLicencePlatesSetting), nameof(CountryItems))]
        [SettingsUIValueVersion(typeof(RealisticLicencePlatesSetting), nameof(ItemsVersion))]
        public string Country
        {
            get => m_country;
            set
            {
                m_country = value;
                m_itemsVersion++;
            }
        }

        /// <summary>The home region of the chosen country. Not saved itself, see <see cref="HomeRegions"/>.</summary>
        [Exclude]
        [SettingsUISection(Tab, Group)]
        [SettingsUIDropdown(typeof(RealisticLicencePlatesSetting), nameof(HomeRegionItems))]
        [SettingsUIValueVersion(typeof(RealisticLicencePlatesSetting), nameof(ItemsVersion))]
        [SettingsUIHideByCondition(typeof(RealisticLicencePlatesSetting), nameof(HasNoHomeRegion))]
        [SettingsUIDisplayName(typeof(RealisticLicencePlatesSetting), nameof(HomeRegionLabel))]
        public string HomeRegion
        {
            get => Mod.HomeRegionOf(ChosenCountry, StoredHomeRegion(ChosenCountry));
            set
            {
                if (value == null || HasNoHomeRegion()) return;
                var regions = ReadHomeRegions();
                regions[ChosenCountry.Code] = value;
                HomeRegions = string.Join("\n", regions.Select(r => r.Key + "=" + r.Value));
            }
        }

        /// <summary>Shown only if a country folder was left out.</summary>
        [Exclude]
        [SettingsUISection(Tab, Group)]
        [SettingsUIMultilineText]
        [SettingsUIHideByCondition(typeof(RealisticLicencePlatesSetting), nameof(HasNoFaultyFolder))]
        [SettingsUIDisplayName(typeof(RealisticLicencePlatesSetting), nameof(FaultyFoldersText))]
        public string FaultyFolders => "";

        public bool HasNoFaultyFolder() => m_mod.FaultyFolders.Count == 0;

        public LocalizedString FaultyFoldersText() => LocalizedString.Value(
            $"Country folders left out because of mistakes: {string.Join(", ", m_mod.FaultyFolders)}. The reasons are in the file Logs/RealisticLicencePlates.log.");

        /// <summary>Shown only if a file with vehicles has mistakes.</summary>
        [Exclude]
        [SettingsUISection(Tab, Group)]
        [SettingsUIMultilineText]
        [SettingsUIHideByCondition(typeof(RealisticLicencePlatesSetting), nameof(HasNoFaultyVehicleFile))]
        [SettingsUIDisplayName(typeof(RealisticLicencePlatesSetting), nameof(FaultyVehicleFilesText))]
        public string FaultyVehicleFiles => "";

        public bool HasNoFaultyVehicleFile() => m_mod.FaultyVehicleFiles.Count == 0;

        public LocalizedString FaultyVehicleFilesText() => LocalizedString.Value(
            $"Vehicle files with mistakes: {string.Join(", ", m_mod.FaultyVehicleFiles)}. The faulty entries were left out; the reasons are in the file Logs/RealisticLicencePlates.log.");

        /// <summary>Shown only if WE is there but did not get everything from this mod.</summary>
        [Exclude]
        [SettingsUISection(Tab, Group)]
        [SettingsUIMultilineText]
        [SettingsUIHideByCondition(typeof(RealisticLicencePlatesSetting), nameof(HasNoConnectionFailure))]
        public string ConnectionFailure => "";

        public bool HasNoConnectionFailure() => !Mod.HasConnectionFailed;

        /// <summary>Shown together with the notes above, which send the player to the log.</summary>
        [Exclude]
        [SettingsUISection(Tab, Group)]
        [SettingsUIButton]
        [SettingsUIHideByCondition(typeof(RealisticLicencePlatesSetting), nameof(HasNoMistakes))]
        public bool OpenLogFolder
        {
            set => Mod.OpenLogFolder();
        }

        public bool HasNoMistakes() => HasNoFaultyFolder() && HasNoFaultyVehicleFile() && HasNoConnectionFailure();

        [Exclude]
        [SettingsUISection(Tab, Group)]
        [SettingsUIButton]
        [SettingsUIHideByCondition(typeof(RealisticLicencePlatesSetting), nameof(HasNoEditor))]
        public bool OpenEditor
        {
            set => m_mod.OpenEditor();
        }

        public bool HasNoEditor() => !m_mod.HasEditor;

        [Exclude]
        [SettingsUISection(Tab, Group)]
        [SettingsUIButton]
        [SettingsUIHideByCondition(typeof(RealisticLicencePlatesSetting), nameof(CannotReloadVehicles))]
        public bool ReloadVehicleFiles
        {
            set => m_mod.ReloadVehicles();
        }

        [Exclude]
        [SettingsUISection(Tab, Group)]
        [SettingsUIButton]
        [SettingsUIHideByCondition(typeof(RealisticLicencePlatesSetting), nameof(CannotReloadCountries))]
        public bool ReloadCountryFiles
        {
            set
            {
                m_mod.ReloadCountries();
                m_itemsVersion++;   // the lists of countries and home regions
            }
        }

        public bool CannotReloadCountries() => !m_mod.CanReloadCountries;

        public bool CannotReloadVehicles() => !m_mod.CanReloadVehicles;

        /// <summary>Shown only while WE reads the layouts of all mods.</summary>
        [Exclude]
        [SettingsUISection(Tab, Group)]
        [SettingsUIMultilineText]
        [SettingsUIHideByCondition(typeof(RealisticLicencePlatesSetting), nameof(IsNotReadingLayouts))]
        public string LayoutReading => "";

        public bool IsNotReadingLayouts() => !m_mod.IsReadingLayouts;

        /// <summary>Shown only while the other plate mod is on.</summary>
        [Exclude]
        [SettingsUISection(Tab, Group)]
        [SettingsUIMultilineText]
        [SettingsUIHideByCondition(typeof(RealisticLicencePlatesSetting), nameof(HasNoSecondPlateMod))]
        public string SecondPlateMod => "";

        public bool HasNoSecondPlateMod() => !m_mod.HasSecondPlateMod;

        /// <summary>The chosen home region of each country, one line each: code=name.</summary>
        [SettingsUIHidden]
        public string HomeRegions { get; set; }

        private CountryData ChosenCountry => m_mod.FindOrDefault(Country);

        public int ItemsVersion() => m_itemsVersion;

        public bool HasNoHomeRegion() => ChosenCountry?.HomeRegion == null;

        public LocalizedString HomeRegionLabel() => LocalizedString.Value(ChosenCountry?.HomeRegion?.Label.For(Locale) ?? "");

        public DropdownItem<string>[] HomeRegionItems()
        {
            var country = ChosenCountry;
            if (country?.HomeRegion == null) return new DropdownItem<string>[0];
            return country.CodeLists[country.HomeRegion.List].Entries
                .Select(e => new DropdownItem<string> { value = e.Name, displayName = LocalizedString.Value($"{e.Name} ({ShownCodes(e.Codes)})") }).ToArray();
        }

        private static string ShownCodes(IReadOnlyList<string> codes) => codes.Count <= 3 ? string.Join(", ", codes) : string.Join(", ", codes.Take(3)) + "…";

        public string StoredHomeRegion(CountryData country) =>
            country != null && ReadHomeRegions().TryGetValue(country.Code, out var region) ? region : null;

        private Dictionary<string, string> ReadHomeRegions()
        {
            var regions = new Dictionary<string, string>();
            foreach (var line in (HomeRegions ?? "").Split('\n'))
            {
                var at = line.IndexOf('=');
                if (at > 0) regions[line.Substring(0, at)] = line.Substring(at + 1);
            }
            return regions;
        }

        private static string Locale => GameManager.instance.localizationManager.activeLocaleId;

        public DropdownItem<string>[] CountryItems()
        {
            return m_mod.Countries.Select(c => new DropdownItem<string> { value = c.Code, displayName = LocalizedString.Value(c.Name.For(Locale)) }).ToArray();
        }

        public override void SetDefaults()
        {
            Country = m_mod.DefaultCountry;
            HomeRegions = "";
        }

        // Not in the setter: the game also sets values while it loads the file and compares it with the defaults.
        public override void Apply()
        {
            base.Apply();
            m_mod.Select(Country, StoredHomeRegion);
        }

        public void AddTexts(LocalizationManager localization)
        {
            localization.AddSource("en-US", new MemorySource(new Dictionary<string, string>
            {
                [GetSettingsLocaleID()] = "Realistic Licence Plates",
                [GetOptionTabLocaleID(Tab)] = "Main",
                [GetOptionGroupLocaleID(Group)] = "Plates",
                [GetOptionLabelLocaleID(nameof(Country))] = "Country",
                [GetOptionDescLocaleID(nameof(Country))] = "The country whose plates all vehicles carry. Takes effect in the running city.",
                [GetOptionLabelLocaleID(nameof(ConnectionFailure))] = "The connection to Write Everywhere failed when the game started, so plates may be missing or incomplete. Restart the game. If this note comes back, the reason is in the file Logs/RealisticLicencePlates.log.",
                [GetOptionLabelLocaleID(nameof(OpenLogFolder))] = "Open the log folder",
                [GetOptionDescLocaleID(nameof(OpenLogFolder))] = "Opens the folder with RealisticLicencePlates.log.",
                [GetOptionLabelLocaleID(nameof(OpenEditor))] = "Open the editor for vehicles and countries",
                [GetOptionDescLocaleID(nameof(OpenEditor))] = "Opens a page in your browser on which you place plates on vehicles of mods and make plates for a country. It comes with the mod and sends nothing anywhere. Edge or Chrome is best.",
                [GetOptionLabelLocaleID(nameof(ReloadVehicleFiles))] = "Reload vehicle files",
                [GetOptionDescLocaleID(nameof(ReloadVehicleFiles))] = "Reads your files in ModsData/RealisticLicencePlates/vehicles again, without a restart. Write Everywhere then reads the texts and pictures of all mods again. This can take a minute or more, and they may disappear for that time.",
                [GetOptionLabelLocaleID(nameof(ReloadCountryFiles))] = "Reload country files",
                [GetOptionDescLocaleID(nameof(ReloadCountryFiles))] = "Reads your folders in ModsData/RealisticLicencePlates/countries again, with images and fonts, and your vehicle files, without a restart. Vehicles get other numbers if codes or patterns changed. If your vehicle files changed too, Write Everywhere reads the texts and pictures of all mods again. This can take a minute or more, and they may disappear for that time.",
                [GetOptionLabelLocaleID(nameof(LayoutReading))] = "Write Everywhere is reading the layouts of all mods. Plates will appear in a moment.",
                [GetOptionLabelLocaleID(nameof(SecondPlateMod))] = $"The mod {Mod.SecondPlateModTitle} is on too, so many vehicles show two plates. Turn one of the two mods off.",
                [GetOptionDescLocaleID(nameof(HomeRegion))] = "Most vehicles come from here, the others from the whole country. Takes effect in the running city.",
            }));
        }
    }
}
