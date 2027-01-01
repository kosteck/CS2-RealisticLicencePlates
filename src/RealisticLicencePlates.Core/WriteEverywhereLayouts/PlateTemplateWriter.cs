using System.IO;
using System.Linq;
using System.Xml.Linq;
using RealisticLicencePlates.Core.Countries;

namespace RealisticLicencePlates.Core.WriteEverywhereLayouts
{
    /// <summary>Writes a plate of a country as a WE template.</summary>
    public static class PlateTemplateWriter
    {
        public const string Extension = ".welayout.xml";

        /// <summary>
        /// WE draws text 2.25 m high at scale 1, times 45 / (height of "j" above the baseline, in % of the line height).
        /// So capitals as high as "j" are 2.25 x 0.45 = 1.0125 m high.
        /// </summary>
        private const double CapitalHeightAtScale1 = 1.0125;

        /// <summary>
        /// WE decides visibility from the simulated position of a vehicle but draws it at the interpolated one, 24-40 simulation
        /// frames behind, and so hides front plates close up. It multiplies the bounds used for that decision by
        /// 2^ceil(intensity / 2): 4 makes them 4 times larger. The emissive colour is black, so nothing glows.
        /// </summary>
        private const int VisibilityEmissiveIntensity = 4;

        private const double TextInFront = 0.002;       // m, text above the background
        private const double TextWidthReserve = 0.004;  // m
        private const string VehicleIdentityUpdateGroup = "0x00001102";

        public static XElement Write(Country country, PlateDesign design)
        {
            var scale = design.Height / 1000;
            return new XElement("WELayout",
                new XElement("updateGroup", VehicleIdentityUpdateGroup),
                new XElement("self", new XAttribute("itemName", "Plate background"),
                    LayoutXml.Transform(
                        LayoutXml.Vector("offsetPosition", 0, 0, 0),
                        LayoutXml.Vector("offsetRotation", 0, 0, 0),
                        LayoutXml.Vector("scale", scale, scale, 1)),
                    new XElement("imageMesh", new XAttribute("atlas", WriteEverywhereNames.Atlas(country.Code)),
                        new XElement("image", Path.GetFileNameWithoutExtension(design.Background))),
                    Style("FFFFFFFF", 0.35)),
                design.Texts.Select(text => Text(country, design, text)));
        }

        // The text has no updateGroup: WE would freeze it after the first read, so another number would not show.
        private static XElement Text(Country country, PlateDesign design, PlateText text)
        {
            var scale = text.CapitalHeight / 1000 / (CapitalHeightAtScale1 * country.Fonts[text.Font].CapitalToJ);
            // Seen from outside, +x of the plate points left.
            var x = -((text.Left + text.Right) / 2 - design.Width / 2) / 1000;
            var y = (design.Height / 2 - text.Middle) / 1000;
            return new XElement("children",
                new XElement("self", new XAttribute("itemName", $"Plate text {text.Show}"),
                    LayoutXml.Transform(
                        LayoutXml.Vector("offsetPosition", x, y, TextInFront),
                        LayoutXml.Vector("offsetRotation", 0, 0, 0),
                        LayoutXml.Vector("scale", scale, scale, 1)),
                    new XElement("textMesh",
                        new XAttribute("fontName", WriteEverywhereNames.Font(country.Code, text.Font)),
                        new XAttribute("maxWidthMeters", LayoutXml.Number((text.Right - text.Left) / 1000 + TextWidthReserve)),
                        new XElement("text", new XAttribute("formulae",
                            LayoutXml.Formula(WriteEverywhereNames.PlateNumberClass, WriteEverywhereNames.TextFunction(text.Show))))),
                    Style(text.Colour.Substring(1).ToUpperInvariant() + "FF", 0.3)));
        }

        private static XElement Style(string colour, double smoothness) =>
            new XElement("defaultStyle",
                new XElement("color", colour),
                new XElement("emissiveColor", "000000FF"),
                new XElement("metallic", 0),
                new XElement("smoothness", LayoutXml.Number(smoothness)),
                new XElement("emissiveIntensity", VisibilityEmissiveIntensity),
                new XElement("emissiveExposureWeight", 0),
                new XElement("coatStrength", 0),
                new XElement("colorMask1", "FFFFFF"),
                new XElement("colorMask2", "FFFFFF"),
                new XElement("colorMask3", "FFFFFF"));
    }
}
