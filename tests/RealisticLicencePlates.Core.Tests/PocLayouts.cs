using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Xml.Linq;
using Newtonsoft.Json;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>The layouts of the first prototype (2026-12-25), which were seen in the game.</summary>
    internal static class PocLayouts
    {
        public static readonly Dictionary<string, XElement> Files = JsonConvert
            .DeserializeObject<Dictionary<string, string>>(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "poc-we-layouts-2026-12-25.json")))
            .ToDictionary(f => f.Key, f => XElement.Parse(f.Value));

        /// <summary>Same elements and attributes; numbers may be written differently.</summary>
        public static void AssertSame(XElement expected, XElement actual, string where, double tolerance = 1e-9)
        {
            where += "/" + expected.Name;
            Assert.True(expected.Name == actual.Name, $"{where}: {actual.Name}");
            Assert.True(expected.Attributes().Select(a => a.Name.LocalName).SequenceEqual(actual.Attributes().Select(a => a.Name.LocalName)), $"{where}: attributes");
            foreach (var attribute in expected.Attributes()) AssertSame(attribute.Value, actual.Attribute(attribute.Name).Value, $"{where}@{attribute.Name}", tolerance);
            Assert.True(expected.Elements().Count() == actual.Elements().Count(), $"{where}: number of elements");
            if (!expected.HasElements) AssertSame(expected.Value, actual.Value, where, tolerance);
            foreach (var (e, a) in expected.Elements().Zip(actual.Elements())) AssertSame(e, a, where, tolerance);
        }

        private static void AssertSame(string expected, string actual, string where, double tolerance)
        {
            var same = expected == actual
                || double.TryParse(expected, NumberStyles.Float, CultureInfo.InvariantCulture, out var e)
                && double.TryParse(actual, NumberStyles.Float, CultureInfo.InvariantCulture, out var a) && Math.Abs(e - a) <= tolerance;
            Assert.True(same, $"{where}: expected {expected}, got {actual}");
        }
    }
}
