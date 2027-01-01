using System;
using System.Collections.Generic;
using System.IO;

namespace RealisticLicencePlates.Core.Countries
{
    /// <summary>Tells which characters a TrueType font has. Reads only the tables needed for that.</summary>
    internal sealed class TrueTypeCharacterReader
    {
        private readonly byte[] m_data;
        private readonly Dictionary<string, int> m_tables = new Dictionary<string, int>();
        private readonly int m_map;
        private readonly int m_format;

        /// <exception cref="InvalidDataException">The font is damaged or of an unknown kind.</exception>
        public TrueTypeCharacterReader(byte[] data)
        {
            m_data = data;
            for (int i = 0, count = U16(4); i < count; i++)
            {
                var at = 12 + 16 * i;
                var name = new string(new[] { (char)U8(at), (char)U8(at + 1), (char)U8(at + 2), (char)U8(at + 3) });
                m_tables[name] = Offset(at + 8);
            }
            var cmap = Table("cmap");
            for (int i = 0, count = U16(cmap + 2); i < count; i++)
            {
                var platform = U16(cmap + 4 + 8 * i);
                var encoding = U16(cmap + 6 + 8 * i);
                if (platform == 0 || platform == 3 && (encoding == 1 || encoding == 10)) m_map = cmap + Offset(cmap + 8 + 8 * i);
            }
            if (m_map == 0) throw new InvalidDataException("no Unicode character table");
            m_format = U16(m_map);
            if (m_format != 0 && m_format != 4 && m_format != 6 && m_format != 12) throw new InvalidDataException($"character table of the unknown format {m_format}");
        }

        public bool Has(int character) => Glyph(character) != 0;

        /// <summary>Is there a shape, not only an empty place as for a space?</summary>
        public bool HasShape(int character)
        {
            var glyph = Glyph(character);
            if (glyph == 0) return false;
            var loca = Table("loca");
            var isLong = U16(Table("head") + 50) != 0;
            return isLong ? Offset(loca + 4 * glyph) != Offset(loca + 4 * glyph + 4) : U16(loca + 2 * glyph) != U16(loca + 2 * glyph + 2);
        }

        private int Glyph(int character)
        {
            switch (m_format)
            {
                case 0: return character < 256 ? U8(m_map + 6 + character) : 0;
                case 6:
                    var index = character - U16(m_map + 6);
                    return index >= 0 && index < U16(m_map + 8) ? U16(m_map + 10 + 2 * index) : 0;
                case 4: return GlyphOfFormat4(character);
                default:
                    for (int i = 0, count = Offset(m_map + 12); i < count; i++)
                    {
                        var group = m_map + 16 + 12 * i;
                        if (character >= Offset(group) && character <= Offset(group + 4)) return Offset(group + 8) + character - Offset(group);
                    }
                    return 0;
            }
        }

        private int GlyphOfFormat4(int character)
        {
            if (character > 0xFFFF) return 0;
            var size = U16(m_map + 6);   // two bytes per segment
            for (var i = 0; i < size; i += 2)
            {
                if (character > U16(m_map + 14 + i)) continue;
                var start = U16(m_map + 16 + size + i);
                if (character < start) return 0;
                var delta = U16(m_map + 16 + 2 * size + i);
                var rangeAt = m_map + 16 + 3 * size + i;
                var range = U16(rangeAt);
                if (range == 0) return (character + delta) & 0xFFFF;
                var glyph = U16(rangeAt + range + 2 * (character - start));
                return glyph == 0 ? 0 : (glyph + delta) & 0xFFFF;
            }
            return 0;
        }

        private int Table(string name) => m_tables.TryGetValue(name, out var at) ? at : throw new InvalidDataException($"table \"{name}\" missing");

        private int U8(int at) => at >= 0 && at < m_data.Length ? m_data[at] : throw new InvalidDataException("the file ends too early");

        private int U16(int at) => (U8(at) << 8) | U8(at + 1);

        private int Offset(int at)
        {
            var value = ((long)U16(at) << 16) | (uint)U16(at + 2);
            return value <= int.MaxValue / 4 ? (int)value : throw new InvalidDataException("damaged table");
        }
    }
}
