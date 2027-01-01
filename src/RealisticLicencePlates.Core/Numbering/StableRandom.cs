using System.Collections.Generic;
using System.Text;

namespace RealisticLicencePlates.Core.Numbering
{
    /// <summary>
    /// A series of random values that is the same on every computer and in every version
    /// (specification 001, contracts/numbering-algorithm-v1.md). A change here changes the numbers in all cities.
    /// </summary>
    public struct StableRandom
    {
        private const ulong Golden = 0x9E3779B97F4A7C15UL;
        private ulong m_state;

        public StableRandom(ulong hash, ushort seed) => m_state = hash ^ unchecked(seed * Golden);

        /// <summary>FNV-1a, 64 bit, of the UTF-8 text.</summary>
        public static ulong Hash(string text)
        {
            var hash = 0xCBF29CE484222325UL;
            foreach (var b in Encoding.UTF8.GetBytes(text)) hash = unchecked((hash ^ b) * 0x100000001B3UL);
            return hash;
        }

        /// <summary>SplitMix64, upper half.</summary>
        public uint Next()
        {
            unchecked
            {
                m_state += Golden;
                var z = m_state;
                z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL;
                z = (z ^ (z >> 27)) * 0x94D049BB133111EBUL;
                return (uint)((z ^ (z >> 31)) >> 32);
            }
        }

        /// <summary>0 to count - 1.</summary>
        public uint Below(uint count) => (uint)(((ulong)Next() * count) >> 32);

        /// <summary>Position in a list of weights greater than 0.</summary>
        public int Weighted(IReadOnlyList<double> weights)
        {
            var sum = 0.0;
            for (var i = 0; i < weights.Count; i++) sum += weights[i];
            var point = Next() / 4294967296.0 * sum;
            sum = 0;
            for (var i = 0; i < weights.Count - 1; i++)
            {
                sum += weights[i];
                if (point < sum) return i;
            }
            return weights.Count - 1;
        }
    }
}
