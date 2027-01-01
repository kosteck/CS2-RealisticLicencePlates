using System.Collections.Generic;
using System.Text.RegularExpressions;

namespace RealisticLicencePlates.Core.Countries
{
    /// <summary>
    /// Short form of a pattern: 9 = digit, L = letter, space = gap, {list} = code, {list.column} = another column of the code's line.
    /// Digits side by side are one group and never only zeros.
    /// </summary>
    internal static class ShortPattern
    {
        private static readonly Regex s_part = new Regex(@"\G(?:(?<digits>9{1,9})|(?<letters>L{1,9})|(?<gap> )|\{(?<list>[^{}. ]+)(?:\.(?<column>[^{}. ]+))?\})", RegexOptions.CultureInvariant);

        public static List<PatternPart> Read(string text, out string mistake)
        {
            var parts = new List<PatternPart>();
            mistake = text.Length == 0 ? "empty" : null;
            for (var at = 0; at < text.Length;)
            {
                var match = s_part.Match(text, at);
                if (!match.Success)
                {
                    mistake = $"\"{text.Substring(at)}\" is not understood; allowed are 9, L, a space and {{list}} or {{list.column}}";
                    break;
                }
                if (match.Groups["digits"].Success) parts.Add(new PatternPart { Digits = match.Length });
                else if (match.Groups["letters"].Success) parts.Add(new PatternPart { Letters = match.Length });
                else if (match.Groups["gap"].Success) parts.Add(new PatternPart { Gap = true });
                else parts.Add(new PatternPart { Code = match.Groups["list"].Value, Value = match.Groups["column"].Success ? match.Groups["column"].Value : null });
                at += match.Length;
            }
            return parts;
        }
    }
}
