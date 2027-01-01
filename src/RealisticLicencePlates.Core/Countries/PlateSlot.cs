using System.Runtime.Serialization;
using Newtonsoft.Json;
using Newtonsoft.Json.Converters;

namespace RealisticLicencePlates.Core.Countries
{
    /// <summary>A kind of place on a vehicle. The country decides what plate goes there.</summary>
    public enum PlateSlot { Front, Rear, NarrowFront, NarrowRear, Motorcycle }

    /// <summary>Decides which number patterns a vehicle uses; front and rear share it and so show the same number.</summary>
    [JsonConverter(typeof(StringEnumConverter))]
    public enum VehicleKind
    {
        [EnumMember(Value = "standard")] Standard,
        [EnumMember(Value = "narrow")] Narrow,
        [EnumMember(Value = "motorcycle")] Motorcycle,
    }

    /// <summary>What a text field on a plate shows.</summary>
    [JsonConverter(typeof(StringEnumConverter))]
    public enum ShownText
    {
        [EnumMember(Value = "number")] Number,
        [EnumMember(Value = "row1")] Row1,
        [EnumMember(Value = "row2")] Row2,
    }
}
