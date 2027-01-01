using System;
using System.Globalization;
using System.Xml.Linq;

namespace RealisticLicencePlates.Core.WriteEverywhereLayouts
{
    /// <summary>Building blocks of WE layout files.</summary>
    internal static class LayoutXml
    {
        public static string Number(double value, string format = "0.######")
        {
            var text = value.ToString(format, CultureInfo.InvariantCulture);
            return text.TrimStart('-').Trim('0', '.').Length == 0 ? "0" : text;   // no "-0"
        }

        public static XElement Vector(string name, double x, double y, double z, string format = "0.######") =>
            new XElement(name, new XAttribute("x", Number(x, format)), new XAttribute("y", Number(y, format)), new XAttribute("z", Number(z, format)));

        public static XElement Transform(XElement position, XElement rotation, XElement scale) => new XElement("transform", position, rotation, scale);

        /// <summary>WE formula that calls a static method with the vehicle.</summary>
        public static string Formula(string className, string method) => $"&{className};{method}";
    }
}
