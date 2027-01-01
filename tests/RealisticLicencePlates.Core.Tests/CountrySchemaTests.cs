using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text.RegularExpressions;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using RealisticLicencePlates.Core.Countries;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    /// <summary>The JSON Schema for editors must say the same as the program.</summary>
    public class CountrySchemaTests
    {
        private static readonly JObject s_schema = JObject.Parse(File.ReadAllText(RepositoryFiles.Path("countries", "country-format-v1.schema.json")));

        [Theory]
        [InlineData(typeof(Country), null)]
        [InlineData(typeof(PlateFont), "font")]
        [InlineData(typeof(PlateDesign), "design")]
        [InlineData(typeof(PlateText), "plateText")]
        [InlineData(typeof(CodeList), "codeList")]
        [InlineData(typeof(HomeRegion), "homeRegion")]
        [InlineData(typeof(NumberPattern), "numberPattern")]
        [InlineData(typeof(PatternPart), "patternPart")]
        public void Same_fields_as_the_program(Type type, string definition)
        {
            var schema = definition == null ? s_schema : (JObject)s_schema["definitions"][definition];
            var fields = type.GetFields().Select(f => f.GetCustomAttribute<JsonPropertyAttribute>()).Where(a => a != null).ToList();
            Assert.Equal(fields.Select(a => a.PropertyName).Order(), ((JObject)schema["properties"]).Properties().Select(p => p.Name).Order());
            Assert.Equal(fields.Where(a => a.Required == Required.Always).Select(a => a.PropertyName).Order(), (schema["required"] ?? new JArray()).Values<string>().Order());
            Assert.False((bool)schema["additionalProperties"]);
        }

        [Fact]
        public void Same_places_as_the_program() =>
            Assert.Equal(Enum.GetNames<PlateSlot>().Order(), ((JObject)s_schema["properties"]["slots"]["properties"]).Properties().Select(p => p.Name).Order());

        [Theory]
        [InlineData("countries/PL")]
        [InlineData("countries/DE")]
        [InlineData("countries/GB")]
        [InlineData("countries/UA")]
        [InlineData("countries/CHIRP")]
        [InlineData("countries/CHIRP_BAND")]
        [InlineData("countries/US_CA")]
        [InlineData("tests/countries/TEST")]
        public void Accepts_the_countries(string folder) => Assert.Empty(Mistakes(File.ReadAllText(RepositoryFiles.Path(folder, "country.json"))));

        [Theory]
        [InlineData("\"middle\": 57,", "\"midle\": 57,", "midle")]
        [InlineData("#121212", "black", "colour")]
        [InlineData("\"width\": 520", "\"width\": \"wide\"", "width")]
        [InlineData("\"NarrowRear\"", "\"Roof\"", "Roof")]
        [InlineData("{districts} 99999", "{districts} 9999X", "pattern")]
        [InlineData("\"weight\": 35,", "\"weight\": 0,", "weight")]
        [InlineData("\"share\": 0.8", "\"share\": 80", "share")]
        [InlineData("\"en\": \"Poland\",", "", "name")]
        public void Finds_a_mistake(string old, string text, string where)
        {
            var json = File.ReadAllText(RepositoryFiles.Path("countries", "PL", "country.json"));
            Assert.Contains(old, json);
            Assert.Contains(Mistakes(json.Replace(old, text)), m => m.Contains(where));
        }

        internal static List<string> Mistakes(string json) => SchemaCheck.Mistakes(json, s_schema);
    }

    internal sealed class SchemaCheck
    {
        private readonly JObject m_root;

        private SchemaCheck(JObject root) => m_root = root;

        public static List<string> Mistakes(string json, JObject schema)
        {
            var mistakes = new List<string>();
            new SchemaCheck(schema).Check(JToken.Parse(json), schema, "", mistakes);
            return mistakes;
        }

        /// <summary>Checks the part of JSON Schema that our file uses. An unknown keyword fails, so that nothing is skipped in silence.</summary>
        private void Check(JToken value, JObject schema, string path, List<string> mistakes)
        {
            foreach (var rule in schema.Properties())
            {
                var ok = true;
                switch (rule.Name)
                {
                    case "$schema": case "title": case "description": case "definitions": break;
                    case "$ref": Check(value, (JObject)m_root["definitions"][((string)rule.Value).Split('/').Last()], path, mistakes); break;
                    case "type":
                        ok = (string)rule.Value switch
                        {
                            "object" => value.Type == JTokenType.Object, "array" => value.Type == JTokenType.Array, "string" => value.Type == JTokenType.String,
                            "boolean" => value.Type == JTokenType.Boolean, "integer" => value.Type == JTokenType.Integer,
                            "number" => value.Type is JTokenType.Integer or JTokenType.Float, _ => throw new NotSupportedException(rule.ToString()),
                        };
                        break;
                    case "enum": ok = rule.Value.Any(v => JToken.DeepEquals(v, value)); break;
                    case "pattern": ok = value.Type != JTokenType.String || Regex.IsMatch((string)value, (string)rule.Value); break;
                    case "minLength": ok = value.Type != JTokenType.String || ((string)value).Length >= (int)rule.Value; break;
                    case "maxLength": ok = value.Type != JTokenType.String || ((string)value).Length <= (int)rule.Value; break;
                    case "maxItems": ok = value is not JArray || value.Count() <= (int)rule.Value; break;
                    case "minItems": ok = value is not JArray || value.Count() >= (int)rule.Value; break;
                    case "minimum": ok = !IsNumber(value) || (double)value >= (double)rule.Value; break;
                    case "maximum": ok = !IsNumber(value) || (double)value <= (double)rule.Value; break;
                    case "exclusiveMinimum": ok = !IsNumber(value) || (double)value > (double)rule.Value; break;
                    case "required": ok = value is not JObject o || rule.Value.Values<string>().All(n => o[n] != null); break;
                    case "anyOf": ok = rule.Value.Any(s => IsFine(value, (JObject)s)); break;
                    case "oneOf": ok = rule.Value.Count(s => IsFine(value, (JObject)s)) == 1; break;
                    case "items":
                        if (value is JArray items) for (var i = 0; i < items.Count; i++) Check(items[i], (JObject)rule.Value, $"{path}[{i}]", mistakes);
                        break;
                    case "properties":
                        foreach (var p in (value as JObject)?.Properties() ?? Enumerable.Empty<JProperty>())
                            if (rule.Value[p.Name] != null) Check(p.Value, (JObject)rule.Value[p.Name], $"{path}.{p.Name}", mistakes);
                        break;
                    case "propertyNames":
                        foreach (var p in (value as JObject)?.Properties() ?? Enumerable.Empty<JProperty>()) Check(p.Name, (JObject)rule.Value, $"{path}.{p.Name}", mistakes);
                        break;
                    case "additionalProperties":
                        foreach (var p in ((value as JObject)?.Properties() ?? Enumerable.Empty<JProperty>()).Where(p => schema["properties"]?[p.Name] == null))
                            if (rule.Value is JObject others) Check(p.Value, others, $"{path}.{p.Name}", mistakes);
                            else mistakes.Add($"{path}.{p.Name}: unknown");
                        break;
                    default: throw new NotSupportedException(rule.Name);
                }
                if (!ok) mistakes.Add($"{path}: {rule.Name}");
            }
        }

        private static bool IsNumber(JToken value) => value.Type is JTokenType.Integer or JTokenType.Float;

        private bool IsFine(JToken value, JObject schema)
        {
            var mistakes = new List<string>();
            Check(value, schema, "", mistakes);
            return mistakes.Count == 0;
        }
    }
}
