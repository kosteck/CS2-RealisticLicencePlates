using System;

namespace RealisticLicencePlates.Core.WriteEverywhereLayouts
{
    /// <summary>
    /// Follows WE while it reads the layout files of all mods, for the note in the options and the time in the log. WE draws nothing new meanwhile.
    /// </summary>
    public sealed class LayoutReadingWatch
    {
        public enum Change { None, Finished, TooLong }

        /// <summary>If reading fails half way, WE may count as reading until the game ends. The note must not promise plates then.</summary>
        public static readonly TimeSpan Limit = TimeSpan.FromMinutes(10);

        private TimeSpan? m_since;
        private bool m_isTooLong;

        /// <summary>Whether plates can be expected soon.</summary>
        public bool IsReading => m_since != null && !m_isTooLong;

        /// <summary>How long the current or last reading has taken.</summary>
        public TimeSpan Duration { get; private set; }

        /// <param name="isReading">What WE says at this moment.</param>
        /// <param name="now">Any clock that only goes forward.</param>
        public Change Update(bool isReading, TimeSpan now)
        {
            if (!isReading)
            {
                if (m_since == null) return Change.None;
                Duration = now - m_since.Value;
                m_since = null;
                m_isTooLong = false;
                return Change.Finished;
            }
            if (m_since == null) m_since = now;
            Duration = now - m_since.Value;
            if (m_isTooLong || Duration < Limit) return Change.None;
            m_isTooLong = true;
            return Change.TooLong;
        }
    }
}
