using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json;

namespace RealisticLicencePlates.Core.Countries
{
    /// <summary>One country folder, read from country.json. Format: contracts/country-format-v1.md of specification 001.</summary>
    [JsonObject(MissingMemberHandling = MissingMemberHandling.Error)]
    public sealed class Country
    {
        public const int SupportedFormatVersion = 1;

        /// <summary>Lets editors find the JSON Schema; the mod does not use it.</summary>
        [JsonProperty("$schema")] public string Schema;
        [JsonProperty("formatVersion", Required = Required.Always)] public int FormatVersion;
        [JsonProperty("code", Required = Required.Always)] public string Code;
        [JsonProperty("name", Required = Required.Always)] public LocalizedText Name;
        [JsonProperty("fonts", Required = Required.Always)] public Dictionary<string, PlateFont> Fonts;
        [JsonProperty("designs", Required = Required.Always)] public Dictionary<string, PlateDesign> Designs;
        [JsonProperty("slots", Required = Required.Always)] public Dictionary<PlateSlot, string> Slots;
        [JsonProperty("codeLists")] public Dictionary<string, CodeList> CodeLists = new Dictionary<string, CodeList>();
        [JsonProperty("homeRegion")] public HomeRegion HomeRegion;
        [JsonProperty("numbers", Required = Required.Always)] public Dictionary<VehicleKind, List<NumberPattern>> Numbers;
        [JsonProperty("letters")] public string Letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
        [JsonProperty("forbidden")] public List<string> Forbidden = new List<string>();

        /// <summary>Full path of the country folder; not part of the file.</summary>
        [JsonIgnore] public string Folder;
    }

    [JsonObject(MissingMemberHandling = MissingMemberHandling.Error)]
    public sealed class PlateFont
    {
        [JsonProperty("file", Required = Required.Always)] public string File;
        /// <summary>Height of the capitals divided by the height of the small "j", both above the baseline.</summary>
        [JsonProperty("capitalToJ", Required = Required.Always)] public double CapitalToJ;
    }

    /// <summary>Look of one plate, sizes in mm.</summary>
    [JsonObject(MissingMemberHandling = MissingMemberHandling.Error)]
    public sealed class PlateDesign
    {
        [JsonProperty("width", Required = Required.Always)] public double Width;
        [JsonProperty("height", Required = Required.Always)] public double Height;
        [JsonProperty("background", Required = Required.Always)] public string Background;
        [JsonProperty("mask")] public string Mask;
        [JsonProperty("texts", Required = Required.Always)] public List<PlateText> Texts;
    }

    /// <summary>One text field, in mm from the top left corner of the plate.</summary>
    [JsonObject(MissingMemberHandling = MissingMemberHandling.Error)]
    public sealed class PlateText
    {
        [JsonProperty("show", Required = Required.Always)] public ShownText Show;
        [JsonProperty("font", Required = Required.Always)] public string Font;
        [JsonProperty("left", Required = Required.Always)] public double Left;
        [JsonProperty("right", Required = Required.Always)] public double Right;
        [JsonProperty("middle", Required = Required.Always)] public double Middle;
        [JsonProperty("capitalHeight", Required = Required.Always)] public double CapitalHeight;
        [JsonProperty("colour", Required = Required.Always)] public string Colour;
    }

    [JsonObject(MissingMemberHandling = MissingMemberHandling.Error)]
    public sealed class CodeList
    {
        [JsonProperty("file", Required = Required.Always)] public string File;

        /// <summary>Content of the file.</summary>
        [JsonIgnore] public IReadOnlyList<CodeEntry> Entries;
    }

    [JsonObject(MissingMemberHandling = MissingMemberHandling.Error)]
    public sealed class HomeRegion
    {
        [JsonProperty("list", Required = Required.Always)] public string List;
        [JsonProperty("label", Required = Required.Always)] public LocalizedText Label;
        [JsonProperty("default", Required = Required.Always)] public string Default;
        [JsonProperty("share", Required = Required.Always)] public double Share;
    }

    [JsonObject(MissingMemberHandling = MissingMemberHandling.Error)]
    public sealed class NumberPattern
    {
        [JsonProperty("weight")] public double Weight = 1;
        [JsonProperty("codeLength")] public List<int> CodeLength;
        /// <summary>Short form, e.g. "{districts} 99LL"; the reader turns it into <see cref="Parts"/>.</summary>
        [JsonProperty("pattern")] public string Short;
        [JsonProperty("parts")] public List<PatternPart> Parts;

        /// <summary>The code list this pattern uses, or null.</summary>
        [JsonIgnore] public string CodeListName => Parts.FirstOrDefault(p => p.Code != null)?.Code;

        public bool Allows(string code) => CodeLength == null || code != null && CodeLength.Contains(code.Length);
    }

    /// <summary>One part of a pattern. Exactly one kind of part is set.</summary>
    [JsonObject(MissingMemberHandling = MissingMemberHandling.Error)]
    public sealed class PatternPart
    {
        [JsonProperty("text")] public string Text;
        [JsonProperty("digits")] public int? Digits;
        [JsonProperty("allowZero")] public bool AllowZero;
        [JsonProperty("from")] public int? From;
        [JsonProperty("to")] public int? To;
        [JsonProperty("letters")] public int? Letters;
        [JsonProperty("set")] public string Set;
        [JsonProperty("code")] public string Code;
        [JsonProperty("value")] public string Value;
        [JsonProperty("gap")] public bool Gap;
        [JsonProperty("rowBreak")] public bool RowBreak;
    }
}
