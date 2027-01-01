using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using RealisticLicencePlates.Core.Countries;

namespace RealisticLicencePlates.Core.WriteEverywhereLayouts
{
    /// <summary>A mistake in a file with vehicle positions. Prefab is null if it concerns the whole file.</summary>
    public sealed class PositionMistake
    {
        public readonly string File;
        public readonly string Prefab;
        public readonly string Reason;

        public PositionMistake(string file, string prefab, string reason)
        {
            File = file;
            Prefab = prefab;
            Reason = reason;
        }

        public override string ToString() => Prefab == null ? $"{File}: {Reason}" : $"{File}: {Prefab}: {Reason}";
    }

    /// <summary>All vehicles that get plates, from the mod's own file and those of the player.</summary>
    public sealed class VehicleCatalogue
    {
        public readonly IReadOnlyList<VehiclePosition> Vehicles;
        public readonly IReadOnlyList<PositionMistake> Mistakes;

        /// <summary>No mistakes, but good to know: which entry counts if a prefab is there more than once.</summary>
        public readonly IReadOnlyList<string> Notices;

        /// <summary>Prefab and file of each entry of the player that counts.</summary>
        public readonly IReadOnlyDictionary<string, string> PlayerEntries;

        public VehicleCatalogue(IReadOnlyList<VehiclePosition> vehicles, IReadOnlyList<PositionMistake> mistakes, IReadOnlyList<string> notices,
            IReadOnlyDictionary<string, string> playerEntries)
        {
            PlayerEntries = playerEntries;
            Vehicles = vehicles;
            Mistakes = mistakes;
            Notices = notices;
        }
    }

    /// <summary>Reads vehicle positions and decides which entry counts (specification 002, contracts/vehicle-positions-format-v1.md).</summary>
    public sealed class VehiclePositionReader
    {
        public const string SchemaFile = "vehicle-positions-format-v1.schema.json";
        public const int SupportedFormatVersion = 1;
        public const double MaxX = 3, MaxY = 6, MaxZ = 30, MaxTilt = 60, MaxTurn = 90;   // y starts at 0
        /// <summary>The mod Find It makes a prop of every vehicle: this and the name of the vehicle, same model (code of its version folder 62, 2026-12-28).</summary>
        public const string PropPrefix = "Prop_";
        private const int MaxNameLength = 150;
        private const string ForbiddenCharacters = "<>:\"/\\|?*";   // the layout file is named after the prefab

        public static readonly string[] FileFields = { "$schema", "formatVersion", "vehicles" };
        public static readonly string[] EntryFields = { "prefab", "kind", "front", "rear", "sameAs", "plates", "source", "pdxModId", "comment" };
        public static readonly string[] PlaceFields = { "position", "tiltUpDegrees", "turnRightDegrees", "measuredSizeMeters" };

        private sealed class Entry
        {
            public string File;
            public bool IsCurated;
            public bool IsRule;               // a prop that follows its vehicle without an entry of its own
            public string Prefab;
            public string SameAs;
            public VehiclePosition Own;       // null with SameAs and without plates
            public Entry Replaced;            // the entry this one stands in for: of the mod, or the rule for props
        }

        // Names that differ only in upper and lower case would share one layout file.
        private readonly Dictionary<string, Entry> m_entries = new Dictionary<string, Entry>(StringComparer.OrdinalIgnoreCase);
        private readonly List<PositionMistake> m_mistakes = new List<PositionMistake>();
        private readonly List<string> m_notices = new List<string>();

        private VehiclePositionReader()
        {
        }

        /// <param name="playerFolder">May be missing.</param>
        public static VehicleCatalogue Read(string curatedFile, string playerFolder)
        {
            var reader = new VehiclePositionReader();
            reader.Add(curatedFile, Path.GetFileName(curatedFile), true);
            if (playerFolder != null && Directory.Exists(playerFolder)) reader.AddFolder(playerFolder, "");
            reader.LetPropsFollow();
            reader.DropUnresolved();
            var vehicles = reader.m_entries.Values.Select(reader.Resolve).Where(v => v != null).ToList();
            var playerEntries = reader.m_entries.Values.Where(e => !e.IsCurated).ToDictionary(e => e.Prefab, e => e.File);
            return new VehicleCatalogue(vehicles, reader.m_mistakes, reader.m_notices, playerEntries);
        }

        /// <summary>Files of the player: first those of the folder itself, then its subfolders, each by name.</summary>
        /// <param name="shownPath">Path within the player's folder for messages, ends in "/" or is empty.</param>
        private void AddFolder(string folder, string shownPath)
        {
            List<string> files, subfolders;
            try
            {
                files = Directory.GetFiles(folder).Where(f => f.EndsWith(".json", StringComparison.OrdinalIgnoreCase) && !f.EndsWith(".schema.json", StringComparison.OrdinalIgnoreCase))
                    .OrderBy(Path.GetFileName, StringComparer.OrdinalIgnoreCase).ToList();
                // Links are left out, they could lead back to a folder further up.
                subfolders = Directory.GetDirectories(folder).Where(f => (File.GetAttributes(f) & FileAttributes.ReparsePoint) == 0)
                    .OrderBy(Path.GetFileName, StringComparer.OrdinalIgnoreCase).ToList();
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
                m_mistakes.Add(new PositionMistake(shownPath == "" ? Path.GetFileName(folder) : shownPath, null, "the folder cannot be read: " + e.Message));
                return;
            }
            foreach (var file in files) Add(file, shownPath + Path.GetFileName(file), false);
            foreach (var subfolder in subfolders) AddFolder(subfolder, shownPath + Path.GetFileName(subfolder) + "/");
        }

        /// <param name="file">Name of the file in messages.</param>
        private void Add(string path, string file, bool isCurated)
        {
            try
            {
                foreach (var item in ReadList(path))
                {
                    var name = (item as JObject)?["prefab"];
                    var prefab = name?.Type == JTokenType.String ? (string)name : null;
                    try
                    {
                        Add(ReadEntry(item, file, isCurated));
                    }
                    catch (InvalidDataException e)
                    {
                        var number = item.Parent is JArray list ? list.IndexOf(item) + 1 : 0;
                        m_mistakes.Add(new PositionMistake(file, string.IsNullOrEmpty(prefab) ? $"entry {number}" : prefab, e.Message));
                    }
                }
            }
            catch (Exception e) when (e is InvalidDataException || e is JsonException || e is IOException || e is UnauthorizedAccessException)
            {
                m_mistakes.Add(new PositionMistake(file, null, e.Message));
            }
        }

        private static JArray ReadList(string path)
        {
            JToken root;
            using (var json = new JsonTextReader(new StreamReader(path, Encoding.UTF8)) { DateParseHandling = DateParseHandling.None })
            {
                root = JToken.ReadFrom(json, new JsonLoadSettings { DuplicatePropertyNameHandling = DuplicatePropertyNameHandling.Error });
                while (json.Read()) { }   // fails if there is more than comments after the end
            }
            if (!(root is JObject content)) throw new InvalidDataException("must be an object with \"formatVersion\" and \"vehicles\"");
            // The version comes first: a newer format may have fields this version does not know.
            var version = content["formatVersion"];
            if (version == null) throw new InvalidDataException("\"formatVersion\" is missing");
            if (version.Type != JTokenType.Integer || !version.ToString().Equals(SupportedFormatVersion.ToString()))
                throw new InvalidDataException($"format version {version} is not known, this version of the mod knows {SupportedFormatVersion}");
            CheckFields(content, FileFields);
            return content["vehicles"] as JArray ?? throw new InvalidDataException("\"vehicles\" must be a list");
        }

        private static Entry ReadEntry(JToken item, string file, bool isCurated)
        {
            if (!(item is JObject o)) throw new InvalidDataException("must be an object");
            CheckFields(o, EntryFields);
            var entry = new Entry { File = file, IsCurated = isCurated, Prefab = Name(o, "prefab") };

            var forms = new[] { "kind", "sameAs", "plates" }.Where(f => o[f] != null).ToList();
            if (forms.Count != 1) throw new InvalidDataException("needs exactly one of \"kind\" (with \"front\" or \"rear\"), \"sameAs\" and \"plates\"");
            if (forms[0] != "kind" && (o["front"] != null || o["rear"] != null)) throw new InvalidDataException($"\"front\" and \"rear\" do not go with \"{forms[0]}\"");

            if (forms[0] == "sameAs") entry.SameAs = Name(o, "sameAs");
            else if (forms[0] == "plates")
            {
                if (o["plates"].Type != JTokenType.Boolean || (bool)o["plates"]) throw new InvalidDataException("\"plates\" can only be false");
            }
            else entry.Own = ReadPlaces(o, entry.Prefab);
            return entry;
        }

        private static VehiclePosition ReadPlaces(JObject o, string prefab)
        {
            var vehicle = new VehiclePosition { Prefab = prefab, Kind = KindOf(o["kind"]), Front = ReadPlace(o, "front"), Rear = ReadPlace(o, "rear") };
            if (vehicle.Front == null && vehicle.Rear == null) throw new InvalidDataException("needs \"front\" or \"rear\"");
            if (vehicle.Kind == VehicleKind.Motorcycle && vehicle.Front != null) throw new InvalidDataException("a motorcycle has no front plate");
            return vehicle;
        }

        private static VehicleKind KindOf(JToken kind)
        {
            switch (kind.Type == JTokenType.String ? (string)kind : null)
            {
                case "standard": return VehicleKind.Standard;
                case "narrow": return VehicleKind.Narrow;
                case "motorcycle": return VehicleKind.Motorcycle;
                default: throw new InvalidDataException("\"kind\" must be \"standard\", \"narrow\" or \"motorcycle\"");
            }
        }

        private static PlatePosition ReadPlace(JObject entry, string side)
        {
            if (entry[side] == null) return null;
            if (!(entry[side] is JObject o)) throw new InvalidDataException($"\"{side}\" must be an object");
            CheckFields(o, PlaceFields, side + ".");
            if (!(o["position"] is JArray p) || p.Count != 3) throw new InvalidDataException($"\"{side}.position\" needs three numbers: x, y and z");
            return new PlatePosition
            {
                Position = new[]
                {
                    Number(p[0], -MaxX, MaxX, side + ".position x"), Number(p[1], 0, MaxY, side + ".position y"), Number(p[2], -MaxZ, MaxZ, side + ".position z"),
                },
                TiltUpDegrees = Number(o["tiltUpDegrees"], -MaxTilt, MaxTilt, side + ".tiltUpDegrees"),
                TurnRightDegrees = o["turnRightDegrees"] == null ? 0 : Number(o["turnRightDegrees"], -MaxTurn, MaxTurn, side + ".turnRightDegrees"),
            };
        }

        private static double Number(JToken token, double min, double max, string name)
        {
            // The text form also covers whole numbers too large for a long. NaN fails the comparison.
            if (token != null && (token.Type == JTokenType.Integer || token.Type == JTokenType.Float))
            {
                var value = token.ToObject<double>();
                if (value >= min && value <= max) return value;
            }
            throw new InvalidDataException($"\"{name}\" must be a number from {min} to {max}");
        }

        private static string Name(JObject o, string field)
        {
            var token = o[field];
            if (token == null || token.Type != JTokenType.String || string.IsNullOrWhiteSpace((string)token)) throw new InvalidDataException($"\"{field}\" must be the name of a prefab");
            var name = (string)token;
            if (name.Length > MaxNameLength) throw new InvalidDataException($"\"{field}\" is longer than {MaxNameLength} characters");
            if (name.Any(c => c < ' ' || ForbiddenCharacters.IndexOf(c) >= 0)) throw new InvalidDataException($"\"{field}\" contains a character that is not allowed in file names");
            return name;
        }

        private static void CheckFields(JObject o, string[] known, string prefix = "")
        {
            var unknown = o.Properties().Select(p => p.Name).Where(n => !known.Contains(n)).ToList();
            if (unknown.Count > 0) throw new InvalidDataException("unknown field: " + string.Join(", ", unknown.Select(n => $"\"{prefix}{n}\"")));
        }

        private void Add(Entry entry)
        {
            if (!m_entries.TryGetValue(entry.Prefab, out var first))
            {
                m_entries.Add(entry.Prefab, entry);
                return;
            }
            if (first.Prefab != entry.Prefab) throw new InvalidDataException($"differs only in upper and lower case from \"{first.Prefab}\" in {first.File}");
            if (first.IsCurated == entry.IsCurated)
            {
                if (entry.IsCurated) throw new InvalidDataException("is there twice");
                m_notices.Add($"{entry.Prefab} is there more than once: {first.File} counts, not {entry.File}");
                return;
            }
            entry.Replaced = first;
            m_entries[entry.Prefab] = entry;
            m_notices.Add($"{entry.Prefab}: {entry.File} of the player replaces the position of the mod");
        }

        /// <summary>The prop of each vehicle takes over its configuration. An entry for the prop itself comes first.</summary>
        private void LetPropsFollow()
        {
            foreach (var vehicle in m_entries.Values.Where(e => !e.Prefab.StartsWith(PropPrefix, StringComparison.OrdinalIgnoreCase)).ToList())
            {
                var rule = new Entry { File = vehicle.File, IsCurated = true, IsRule = true, Prefab = PropPrefix + vehicle.Prefab, SameAs = vehicle.Prefab };
                if (rule.Prefab.Length > MaxNameLength) continue;
                if (!m_entries.TryGetValue(rule.Prefab, out var own))
                {
                    m_entries.Add(rule.Prefab, rule);
                    continue;
                }
                if (own.Prefab != rule.Prefab) continue;
                while (own.Replaced != null) own = own.Replaced;
                own.Replaced = rule;
            }
        }

        /// <summary>
        /// Takes out entries whose "sameAs" leads nowhere. A curated entry comes back if it was one of the player, and that may
        /// repair others, so this looks again until nothing is left. Entries of the player go first. A prop without its vehicle is no mistake.
        /// </summary>
        private void DropUnresolved()
        {
            while (true)
            {
                var faulty = m_entries.Values.Select(e => (Entry: e, Reason: WhyUnresolved(e))).Where(f => f.Reason != null).ToList();
                if (faulty.Count == 0) return;
                if (faulty.Any(f => !f.Entry.IsCurated)) faulty.RemoveAll(f => f.Entry.IsCurated);
                foreach (var (entry, reason) in faulty)
                {
                    if (!entry.IsRule) m_mistakes.Add(new PositionMistake(entry.File, entry.Prefab, reason));
                    if (entry.Replaced != null) m_entries[entry.Prefab] = entry.Replaced;
                    else m_entries.Remove(entry.Prefab);
                }
            }
        }

        /// <summary>Null if the entry itself is fine, also if one further along the way is not.</summary>
        private string WhyUnresolved(Entry entry)
        {
            if (entry.SameAs == null) return null;
            if (Find(entry.SameAs) == null) return $"\"sameAs\" names \"{entry.SameAs}\", which has no entry";
            var seen = new HashSet<Entry>();
            for (var next = Find(entry.SameAs); next != null && seen.Add(next); next = next.SameAs == null ? null : Find(next.SameAs))
                if (next == entry) return "\"sameAs\" leads back to itself";
            return null;
        }

        private Entry Find(string prefab) => m_entries.TryGetValue(prefab, out var entry) && entry.Prefab == prefab ? entry : null;

        /// <summary>Null: no plates.</summary>
        private VehiclePosition Resolve(Entry entry)
        {
            var source = entry;
            while (source.SameAs != null) source = Find(source.SameAs);
            if (source.Own == null) return null;
            return new VehiclePosition { Prefab = entry.Prefab, Kind = source.Own.Kind, Front = source.Own.Front, Rear = source.Own.Rear };
        }
    }
}
