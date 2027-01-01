using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using RealisticLicencePlates.Core.Countries;

namespace RealisticLicencePlates.Core.Numbering
{
    /// <summary>The number of one vehicle, whole and split into two rows.</summary>
    public sealed class NumberText
    {
        public static readonly NumberText Empty = new NumberText("", "", "");

        public readonly string Whole;
        public readonly string Row1;
        public readonly string Row2;

        public NumberText(string whole, string row1, string row2)
        {
            Whole = whole;
            Row1 = row1;
            Row2 = row2;
        }
    }

    /// <summary>
    /// Makes the numbers of one country (specification 001, contracts/numbering-algorithm-v1.md, version 1).
    /// The country must have passed the check of <see cref="CountryReader"/>.
    /// </summary>
    public sealed class NumberMaker
    {
        private const int MaxTries = 100;
        private const uint ShareSteps = 10000;

        private readonly Country m_country;
        private readonly CodeEntry m_home;
        private readonly Regex[] m_forbidden;
        private readonly Dictionary<string, double[]> m_entryWeights;

        /// <param name="homeRegion">Name of an entry of the home region's list; an unknown one is replaced by the country's default.</param>
        public NumberMaker(Country country, string homeRegion = null)
        {
            m_country = country;
            if (country.HomeRegion != null)
            {
                var entries = country.CodeLists[country.HomeRegion.List].Entries;
                m_home = entries.FirstOrDefault(e => e.Name == homeRegion) ?? entries.First(e => e.Name == country.HomeRegion.Default);
            }
            m_forbidden = country.Forbidden.Select(f => new Regex(f, RegexOptions.CultureInvariant)).ToArray();
            m_entryWeights = country.CodeLists.ToDictionary(l => l.Key, l => l.Value.Entries.Select(e => e.Weight).ToArray());
        }

        /// <param name="seed">The random number the game gives each vehicle and keeps in the save.</param>
        /// <param name="prefab">Name of the vehicle's prefab.</param>
        public NumberText Make(ushort seed, string prefab, VehicleKind kind)
        {
            if (!m_country.Numbers.TryGetValue(kind, out var patterns)) return NumberText.Empty;

            var list = patterns.Select(p => p.CodeListName).FirstOrDefault(l => l != null);
            CodeEntry entry = null;
            string code = null;
            if (list != null)
            {
                entry = m_country.CodeLists[list].Entries[Series("entry:" + list, seed, prefab).Weighted(m_entryWeights[list])];
                if (m_home != null && list == m_country.HomeRegion.List
                    && Series("home", seed, prefab).Below(ShareSteps) < (uint)Math.Round(m_country.HomeRegion.Share * ShareSteps)) entry = m_home;
                code = entry.Codes[(int)Series("code:" + list, seed, prefab).Below((uint)entry.Codes.Count)];
            }

            var fitting = patterns.Where(p => p.Allows(code)).ToList();
            var pattern = fitting[Series("pattern", seed, prefab).Weighted(fitting.Select(p => p.Weight).ToArray())];
            TryFill(pattern, entry, code, Series("characters", seed, prefab), out var number);
            return number;
        }

        /// <summary>Can this pattern give a number that the country allows?</summary>
        internal bool CanGiveNumber(NumberPattern pattern, CodeEntry entry, string code) =>
            TryFill(pattern, entry, code, Series("check", 0, code ?? ""), out _);

        private StableRandom Series(string purpose, ushort seed, string prefab) =>
            new StableRandom(StableRandom.Hash($"{m_country.Code}|{prefab}|{purpose}"), seed);

        private bool TryFill(NumberPattern pattern, CodeEntry entry, string code, StableRandom random, out NumberText number)
        {
            for (var i = 1; ; i++)
            {
                number = Fill(pattern, entry, code, ref random);
                var whole = number.Whole;
                if (!m_forbidden.Any(f => f.IsMatch(whole))) return true;
                if (i == MaxTries) return false;
            }
        }

        private NumberText Fill(NumberPattern pattern, CodeEntry entry, string code, ref StableRandom random)
        {
            var text = new StringBuilder();
            var firstGap = -1;
            var rowBreak = -1;
            foreach (var part in pattern.Parts)
            {
                if (part.Text != null) text.Append(part.Text);
                else if (part.Code != null) text.Append(part.Value == null ? code : entry.Values[part.Value]);
                else if (part.Digits != null)
                {
                    var count = 1u;
                    for (var i = 0; i < part.Digits.Value; i++) count *= 10;
                    var value = part.AllowZero ? random.Below(count) : random.Below(count - 1) + 1;
                    text.Append(value.ToString("D" + part.Digits.Value));
                }
                else if (part.From != null) text.Append((uint)part.From.Value + random.Below((uint)(part.To.Value - part.From.Value) + 1));
                else if (part.Letters != null)
                {
                    var set = part.Set ?? m_country.Letters;
                    for (var i = 0; i < part.Letters.Value; i++) text.Append(set[(int)random.Below((uint)set.Length)]);
                }
                else
                {
                    if (part.RowBreak && rowBreak < 0) rowBreak = text.Length;
                    if (firstGap < 0) firstGap = text.Length;
                    text.Append(' ');
                }
            }
            var whole = text.ToString();
            var split = rowBreak >= 0 ? rowBreak : firstGap;
            return split < 0 ? new NumberText(whole, whole, "") : new NumberText(whole, whole.Substring(0, split), whole.Substring(split + 1));
        }
    }
}
