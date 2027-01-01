using System;
using System.Collections.Generic;
using Newtonsoft.Json;

namespace RealisticLicencePlates.Core.Countries
{
    /// <summary>One text, or one text per language. English is required if there are several.</summary>
    [JsonConverter(typeof(Converter))]
    public sealed class LocalizedText
    {
        private const string Fallback = "en";
        private readonly Dictionary<string, string> m_texts;

        public LocalizedText(Dictionary<string, string> texts) => m_texts = texts;

        /// <param name="locale">Language of the game, e.g. "pl-PL".</param>
        public string For(string locale)
        {
            if (locale != null)
            {
                if (m_texts.TryGetValue(locale, out var exact)) return exact;
                if (m_texts.TryGetValue(locale.Split('-')[0], out var language)) return language;
            }
            return m_texts[Fallback];
        }

        private sealed class Converter : JsonConverter
        {
            public override bool CanWrite => false;

            public override bool CanConvert(Type type) => type == typeof(LocalizedText);

            public override object ReadJson(JsonReader reader, Type type, object existing, JsonSerializer serializer)
            {
                var texts = reader.TokenType == JsonToken.String
                    ? new Dictionary<string, string> { [Fallback] = (string)reader.Value }
                    : serializer.Deserialize<Dictionary<string, string>>(reader);
                if (texts == null || !texts.TryGetValue(Fallback, out var english) || string.IsNullOrWhiteSpace(english))
                    throw new JsonSerializationException($"Text without an English version (\"{Fallback}\"). Path '{reader.Path}'.");
                return new LocalizedText(texts);
            }

            public override void WriteJson(JsonWriter writer, object value, JsonSerializer serializer) => throw new NotSupportedException();
        }
    }
}
