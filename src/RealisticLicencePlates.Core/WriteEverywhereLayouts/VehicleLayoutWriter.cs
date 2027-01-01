using System;
using System.Xml.Linq;

namespace RealisticLicencePlates.Core.WriteEverywhereLayouts
{
    /// <summary>
    /// Writes the WE layout of a vehicle. It names no plate: WE asks <see cref="WriteEverywhereNames.TemplateNamesClass"/> for the
    /// template of each vehicle, so another country needs no new layouts.
    /// </summary>
    public static class VehicleLayoutWriter
    {
        public const string Extension = ".wedefault.xml";
        private const double Clearance = 0.006;   // m, in front of the model's own plate

        public static XElement Write(VehiclePosition vehicle)
        {
            var layout = new XElement("WELayout");
            if (vehicle.Front != null) layout.Add(Plate(vehicle, vehicle.Front, true));
            if (vehicle.Rear != null) layout.Add(Plate(vehicle, vehicle.Rear, false));
            return layout;
        }

        private static XElement Plate(VehiclePosition vehicle, PlatePosition plate, bool front)
        {
            var tilt = plate.TiltUpDegrees * Math.PI / 180;
            var turn = plate.TurnRightDegrees * Math.PI / 180;
            var x = plate.Position[0] + Clearance * Math.Cos(tilt) * Math.Sin(turn);
            var y = plate.Position[1] + Clearance * Math.Sin(tilt);
            var z = plate.Position[2] + Clearance * Math.Cos(tilt) * Math.Cos(turn) * (front ? 1 : -1);
            return new XElement("children",
                new XElement("self", new XAttribute("itemName", front ? "Front plate" : "Rear plate"),
                    LayoutXml.Transform(
                        LayoutXml.Vector("offsetPosition", x, y, z, "0.0000"),
                        // Unity: a positive x rotation turns the plate's front down, so the sign is reversed.
                        // A positive y rotation turns a front plate to the vehicle's right, but a rear plate to its left.
                        LayoutXml.Vector("offsetRotation", -plate.TiltUpDegrees, front ? plate.TurnRightDegrees : 180 - plate.TurnRightDegrees, 0),
                        LayoutXml.Vector("scale", 1, 1, 1)),
                    new XElement("layoutMesh",
                        new XElement("layout", new XAttribute("formulae",
                            LayoutXml.Formula(WriteEverywhereNames.TemplateNamesClass, vehicle.SlotOf(front).ToString()))))));
        }
    }
}
