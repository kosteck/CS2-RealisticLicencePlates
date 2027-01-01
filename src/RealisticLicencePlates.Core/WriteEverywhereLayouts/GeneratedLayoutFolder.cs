using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Xml.Linq;
using RealisticLicencePlates.Core.Countries;

namespace RealisticLicencePlates.Core.WriteEverywhereLayouts
{
    /// <summary>
    /// Writes all layouts into the one folder WE reads from this mod. WE knows one folder per mod and stops at the first file it
    /// cannot read, so the files are made here from checked data and never taken from a country folder.
    /// </summary>
    public static class GeneratedLayoutFolder
    {
        /// <returns>True if a vehicle layout is new, changed or gone. Plate templates do not count: WE reads them separately.</returns>
        public static bool Write(string folder, IEnumerable<VehiclePosition> vehicles, IEnumerable<Country> countries)
        {
            var files = new Dictionary<string, XElement>();
            foreach (var vehicle in vehicles) files.Add(vehicle.Prefab + VehicleLayoutWriter.Extension, VehicleLayoutWriter.Write(vehicle));
            foreach (var country in countries)
                foreach (var slot in country.Slots)
                    files.Add(WriteEverywhereNames.Template(country.Code, slot.Key) + PlateTemplateWriter.Extension,
                        PlateTemplateWriter.Write(country, country.Designs[slot.Value]));

            Directory.CreateDirectory(folder);
            var hasOtherVehicles = false;
            foreach (var old in Directory.GetFiles(folder).Where(IsLayout).Where(f => !files.ContainsKey(Path.GetFileName(f))))
            {
                File.Delete(old);
                hasOtherVehicles |= old.EndsWith(VehicleLayoutWriter.Extension);
            }
            foreach (var file in files)
                if (Save(Path.Combine(folder, file.Key), file.Value)) hasOtherVehicles |= file.Key.EndsWith(VehicleLayoutWriter.Extension);
            return hasOtherVehicles;
        }

        /// <summary>
        /// After <see cref="Write"/>, when other vehicles are to have a layout but no position has changed: takes away and adds only what differs.
        /// </summary>
        public static void SetVehicles(string folder, IEnumerable<VehiclePosition> vehicles)
        {
            var wanted = vehicles.ToDictionary(v => v.Prefab + VehicleLayoutWriter.Extension);
            var there = new HashSet<string>(Directory.GetFiles(folder).Select(Path.GetFileName).Where(f => f.EndsWith(VehicleLayoutWriter.Extension)));
            foreach (var old in there.Where(f => !wanted.ContainsKey(f))) File.Delete(Path.Combine(folder, old));
            foreach (var vehicle in wanted.Where(v => !there.Contains(v.Key))) Save(Path.Combine(folder, vehicle.Key), VehicleLayoutWriter.Write(vehicle.Value));
        }

        /// <returns>False if the file is there already with the same content.</returns>
        private static bool Save(string path, XElement layout)
        {
            var text = layout.ToString().Replace("\r\n", "\n") + "\n";
            if (File.Exists(path) && File.ReadAllText(path) == text) return false;
            File.WriteAllText(path, text, new UTF8Encoding(false));
            return true;
        }

        private static bool IsLayout(string file) => file.EndsWith(VehicleLayoutWriter.Extension) || file.EndsWith(PlateTemplateWriter.Extension);
    }
}
