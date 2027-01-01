using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using RealisticLicencePlates.Core.Countries;
using RealisticLicencePlates.Core.WriteEverywhereLayouts;
using Xunit;

namespace RealisticLicencePlates.Core.Tests
{
    public sealed class GeneratedImageFolderTests : IDisposable
    {
        private readonly string m_folder = Directory.CreateTempSubdirectory("cs2-licence-plates-images-test-").FullName;
        private readonly CountryCopy m_copy = new CountryCopy("GB");

        public void Dispose()
        {
            m_copy.Dispose();
            Directory.Delete(m_folder, true);
        }

        private readonly List<string> m_warnings = new List<string>();

        private Country Read() => CountryReader.Read(m_copy.Folder).Country;

        private string[] Write() => GeneratedImageFolder.Write(m_folder, new[] { Read() }, m_warnings.Add)["GB"];

        private string Mask => m_copy.File_("images/GbFrontWhite_MaskMap.png");

        private string Background => m_copy.File_("images/GbFrontWhite.png");

        /// <summary>Same length, other content: WE alone would not notice this.</summary>
        private static void ChangeLastByte(string file)
        {
            var bytes = File.ReadAllBytes(file);
            bytes[bytes.Length - 1] ^= 1;
            File.WriteAllBytes(file, bytes);
        }

        [Fact]
        public void Copies_every_background_with_its_mask()
        {
            var country = Read();
            var backgrounds = Write();
            Assert.Equal(country.Designs.Values.Select(d => Path.GetFileName(d.Background)).Distinct().OrderBy(n => n), backgrounds.Select(Path.GetFileName).OrderBy(n => n));
            foreach (var design in country.Designs.Values)
            {
                var copy = backgrounds.Single(b => Path.GetFileName(b) == Path.GetFileName(design.Background));
                Assert.Equal(File.ReadAllBytes(m_copy.File_(design.Background)), File.ReadAllBytes(copy));
                Assert.Equal(File.ReadAllBytes(m_copy.File_(design.Mask)), File.ReadAllBytes(copy.Replace(".png", "_MaskMap.png")));
            }
        }

        [Fact]
        public void Unchanged_images_keep_their_paths()
        {
            var before = Write();
            m_copy.Replace("\"formatVersion\": 1", "\"formatVersion\":  1");
            Assert.Equal(before, Write());
        }

        [Fact]
        public void A_background_of_the_same_length_gets_another_path()
        {
            var before = Write();
            ChangeLastByte(Background);
            Assert.Empty(before.Intersect(Write()));
        }

        [Fact]
        public void A_mask_alone_gives_other_paths_too()
        {
            var before = Write();
            ChangeLastByte(Mask);
            Assert.Empty(before.Intersect(Write()));
        }

        [Fact]
        public void Images_no_longer_needed_are_removed()
        {
            Write();
            ChangeLastByte(Background);
            Write();
            Assert.Single(Directory.GetDirectories(m_folder));
            GeneratedImageFolder.Write(m_folder, new Country[0], m_warnings.Add);
            Assert.Empty(Directory.GetDirectories(m_folder));
            Assert.Empty(m_warnings);
        }

        /// <summary>A virus scanner, for example, may hold a file while the game starts.</summary>
        [Fact]
        public void A_copy_held_by_another_program_does_not_matter()
        {
            var before = Write();
            using (new FileStream(before[0], FileMode.Open, FileAccess.Read, FileShare.None)) Assert.Equal(before, Write());
            Assert.Empty(m_warnings);
        }

        [Fact]
        public void A_copy_broken_off_half_way_is_made_again()
        {
            var copy = Write().Single(b => Path.GetFileName(b) == Path.GetFileName(Background));
            File.WriteAllBytes(copy, new byte[10]);
            Write();
            Assert.Equal(File.ReadAllBytes(Background), File.ReadAllBytes(copy));
        }

        [Fact]
        public void An_old_folder_that_cannot_be_deleted_gives_a_warning_and_goes_the_next_time()
        {
            var old = Write();
            ChangeLastByte(Background);
            string[] now;
            using (new FileStream(old[0], FileMode.Open, FileAccess.Read, FileShare.None)) now = Write();
            Assert.Contains(Path.GetDirectoryName(Path.GetDirectoryName(old[0])), Assert.Single(m_warnings));
            Assert.All(now, b => Assert.True(File.Exists(b)));
            Write();
            Assert.Single(Directory.GetDirectories(m_folder));
            Assert.Single(m_warnings);
        }
    }
}
