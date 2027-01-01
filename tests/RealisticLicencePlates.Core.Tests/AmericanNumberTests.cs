using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.Numbering;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public class AmericanNumberTests
    {
        private static Country State(string code) => CountryReader.Read(RepositoryFiles.Path("countries", code)).Country;

        private static IEnumerable<ushort> AllSeeds => Enumerable.Range(0, ushort.MaxValue + 1).Select(s => (ushort)s);

        /// <summary>
        /// The rules are written out here once more, so that a mistake in the country file shows: forms with their share in percent.
        /// Cars and narrow plates have the same forms.
        /// </summary>
        private static readonly Dictionary<string, (string Form, double Share)[]> s_cars = new()
        {
            ["US_CA"] = new[]
            {
                ("^[6-9][A-HJ-NPR-Z][A-Z][A-HJ-NPR-Z](?!000)[0-9]{3}$", 70.0),
                ("^[45][A-HJ-NPR-Z][A-Z][A-HJ-NPR-Z](?!000)[0-9]{3}$", 20.0),
                ("^[0-9]{3}[ABC][A-Z][A-HJ-NPR-Z]1$", 10.0),
            },
        };

        private static readonly Dictionary<string, (string Form, double Share)[]> s_motorcycles = new()
        {
            ["US_CA"] = new[] { ("^(1[1-9]|2[0-7])[A-HJ-NPR-Z](?!0000)[0-9]{4}$", 100.0) },
        };

        public static TheoryData<string> States => new(s_cars.Keys);

        public static TheoryData<string, VehicleKind> StatesAndKinds
        {
            get
            {
                var data = new TheoryData<string, VehicleKind>();
                foreach (var code in s_cars.Keys) foreach (var kind in Enum.GetValues<VehicleKind>()) data.Add(code, kind);
                return data;
            }
        }

        [Theory]
        [MemberData(nameof(StatesAndKinds))]
        public void Numbers_follow_the_forms_of_the_state(string code, VehicleKind kind)
        {
            var forms = (kind == VehicleKind.Motorcycle ? s_motorcycles : s_cars)[code];
            var maker = new NumberMaker(State(code));
            var numbers = AllSeeds.Select(s => maker.Make(s, "Car01", kind).Whole).ToList();
            Assert.All(numbers, n => Assert.Single(forms, f => Regex.IsMatch(n, f.Form)));
            foreach (var (form, share) in forms)
                Assert.InRange(100.0 * numbers.Count(n => Regex.IsMatch(n, form)) / numbers.Count, share - 1, share + 1);
            Assert.DoesNotContain(numbers, n => Regex.IsMatch(n, "KKK|DIE|ASS|SEX|FUC|FUK") || Regex.IsMatch(n, "(^|[^A-Z])SS([^A-Z]|$)"));
        }

        /// <summary>
        /// SC-003, counted as for Poland in <see cref="NumberMakerTests"/>: first a usual mixture of 20 models, then only motorcycles. Those
        /// come from all curated models: with one model alone, equal seeds give about 1.5 % in every country.
        /// </summary>
        [Theory]
        [MemberData(nameof(States))]
        public void Few_vehicles_share_a_number(string code)
        {
            var vehicles = RepositoryFiles.CuratedVehicles().Vehicles;
            var motorcycles = vehicles.Where(v => v.Kind == VehicleKind.Motorcycle && !v.Prefab.StartsWith("Prop_")).ToList();   // without their props
            Assert.Equal(4, motorcycles.Count);
            var mixture = vehicles.Where(v => v.Kind == VehicleKind.Standard).Take(17)
                .Concat(vehicles.Where(v => v.Kind == VehicleKind.Narrow).Take(1)).Concat(motorcycles.Take(2)).ToList();
            var maker = new NumberMaker(State(code));
            foreach (var chosen in new[] { mixture, motorcycles })
            {
                var random = new Random(1);
                var shared = 0;
                for (var run = 0; run < 100; run++)
                    shared += Enumerable.Range(0, 1000).Select(_ => chosen[random.Next(chosen.Count)])
                        .Select(v => maker.Make((ushort)random.Next(65536), v.Prefab, v.Kind).Whole)
                        .GroupBy(n => n).Where(g => g.Count() > 1).Sum(g => g.Count());
                Assert.True(shared < 0.01 * 100 * 1000, $"{shared / 1000.0} % share a number");
            }
        }
    }
}
