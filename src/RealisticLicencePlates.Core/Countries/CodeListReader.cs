using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;

namespace RealisticLicencePlates.Core.Countries
{
    /// <summary>One line of a code list. What it stands for, e.g. a district, only the country knows.</summary>
    public sealed class CodeEntry
    {
        public string Name;
        public double Weight = 1;
        public IReadOnlyList<string> Codes;
        /// <summary>The country's own columns.</summary>
        public IReadOnlyDictionary<string, string> Values;
    }

    /// <summary>Reads code lists: comma separated, with a header; name and codes are required, weight is optional.</summary>
    internal static class CodeListReader
    {
        private const string NameColumn = "name";
        private const string CodesColumn = "codes";
        private const string WeightColumn = "weight";

        public static List<CodeEntry> Read(string path, Action<string> error)
        {
            var entries = new List<CodeEntry>();
            var lines = File.ReadAllLines(path, Encoding.UTF8);
            var columns = lines.Length == 0 ? new List<string>() : Split(lines[0]);
            foreach (var needed in new[] { NameColumn, CodesColumn })
                if (!columns.Contains(needed)) error($"column \"{needed}\" is missing in the first line; columns are separated by commas");
            if (columns.Distinct().Count() != columns.Count || columns.Contains("")) error("a column has no name or a double one");
            if (!columns.Contains(NameColumn) || !columns.Contains(CodesColumn) || columns.Distinct().Count() != columns.Count) return entries;

            var names = new HashSet<string>();
            for (var i = 1; i < lines.Length; i++)
            {
                if (lines[i].Trim().Length == 0) continue;
                var where = $"line {i + 1}";
                var fields = Split(lines[i]);
                if (fields.Count != columns.Count) { error($"{where} has {fields.Count} fields instead of {columns.Count}"); continue; }
                var values = columns.Zip(fields, (c, f) => (c, f)).ToDictionary(v => v.c, v => v.f);

                var entry = new CodeEntry { Name = values[NameColumn], Codes = values[CodesColumn].Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries) };
                if (entry.Name.Length == 0) error($"{where} has no name");
                else if (!names.Add(entry.Name)) error($"{where}: \"{entry.Name}\" is there twice");
                if (entry.Codes.Count == 0) error($"{where} has no code");
                if (values.TryGetValue(WeightColumn, out var weight) && weight.Length > 0
                    && !(double.TryParse(weight, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out entry.Weight) && entry.Weight > 0 && !double.IsInfinity(entry.Weight)))
                    error($"{where}: weight \"{weight}\" must be a number greater than 0");
                entry.Values = values.Where(v => v.Key != NameColumn && v.Key != CodesColumn && v.Key != WeightColumn).ToDictionary(v => v.Key, v => v.Value);
                entries.Add(entry);
            }
            if (entries.Count == 0) error("no entries");
            return entries;
        }

        private static List<string> Split(string line) => line.Split(',').Select(f => f.Trim()).ToList();
    }
}
