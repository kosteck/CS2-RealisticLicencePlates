using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using RealisticLicencePlates.Core.Numbering;

namespace RealisticLicencePlates.Core.Countries
{
    /// <summary>A mistake in a country folder: which file and why.</summary>
    public sealed class CountryError
    {
        public readonly string File;
        public readonly string Reason;

        public CountryError(string file, string reason)
        {
            File = file;
            Reason = reason;
        }

        public override string ToString() => $"{File}: {Reason}";
    }

    /// <summary>Either a usable country or all mistakes found in its folder.</summary>
    public sealed class CountryResult
    {
        public readonly string Folder;
        public readonly Country Country;
        public readonly IReadOnlyList<CountryError> Errors;

        public CountryResult(string folder, Country country, IReadOnlyList<CountryError> errors)
        {
            Folder = folder;
            Country = errors.Count == 0 ? country : null;
            Errors = errors;
        }

        public bool IsUsable => Country != null;
    }

    /// <summary>Reads country folders and checks them (specification 001, contracts/country-format-v1.md).</summary>
    public static class CountryReader
    {
        public const string DescriptionFile = "country.json";
        public const string MaskSuffix = "_MaskMap";
        private const int MaxNameBytes = 29;   // WE keeps image and font names in 32 bytes, 3 of them for its own use
        private const int MaxFontIdLength = 12;
        private const int MaxImageSize = 2046;
        private const double MaxPlateSize = 2000;

        /// <summary>Reads all country folders below the given ones. If two have the same code, the earlier one wins.</summary>
        public static List<CountryResult> ReadAll(IEnumerable<string> parentFolders)
        {
            var results = new List<CountryResult>();
            var used = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var parent in parentFolders.Where(Directory.Exists))
            {
                string[] folders;
                try
                {
                    folders = Directory.GetDirectories(parent);
                }
                catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
                {
                    results.Add(new CountryResult(parent, null, new[] { new CountryError("folder", "cannot be read: " + e.Message) }));
                    continue;
                }
                foreach (var folder in folders.OrderBy(f => f, StringComparer.OrdinalIgnoreCase))
                {
                    var result = Read(folder);
                    if (result.IsUsable && used.TryGetValue(result.Country.Code, out var first))
                    {
                        var error = new CountryError(DescriptionFile, $"code \"{result.Country.Code}\" is already used by {first}");
                        result = new CountryResult(folder, null, new[] { error });
                    }
                    if (result.IsUsable) used.Add(result.Country.Code, folder);
                    results.Add(result);
                }
            }
            return results;
        }

        public static CountryResult Read(string folder)
        {
            var errors = new List<CountryError>();
            Country country = null;
            try
            {
                country = ReadDescription(folder, errors);
                if (errors.Count == 0) new Checker(folder, country, errors).CheckAll();
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException)
            {
                errors.Add(new CountryError(DescriptionFile, "cannot be read: " + e.Message));
            }
            catch (Exception e)
            {
                // A mistake the checks do not know must not take the other countries away.
                errors.Add(new CountryError(DescriptionFile, "cannot be used: " + e));
            }
            return new CountryResult(folder, country, errors);
        }

        private static Country ReadDescription(string folder, List<CountryError> errors)
        {
            var path = Path.Combine(folder, DescriptionFile);
            if (!File.Exists(path))
            {
                errors.Add(new CountryError(DescriptionFile, "missing"));
                return null;
            }
            var json = File.ReadAllText(path, Encoding.UTF8);

            // The version comes first: a newer format may have fields this version does not know.
            try
            {
                var version = JObject.Parse(json)["formatVersion"];
                if (version != null && version.Type == JTokenType.Integer && (long)version > Country.SupportedFormatVersion)
                {
                    errors.Add(new CountryError(DescriptionFile,
                        $"format version {version} needs a newer version of the mod (this one knows {Country.SupportedFormatVersion})"));
                    return null;
                }
            }
            catch (JsonException e)
            {
                errors.Add(new CountryError(DescriptionFile, e.Message));
                return null;
            }

            var settings = new JsonSerializerSettings { MissingMemberHandling = MissingMemberHandling.Error, NullValueHandling = NullValueHandling.Ignore, Culture = CultureInfo.InvariantCulture };
            settings.Error = (_, args) =>
            {
                if (args.CurrentObject == args.ErrorContext.OriginalObject)
                    errors.Add(new CountryError(DescriptionFile, args.ErrorContext.Error.Message));
                args.ErrorContext.Handled = true;
            };
            var country = JsonConvert.DeserializeObject<Country>(json, settings);
            if (country == null && errors.Count == 0) errors.Add(new CountryError(DescriptionFile, "empty"));
            if (country != null) country.Folder = Path.GetFullPath(folder);
            return country;
        }

        private sealed class Checker
        {
            private readonly string m_folder;
            private readonly Country m_country;
            private readonly List<CountryError> m_errors;
            private readonly Dictionary<string, TrueTypeCharacterReader> m_fonts = new Dictionary<string, TrueTypeCharacterReader>();

            public Checker(string folder, Country country, List<CountryError> errors)
            {
                m_folder = Path.GetFullPath(folder);
                m_country = country;
                m_errors = errors;
            }

            private void Error(string reason, string file = DescriptionFile) => m_errors.Add(new CountryError(file, reason));

            public void CheckAll()
            {
                if (m_country.FormatVersion != Country.SupportedFormatVersion) Error($"formatVersion {m_country.FormatVersion} does not exist");
                if (!Regex.IsMatch(m_country.Code, @"\A[A-Z0-9_]{2,10}\z")) Error($"code \"{m_country.Code}\" must have 2 to 10 characters of A-Z, 0-9 and _");
                var folderName = new DirectoryInfo(m_folder).Name;
                if (folderName != m_country.Code) Error($"code \"{m_country.Code}\" differs from the folder name \"{folderName}\"");

                foreach (var font in m_country.Fonts) CheckFont(font.Key, font.Value);
                foreach (var design in m_country.Designs) CheckDesign(design.Key, design.Value);
                CheckImageNames();
                foreach (var slot in m_country.Slots)
                    if (slot.Value == null || !m_country.Designs.ContainsKey(slot.Value)) Error($"slots.{slot.Key}: design \"{slot.Value}\" is not defined");
                foreach (var list in m_country.CodeLists)
                    if (list.Value == null) Error($"codeLists.{list.Key} is empty");
                    else CheckCodeList(list.Value, $"codeLists.{list.Key}");
                CheckForbidden();
                CheckHomeRegion();
                CheckPatterns();
                if (m_errors.Count > 0) return;   // the rest builds on correct data
                CheckNumbers();
                CheckFontCharacters();
            }

            private void CheckCodeList(CodeList list, string where)
            {
                var path = FindFile(list.File, where);
                list.Entries = path == null ? new List<CodeEntry>() : CodeListReader.Read(path, reason => Error(reason, list.File));
            }

            private void CheckForbidden()
            {
                for (var i = 0; i < m_country.Forbidden.Count; i++)
                {
                    try
                    {
                        _ = new Regex(m_country.Forbidden[i] ?? throw new ArgumentException("empty"));
                    }
                    catch (ArgumentException e)
                    {
                        Error($"forbidden[{i}] is no regular expression: {e.Message}");
                    }
                }
            }

            /// <summary>Every code needs a pattern, and every pattern must be able to give an allowed number.</summary>
            private void CheckNumbers()
            {
                var maker = new NumberMaker(m_country);
                foreach (var numbers in m_country.Numbers)
                {
                    var where = $"numbers.{numbers.Key.ToString().ToLowerInvariant()}";
                    var lists = numbers.Value.Select(p => p.CodeListName).Where(l => l != null).Distinct().ToList();
                    if (lists.Count > 1) { Error($"{where}: all patterns must use the same code list, not {string.Join(", ", lists)}"); continue; }
                    var codes = lists.Count == 0
                        ? new[] { (entry: (CodeEntry)null, code: (string)null) }
                        : m_country.CodeLists[lists[0]].Entries.SelectMany(e => e.Codes.Select(c => (entry: e, code: c)));
                    foreach (var (entry, code) in codes)
                    {
                        var fitting = numbers.Value.Where(p => p.Allows(code)).ToList();
                        if (fitting.Count == 0) Error($"{where}: no pattern for the code \"{code}\"");
                        foreach (var pattern in fitting.Where(p => !maker.CanGiveNumber(p, entry, code)))
                            Error($"{where}[{numbers.Value.IndexOf(pattern)}]: with the code \"{code}\" every number is forbidden");
                    }
                }
            }

            private void CheckFont(string id, PlateFont font)
            {
                var where = $"fonts.{id}";
                if (!Regex.IsMatch(id, $@"\A[A-Za-z0-9_]{{1,{MaxFontIdLength}}}\z")) Error($"{where}: the name must have 1 to {MaxFontIdLength} characters of A-Z, a-z, 0-9 and _");
                if (font == null) { Error($"{where} is empty"); return; }
                if (!(font.CapitalToJ > 0.1 && font.CapitalToJ < 10)) Error($"{where}.capitalToJ must be between 0.1 and 10");
                var path = FindFile(font.File, where);
                if (path == null) return;
                if (!StartsWith(path, 0x00, 0x01, 0x00, 0x00) && !StartsWith(path, (byte)'t', (byte)'r', (byte)'u', (byte)'e'))
                {
                    Error("no TrueType font", font.File);
                    return;
                }
                try
                {
                    var characters = new TrueTypeCharacterReader(File.ReadAllBytes(path));
                    if (!characters.HasShape('j')) Error("has no small \"j\", from which Write Everywhere takes the text size", font.File);
                    m_fonts[id] = characters;
                }
                catch (InvalidDataException e)
                {
                    Error("damaged font: " + e.Message, font.File);
                }
            }

            /// <summary>Every font must have all characters that its text fields can show.</summary>
            private void CheckFontCharacters()
            {
                var needed = new Dictionary<string, SortedSet<char>>();
                foreach (var slot in m_country.Slots)
                    foreach (var text in m_country.Designs[slot.Value].Texts)
                    {
                        if (!needed.TryGetValue(text.Font, out var characters)) needed.Add(text.Font, characters = new SortedSet<char>());
                        foreach (var pattern in m_country.Numbers[KindOf(slot.Key)]) characters.UnionWith(CharactersOf(pattern, text.Show));
                    }
                foreach (var font in needed)
                {
                    var missing = font.Value.Where(c => !m_fonts[font.Key].Has(c)).ToList();
                    if (missing.Count > 0) Error($"lacks characters the numbers need: {string.Join(" ", missing.Select(c => c == ' ' ? "space" : c.ToString()))}", m_country.Fonts[font.Key].File);
                }
            }

            private IEnumerable<char> CharactersOf(NumberPattern pattern, ShownText shown)
            {
                var split = pattern.Parts.FindIndex(p => p.RowBreak);
                if (split < 0) split = pattern.Parts.FindIndex(p => p.Gap);
                if (split < 0) split = pattern.Parts.Count;
                var parts = shown == ShownText.Row1 ? pattern.Parts.Take(split) : shown == ShownText.Row2 ? pattern.Parts.Skip(split + 1) : pattern.Parts;
                return parts.SelectMany(part =>
                {
                    if (part.Text != null) return part.Text;
                    if (part.Letters != null) return part.Set ?? m_country.Letters;
                    if (part.Code == null) return part.Gap || part.RowBreak ? " " : "0123456789";
                    return m_country.CodeLists[part.Code].Entries.Where(e => e.Codes.Any(pattern.Allows))
                        .SelectMany(e => part.Value != null ? e.Values[part.Value] : string.Concat(e.Codes.Where(pattern.Allows)));
                });
            }

            private void CheckDesign(string id, PlateDesign design)
            {
                var where = $"designs.{id}";
                if (design == null) { Error($"{where} is empty"); return; }
                CheckRange(design.Width, 1, MaxPlateSize, $"{where}.width");
                CheckRange(design.Height, 1, MaxPlateSize, $"{where}.height");
                CheckImage(design.Background, $"{where}.background");
                if (design.Mask != null)
                {
                    CheckImage(design.Mask, $"{where}.mask");
                    var expected = Regex.Replace(design.Background ?? "", @"\.png\z", MaskSuffix + ".png");
                    if (design.Mask != expected) Error($"{where}.mask must be {expected}, where Write Everywhere looks for it");
                }
                for (var i = 0; i < design.Texts.Count; i++)
                {
                    var text = design.Texts[i];
                    var field = $"{where}.texts[{i}]";
                    if (text == null) { Error($"{field} is empty"); continue; }
                    if (!m_country.Fonts.ContainsKey(text.Font)) Error($"{field}: font \"{text.Font}\" is not defined");
                    CheckRange(text.Left, 0, design.Width, $"{field}.left");
                    CheckRange(text.Right, 0, design.Width, $"{field}.right");
                    if (text.Right <= text.Left) Error($"{field}: right must be greater than left");
                    CheckRange(text.Middle, 0, design.Height, $"{field}.middle");
                    CheckRange(text.CapitalHeight, 1, design.Height, $"{field}.capitalHeight");
                    if (!Regex.IsMatch(text.Colour ?? "", @"\A#[0-9A-Fa-f]{6}\z")) Error($"{field}.colour must look like #1A2B3C");
                }
            }

            /// <summary>All images of a country share one atlas, where only the file name counts.</summary>
            private void CheckImageNames()
            {
                var files = m_country.Designs.Values.Where(d => d?.Background != null).Select(d => d.Background).Distinct();
                foreach (var same in files.GroupBy(Path.GetFileNameWithoutExtension, StringComparer.OrdinalIgnoreCase).Where(g => g.Count() > 1))
                    Error($"different backgrounds have the same file name: {string.Join(", ", same)}");
            }

            private void CheckHomeRegion()
            {
                var home = m_country.HomeRegion;
                if (home == null) return;
                if (!m_country.CodeLists.TryGetValue(home.List, out var list)) Error($"homeRegion: list \"{home.List}\" is not defined");
                else if (list?.Entries != null && list.Entries.All(e => e.Name != home.Default)) Error($"homeRegion.default: \"{home.Default}\" is not in the list \"{home.List}\"");
                CheckRange(home.Share, 0, 1, "homeRegion.share");
            }

            private void CheckPatterns()
            {
                foreach (var kind in m_country.Slots.Keys.Select(KindOf).Distinct())
                    if (!m_country.Numbers.TryGetValue(kind, out var patterns) || patterns == null || patterns.Count == 0)
                        Error($"numbers.{kind.ToString().ToLowerInvariant()}: no pattern, but there is a plate for it");
                foreach (var numbers in m_country.Numbers.Where(n => n.Value != null))
                    for (var i = 0; i < numbers.Value.Count; i++)
                        CheckPattern(numbers.Value[i], $"numbers.{numbers.Key.ToString().ToLowerInvariant()}[{i}]");
            }

            private void CheckPattern(NumberPattern pattern, string where)
            {
                if (pattern == null) { Error($"{where} is empty"); return; }
                if (!(pattern.Weight > 0) || double.IsInfinity(pattern.Weight)) Error($"{where}.weight must be greater than 0");
                if (pattern.Short == null == (pattern.Parts == null)) { Error($"{where} needs either pattern or parts"); pattern.Parts = pattern.Parts ?? new List<PatternPart>(); return; }
                if (pattern.Short != null)
                {
                    pattern.Parts = ShortPattern.Read(pattern.Short, out var mistake);
                    if (mistake != null) { Error($"{where}.pattern \"{pattern.Short}\": {mistake}"); return; }
                }
                if (pattern.Parts.Count == 0) Error($"{where} has no parts");
                for (var i = 0; i < pattern.Parts.Count; i++)
                {
                    var part = pattern.Parts[i];
                    var field = $"{where}.parts[{i}]";
                    if (part == null) { Error($"{field} is empty"); continue; }
                    var kinds = new[] { part.Text != null, part.Digits != null, part.From != null || part.To != null, part.Letters != null, part.Code != null, part.Gap, part.RowBreak };
                    if (kinds.Count(k => k) != 1) { Error($"{field} must have exactly one of text, digits, from/to, letters, code, gap, rowBreak"); continue; }
                    if (part.Digits != null) CheckRange(part.Digits.Value, 1, 9, $"{field}.digits");
                    if (part.Letters != null) CheckRange(part.Letters.Value, 1, 9, $"{field}.letters");
                    if (part.Letters != null && (part.Set ?? m_country.Letters).Length == 0) Error($"{field}: empty set of letters");
                    if (kinds[2] && !(part.From >= 0 && part.To >= part.From)) Error($"{field} needs from and to, with 0 <= from <= to");
                    if (part.Code != null) CheckCode(part, field);
                }
                if (pattern.CodeLength != null && pattern.Parts.All(p => p?.Code == null)) Error($"{where}: codeLength needs a code in the pattern");
            }

            private void CheckCode(PatternPart part, string where)
            {
                if (!m_country.CodeLists.TryGetValue(part.Code, out var list)) { Error($"{where}: code list \"{part.Code}\" is not defined"); return; }
                if (part.Value == null || list?.Entries == null) return;
                foreach (var entry in list.Entries.Where(e => !e.Values.TryGetValue(part.Value, out var value) || value.Length == 0))
                    Error($"\"{entry.Name}\" has nothing in the column \"{part.Value}\", named in {where}", list.File);
            }

            private void CheckRange(double value, double min, double max, string where)
            {
                if (!(value >= min && value <= max)) Error(FormattableString.Invariant($"{where} is {value}, allowed is {min} to {max}"));
            }

            private void CheckImage(string file, string where)
            {
                var path = FindFile(file, where);
                if (path == null) return;
                var name = Path.GetFileNameWithoutExtension(file);
                if (Encoding.UTF8.GetByteCount(name) > MaxNameBytes) Error($"the name is longer than {MaxNameBytes} bytes", file);
                var head = ReadStart(path, 24);
                if (!string.Equals(Path.GetExtension(file), ".png", StringComparison.OrdinalIgnoreCase)
                    || head.Length < 24 || !head.Take(8).SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }))
                {
                    Error("no PNG image", file);
                    return;
                }
                long width = BigEndian(head, 16), height = BigEndian(head, 20);
                if (width < 1 || height < 1 || width > MaxImageSize || height > MaxImageSize) Error($"{width} x {height} px, allowed is up to {MaxImageSize} x {MaxImageSize}", file);
            }

            /// <summary>Full path of a file of the country, or null with an entry in the errors.</summary>
            private string FindFile(string file, string where)
            {
                if (string.IsNullOrWhiteSpace(file)) { Error($"{where}: no file given"); return null; }
                if (file.IndexOfAny(Path.GetInvalidPathChars()) >= 0 || file.Contains("\\") || file.Contains(":") || file.StartsWith("/") || file.Split('/').Contains(".."))
                {
                    Error($"{where}: \"{file}\" must be a path inside the folder, with / as separator");
                    return null;
                }
                var path = Path.GetFullPath(Path.Combine(m_folder, file));
                if (File.Exists(path)) return path;
                Error($"missing, named in {where}", file);
                return null;
            }

            private static bool StartsWith(string path, params byte[] bytes) => ReadStart(path, bytes.Length).SequenceEqual(bytes);

            private static byte[] ReadStart(string path, int count)
            {
                using (var stream = File.OpenRead(path))
                using (var reader = new BinaryReader(stream))
                    return reader.ReadBytes(count);
            }

            private static long BigEndian(byte[] bytes, int at) => ((long)bytes[at] << 24) | ((long)bytes[at + 1] << 16) | ((long)bytes[at + 2] << 8) | bytes[at + 3];
        }

        public static VehicleKind KindOf(PlateSlot slot)
        {
            switch (slot)
            {
                case PlateSlot.Front:
                case PlateSlot.Rear: return VehicleKind.Standard;
                case PlateSlot.NarrowFront:
                case PlateSlot.NarrowRear: return VehicleKind.Narrow;
                default: return VehicleKind.Motorcycle;
            }
        }
    }
}
