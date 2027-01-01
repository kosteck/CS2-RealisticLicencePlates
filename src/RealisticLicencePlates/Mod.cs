using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using Colossal.Core;
using Colossal.IO.AssetDatabase;
using Colossal.Logging;
using Colossal.PSI.Environment;
using Game;
using Game.Modding;
using Game.SceneFlow;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;

namespace RealisticLicencePlates
{
    // The game creates this class without running its constructor or field initialisers: set everything in OnLoad.
    public sealed class Mod : IMod
    {
        private const string CountriesFolder = "countries";
        private const string SchemaFile = "country-format-v1.schema.json";
        private const string DefaultCountryFile = "default-country.txt";
        private const string PositionsFile = "vehicle-plate-positions.json";
        private const string EditorFile = "cs2-realistic-licence-plates-editor.html";
        private const string VehiclesFolder = "vehicles";
        private const string SecondPlateMod = "K45WE_VehiclePlates";   // name of its program file
        public const string SecondPlateModTitle = "\"Road vehicle plate positions [WE Module]\" (95683)";   // as players find it on Paradox Mods
        private const string GeneratedLayoutsFolder = "generated-we-layouts";
        private const string GeneratedImagesFolder = "generated-we-images";
        private const int FramesBetweenTries = 30;
        private const int FramesBetweenLooks = 10;
        private const int MaxFramesForRenewal = 600;

        public static ILog Log { get; private set; }

        /// <summary>WE is there, but did not get everything from this mod. Not the same as WE missing.</summary>
        public static bool HasConnectionFailed { get; private set; }

        private RealisticLicencePlatesSetting m_setting;
        private List<Country> m_countries;
        private List<string> m_faultyFolders;
        private List<string> m_faultyVehicleFiles;
        private string m_countriesFolder;
        private string m_ownCountries;
        private string m_positionsFile;
        private string m_editorFile;
        private string m_ownVehicles;
        private string m_layouts;
        private string m_images;
        private WriteEverywhereMembers m_members;
        private bool m_hasSecondPlateMod;
        private DateTime m_nextLookForSecondPlateMod;
        private string m_defaultCountry;
        private Guid m_connector;
        private int m_framesToNextTry;
        private Guid m_countryReload;
        private Guid m_layoutReadingUpdater;
        private LayoutReadingWatch m_layoutReading;
        private bool m_hasUnreadLayouts;
        private bool m_areLayoutsRegistered;
        private bool m_isReloadingCountries;
        private Country m_selected;
        private string m_selectedHome;
        private GamePrefabSystem m_gamePrefabs;
        private VehicleCatalogue m_vehicles;
        private HashSet<string> m_written;

        public IReadOnlyList<Country> Countries => m_countries;

        /// <summary>Names of the country folders left out because of mistakes.</summary>
        public IReadOnlyList<string> FaultyFolders => m_faultyFolders;

        /// <summary>Names of the files with vehicles that have mistakes.</summary>
        public IReadOnlyList<string> FaultyVehicleFiles => m_faultyVehicleFiles;

        /// <summary>Also true as long as WE is not there: it reads the layouts then anyway.</summary>
        public bool CanReloadVehicles => m_layouts != null && (m_members == null || m_members.CanReloadLayouts);

        public bool CanReloadCountries => m_layouts != null && (m_members == null || m_members.CanReloadCountries);

        /// <summary>The other mod draws plates on nearly the same vehicles. The options ask often and the game may load it late, so this looks every two seconds.</summary>
        public bool HasSecondPlateMod
        {
            get
            {
                if (m_hasSecondPlateMod || DateTime.UtcNow < m_nextLookForSecondPlateMod) return m_hasSecondPlateMod;
                m_nextLookForSecondPlateMod = DateTime.UtcNow.AddSeconds(2);
                m_hasSecondPlateMod = AssetDatabase.global.GetAsset(SearchFilter<ExecutableAsset>.ByCondition(a => a.isLoaded && a.name == SecondPlateMod)) != null;
                if (m_hasSecondPlateMod) Log.Warn($"{SecondPlateModTitle} is on: many vehicles show two plates");
                return m_hasSecondPlateMod;
            }
        }

        /// <summary>WE is reading the layouts of all mods and shows no new plates meanwhile. False if this version of WE does not tell.</summary>
        public bool IsReadingLayouts => m_layoutReading != null && m_layoutReading.IsReading;

        public string DefaultCountry => m_defaultCountry;

        public void OnLoad(UpdateSystem updateSystem)
        {
            Log = LogManager.GetLogger(nameof(RealisticLicencePlates)).SetShowsErrorsInUI(false);
            HasConnectionFailed = false;
            m_countries = new List<Country>();
            m_faultyFolders = new List<string>();
            m_faultyVehicleFiles = new List<string>();
            try
            {
                Start(updateSystem);
            }
            catch (Exception e)
            {
                // Without plates the city still runs.
                Log.Error(e, "The mod could not start, there will be no plates");
            }
        }

        private void Start(UpdateSystem updateSystem)
        {
            if (!GameManager.instance.modManager.TryGetExecutableAsset(this, out var asset)) throw new InvalidOperationException("The game does not know this mod's file");
            var folder = Path.GetDirectoryName(asset.path);
            Log.Info($"Version {typeof(Mod).Assembly.GetName().Version}, folder {folder}");

            var countries = Path.Combine(folder, CountriesFolder);
            var data = Path.Combine(EnvPath.kUserDataPath, "ModsData", nameof(RealisticLicencePlates));
            var ownCountries = Path.Combine(data, CountriesFolder);
            PrepareOwnFolder(ownCountries, Path.Combine(countries, SchemaFile));
            m_countriesFolder = countries;
            m_ownCountries = ownCountries;
            ReadCountries();

            m_positionsFile = Path.Combine(folder, PositionsFile);
            m_editorFile = Path.Combine(folder, EditorFile);
            m_ownVehicles = Path.Combine(data, VehiclesFolder);
            PrepareOwnFolder(m_ownVehicles, Path.Combine(folder, VehiclePositionReader.SchemaFile));
            m_images = Path.Combine(data, GeneratedImagesFolder);
            m_gamePrefabs = updateSystem.World.GetOrCreateSystemManaged<GamePrefabSystem>();
            var layouts = Path.Combine(data, GeneratedLayoutsFolder);
            ReadVehicles(layouts);
            m_layouts = layouts;
            m_gamePrefabs.PrefabsLoaded = LeaveOutMissingVehicles;
            m_gamePrefabs.CityLoaded = AddLayoutsOfNewPrefabs;

            m_setting = new RealisticLicencePlatesSetting(this);
            m_setting.RegisterInOptionsUI();
            m_setting.AddTexts(GameManager.instance.localizationManager);
            AssetDatabase.global.LoadSettings(nameof(RealisticLicencePlates), m_setting, new RealisticLicencePlatesSetting(this));
            Select(m_setting.Country, m_setting.StoredHomeRegion);

            // UIUpdate also runs while the game is paused. The system stays off until a city is loaded.
            updateSystem.UpdateAt<PlateFontSystem>(SystemUpdatePhase.UIUpdate);

            // The game loads local mods first and those of the playset later, by more than a minute on 2026-12-28. So this asks until WE is there.
            m_connector = MainThreadDispatcher.RegisterUpdater(() => m_framesToNextTry-- <= 0 && Connect());
        }

        /// <summary>Reads the countries of the mod and of the player. If none is usable, everything stays as it was.</summary>
        private void ReadCountries()
        {
            var countries = new List<Country>();
            var faultyFolders = new List<string>();
            foreach (var result in CountryReader.ReadAll(new[] { m_countriesFolder, m_ownCountries }))
            {
                if (result.IsUsable)
                {
                    countries.Add(result.Country);
                    continue;
                }
                faultyFolders.Add(Path.GetFileName(result.Folder));
                foreach (var error in result.Errors) Log.Warn($"Country folder {result.Folder} left out: {error}");
            }
            if (countries.Count == 0) throw new InvalidDataException($"No usable country in {m_countriesFolder}");
            m_countries = countries;
            m_faultyFolders = faultyFolders;
            Log.Info($"Countries: {string.Join(", ", m_countries.Select(c => c.Code))}");
            m_defaultCountry = File.ReadAllText(Path.Combine(m_countriesFolder, DefaultCountryFile)).Trim();
            if (Find(m_defaultCountry) == null)
            {
                Log.Warn($"Default country {m_defaultCountry} is not usable, {m_countries[0].Code} takes its place");
                m_defaultCountry = m_countries[0].Code;
            }
        }

        /// <summary>Makes a folder of the player and puts the current JSON Schema there, so that editors can help.</summary>
        private static void PrepareOwnFolder(string own, string schema)
        {
            try
            {
                Directory.CreateDirectory(own);
                File.Copy(schema, Path.Combine(own, Path.GetFileName(schema)), true);
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
                Log.Warn($"The folder {own} could not be prepared: {e.Message}");
            }
        }

        /// <summary>Reads the vehicles of the mod and of the player and writes the layouts for WE. If it fails, the numbers stay as they were.</summary>
        private void ReadVehicles(string layouts)
        {
            var catalogue = VehiclePositionReader.Read(m_positionsFile, m_ownVehicles);
            foreach (var mistake in catalogue.Mistakes) Log.Warn($"Vehicle left out: {mistake}");
            foreach (var notice in catalogue.Notices) Log.Info(notice);
            m_faultyVehicleFiles = catalogue.Mistakes.Select(m => m.File).Distinct().ToList();
            // While the game starts its prefabs are not known yet, so all layouts are written and the superfluous ones taken away later.
            var vehicles = VehiclesInGame.Of(catalogue.Vehicles, m_gamePrefabs.Prefabs());
            var hadUnread = m_hasUnreadLayouts;
            m_hasUnreadLayouts = true;   // stays if writing stops half way
            m_hasUnreadLayouts = GeneratedLayoutFolder.Write(layouts, vehicles, m_countries) || hadUnread;
            m_written = NamesOf(vehicles);
            m_vehicles = catalogue;
            PlateNumber.SetVehicles(catalogue.Vehicles);
            Log.Info($"Vehicles and props with plates: {catalogue.Vehicles.Count}, layouts written: {vehicles.Count}, entries or files with mistakes: {catalogue.Mistakes.Count}");
        }

        private static HashSet<string> NamesOf(IEnumerable<VehiclePosition> vehicles) => new HashSet<string>(vehicles.Select(v => v.Prefab));

        /// <summary>Leaves only the layouts of prefabs the game has. True if there are some now that were not there before.</summary>
        private bool WriteLayoutsOf(IReadOnlyList<VehiclePosition> vehicles)
        {
            var names = NamesOf(vehicles);
            if (names.SetEquals(m_written)) return false;
            GeneratedLayoutFolder.SetVehicles(m_layouts, vehicles);
            var hasNew = !names.IsSubsetOf(m_written);
            m_written = names;
            return hasNew;
        }

        /// <summary>
        /// Before WE reads the layouts for the first time. If WE should be faster, nothing breaks: it does not open files of prefabs that are not there.
        /// </summary>
        private void LeaveOutMissingVehicles()
        {
            try
            {
                var before = m_written.Count;
                var vehicles = VehiclesInGame.Of(m_vehicles.Vehicles, m_gamePrefabs.Prefabs());
                WriteLayoutsOf(vehicles);
                if (vehicles.Count != before) Log.Info($"Layouts of vehicles and props in the game: {vehicles.Count} of {m_vehicles.Vehicles.Count}, the others are left out");
            }
            catch (Exception e)
            {
                Log.Error(e, "The layouts of vehicles that are not in the game could not be left out");
            }
        }

        /// <summary>
        /// Gives the prefabs that came after WE had read the layouts theirs, above all the props of Find It. This runs before WE looks at the
        /// things in the city, so WE need not read the files of all mods again. The files are written too, for the next time WE reads them.
        /// </summary>
        private void AddLayoutsOfNewPrefabs()
        {
            var hasNew = false;
            try
            {
                var time = Stopwatch.StartNew();
                var prefabs = m_gamePrefabs.Prefabs();
                var vehicles = VehiclesInGame.Of(m_vehicles.Vehicles, prefabs);
                hasNew = WriteLayoutsOf(vehicles);
                foreach (var entry in m_vehicles.PlayerEntries.Where(e => !prefabs.ContainsKey(e.Key))) Log.Info($"{entry.Value}: {entry.Key} is not in the game");
                if (m_members == null) return;   // WE reads the files when it is there
                if (!m_members.CanAddLayouts || m_members.IsLoadingLayouts)
                {
                    if (hasNew) ReadLayoutsAgain();
                    return;
                }
                var present = m_members.Layouts();
                if (present.Count == 0) return;   // WE has not read the files yet and will find the new ones
                var missing = VehiclesInGame.MissingLayouts(vehicles, prefabs, number => present.Contains((long)number));
                if (missing.Count == 0) return;
                hasNew = true;
                foreach (var layout in missing) m_members.AddLayout(layout.Key, layout.Value);
                Log.Info($"Layouts added in Write Everywhere for {missing.Values.Sum(n => n.Count)} new vehicles and props in {time.ElapsedMilliseconds} ms");
            }
            catch (Exception e)
            {
                Log.Error(e, "The layouts of new vehicles and props could not be added");
                if (hasNew && m_members != null) ReadLayoutsAgain();
            }
        }

        /// <summary>The slow way: WE reads the layouts of all mods.</summary>
        private void ReadLayoutsAgain()
        {
            if (!m_members.CanReloadLayouts) return;
            try
            {
                ReloadLayouts();
                Log.Info("New vehicles or props are in the game, Write Everywhere reads the layouts again");
            }
            catch (Exception e)
            {
                Log.Error(e, "Write Everywhere could not read the layouts again");
            }
        }

        private void ReloadLayouts()
        {
            m_members.ReloadLayouts();
            m_hasUnreadLayouts = false;
        }

        /// <summary>Takes changed files of the player into the running city.</summary>
        public void ReloadVehicles()
        {
            try
            {
                ReadVehicles(m_layouts);
                if (m_members == null) return;   // WE reads the layouts when it is there
                ReloadLayouts();
                Log.Info("Write Everywhere reads the layouts again");
            }
            catch (Exception e)
            {
                Log.Error(e, "The vehicle files could not be read again");
            }
        }

        /// <summary>
        /// Takes changed country folders into the running city: numbers, layout, images and fonts. The templates include the vehicle files,
        /// because WE has one folder for both. WE reads the layouts of all mods again only if a vehicle layout has changed: they ask for the
        /// template by name, so another country does not change them.
        /// </summary>
        public void ReloadCountries()
        {
            if (m_isReloadingCountries) return;   // WE refuses images that are handed over twice
            try
            {
                ReadCountries();
                ReadVehicles(m_layouts);
                Select(m_setting.Country, m_setting.StoredHomeRegion);
                if (m_members == null) return;   // WE gets everything when it is there
                WriteEverywhereConnection.UpdateImages(m_members, m_images, m_countries);
                PlateFontSystem.Reload(m_countries);
                m_members.ReloadTemplates();
                HasConnectionFailed = !m_areLayoutsRegistered;   // images and fonts are there now, even if they failed at the start
                var frames = m_countries.Sum(c => c.Slots.Count) + FramesBetweenTries;   // WE reads one template per frame
                m_isReloadingCountries = true;
                var framesForRenewal = MaxFramesForRenewal;
                var time = Stopwatch.StartNew();
                m_countryReload = MainThreadDispatcher.RegisterUpdater(() => frames-- <= 0 && FinishReload(ref framesForRenewal, time));
            }
            catch (Exception e)
            {
                Log.Error(e, "The country folders could not be read again");
            }
        }

        /// <summary>
        /// Called every frame once WE has read the templates. True as soon as nothing is left to do. If WE does not renew the plates in time or does
        /// not tell, it reads the layouts of all mods again: slow, but that renews everything.
        /// </summary>
        private bool FinishReload(ref int framesForRenewal, Stopwatch time)
        {
            try
            {
                if (!m_hasUnreadLayouts && m_members.CanSeeTemplateRenewal)
                {
                    if (GameManager.instance.isGameLoading || IsReadingLayouts) return false;   // WE renews nothing now
                    if (GameManager.instance.gameMode != GameMode.Game || !m_members.AreTemplatesDirty)
                    {
                        Log.Info($"Countries read again, plates renewed after {time.ElapsedMilliseconds} ms without reading the layouts");
                        m_isReloadingCountries = false;
                        return true;
                    }
                    if (framesForRenewal-- > 0) return false;
                    Log.Warn($"Write Everywhere has not renewed the plates in {MaxFramesForRenewal} frames");
                }
                ReloadLayouts();
                Log.Info("Countries read again, Write Everywhere reads the layouts again");
            }
            catch (Exception e)
            {
                Log.Error(e, "The plates could not be renewed after the countries were read again");
            }
            m_isReloadingCountries = false;
            return true;
        }

        /// <summary>Runs as long as the game does, because WE also reads the layouts at the start and when a player asks for it in WE.</summary>
        private void WatchLayoutReading()
        {
            if (!m_members.CanSeeLayoutLoading) return;
            var clock = Stopwatch.StartNew();
            var frames = 0;
            m_layoutReading = new LayoutReadingWatch();
            m_layoutReadingUpdater = MainThreadDispatcher.RegisterUpdater(() =>
            {
                if (frames-- > 0) return false;
                frames = FramesBetweenLooks;
                try
                {
                    switch (m_layoutReading.Update(m_members.IsLoadingLayouts, clock.Elapsed))
                    {
                        case LayoutReadingWatch.Change.Finished:
                            Log.Info($"Write Everywhere has read the layouts of all mods in {m_layoutReading.Duration.TotalSeconds:0.0} s");
                            break;
                        case LayoutReadingWatch.Change.TooLong:
                            Log.Warn($"Write Everywhere has been reading the layouts for {LayoutReadingWatch.Limit.TotalMinutes:0} minutes, it may have failed");
                            break;
                    }
                    return false;
                }
                catch (Exception e)
                {
                    Log.Error(e, "Write Everywhere does not tell whether it reads the layouts");
                    m_layoutReading = null;   // no note rather than one that stays
                    return true;
                }
            });
        }

        /// <summary>False as long as WE is not there, so the game calls again.</summary>
        private bool Connect()
        {
            try
            {
                var members = WriteEverywhereMembers.Find();
                if (members == null)
                {
                    m_framesToNextTry = FramesBetweenTries;
                    return false;
                }
                m_members = members;
                HandOver("images", () => WriteEverywhereConnection.UpdateImages(members, m_images, m_countries));
                m_areLayoutsRegistered = HandOver("layouts", () => WriteEverywhereConnection.RegisterLayouts(members, m_layouts));
                if (m_areLayoutsRegistered) m_hasUnreadLayouts = false;   // WE reads them now
                HandOver("fonts", () => PlateFontSystem.Prepare(members, m_countries));
                WatchLayoutReading();
            }
            catch (Exception e)
            {
                HasConnectionFailed = true;
                Log.Error(e, "The connection to Write Everywhere failed");
            }
            return true;
        }

        /// <summary>One by one, so that plates without a background or with another font still show if only these fail.</summary>
        private static bool HandOver(string what, Action action)
        {
            try
            {
                action();
                return true;
            }
            catch (Exception e)
            {
                HasConnectionFailed = true;
                Log.Error(e, $"Write Everywhere did not get the {what} of the plates");
                return false;
            }
        }

        /// <summary>
        /// Takes country and home region from the options. Unknown ones are replaced by the default but stay stored, so the choice comes back with its folder.
        /// </summary>
        /// <param name="storedHome">Gives the stored home region of a country, or null.</param>
        public void Select(string code, Func<Country, string> storedHome)
        {
            var country = Find(code);
            if (country == null)
            {
                Log.Warn($"Country {code} from the options is not there, using {m_defaultCountry}");
                country = Find(m_defaultCountry);
            }
            if (country == null) return;
            var stored = storedHome(country);
            var home = HomeRegionOf(country, stored);
            if (country == m_selected && home == m_selectedHome) return;
            if (stored != null && stored != home) Log.Warn($"Home region {stored} from the options is not in the list of {country.Code}, using {home}");
            m_selected = country;
            m_selectedHome = home;
            PlateNumber.Use(new NumberMaker(country, home));
            PlateTemplateNames.Use(country);
            Log.Info($"Plates of {country.Code}{(home == null ? "" : ", home region " + home)}");
        }

        /// <summary>The wanted home region, or the default if the country does not have it. Null if the country has no home regions.</summary>
        public static string HomeRegionOf(Country country, string wanted)
        {
            var home = country?.HomeRegion;
            if (home == null) return null;
            return country.CodeLists[home.List].Entries.Any(e => e.Name == wanted) ? wanted : home.Default;
        }

        public Country FindOrDefault(string code) => Find(code) ?? Find(m_defaultCountry);

        private Country Find(string code) => m_countries.FirstOrDefault(c => c.Code == code);

        public static void OpenLogFolder() => OpenWithExplorer(LogManager.kDefaultLogPath);

        public bool HasEditor => File.Exists(m_editorFile);

        /// <summary>Opens the page for vehicles and countries in the program Windows uses for .html files.</summary>
        public void OpenEditor() => OpenWithExplorer(m_editorFile);

        private static void OpenWithExplorer(string path)
        {
            try
            {
                // The folder names of the game contain spaces, hence the quotes.
                Process.Start(new ProcessStartInfo("explorer.exe", $"\"{Path.GetFullPath(path)}\"") { UseShellExecute = true });
            }
            catch (Exception e)
            {
                Log.Warn(e, $"Could not be opened: {path}");
            }
        }

        public void OnDispose()
        {
            MainThreadDispatcher.UnregisterUpdater(m_connector);
            MainThreadDispatcher.UnregisterUpdater(m_countryReload);
            MainThreadDispatcher.UnregisterUpdater(m_layoutReadingUpdater);
            if (m_gamePrefabs != null) m_gamePrefabs.PrefabsLoaded = m_gamePrefabs.CityLoaded = null;
            m_setting?.UnregisterInOptionsUI();
            m_setting = null;
            PlateTemplateNames.Use(null);
            PlateNumber.Use(null);
        }
    }
}
