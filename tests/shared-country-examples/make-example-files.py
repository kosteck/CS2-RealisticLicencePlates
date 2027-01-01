"""Makes the files in files/ that examples put into a country: broken fonts and pictures.

    python tests/shared-country-examples/make-example-files.py

Contract: specs/003-country-editor-page/contracts/shared-country-examples-v1.md
"""
import struct
import zlib
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
FONT = ROOT / "countries" / "PL" / "fonts" / "PolishLicencePlate.ttf"


def font_without_character(data, character):
    """Lets the character table (format 4) lead the character to the missing glyph."""
    d = bytearray(data)
    u16 = lambda at: struct.unpack_from(">H", d, at)[0]
    u32 = lambda at: struct.unpack_from(">I", d, at)[0]
    cmap = next(u32(at + 8) for at in range(12, 12 + 16 * u16(4), 16) if d[at:at + 4] == b"cmap")
    for table in {cmap + u32(cmap + 8 + 8 * i) for i in range(u16(cmap + 2))}:
        if u16(table) != 4:
            continue
        size = u16(table + 6)
        segment = next(i for i in range(0, size, 2) if u16(table + 14 + i) >= character)
        start = u16(table + 16 + size + segment)
        assert start <= character
        delta_at = table + 16 + 2 * size + segment
        range_at = table + 16 + 3 * size + segment
        if u16(range_at):
            struct.pack_into(">H", d, range_at + u16(range_at) + 2 * (character - start), 0)
        else:
            struct.pack_into(">H", d, delta_at, (0x10000 - character) & 0xFFFF)   # shifts the whole segment
    return bytes(d)


def png(width, height, rows=None):
    chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    pixels = zlib.compress(b"".join(b"\0" + b"\xff" * width for _ in range(rows if rows is not None else height)), 9)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 0, 0, 0, 0)) + chunk(b"IDAT", pixels) + chunk(b"IEND", b"")


def main():
    folder = HERE / "files"
    folder.mkdir(exist_ok=True)
    (folder / "font-without-small-j.ttf").write_bytes(font_without_character(FONT.read_bytes(), ord("j")))
    (folder / "font-with-opentype-outlines-header.ttf").write_bytes(b"OTTO" + FONT.read_bytes()[4:])
    (folder / "white-52x11.png").write_bytes(png(52, 11))
    (folder / "white-2046x1.png").write_bytes(png(2046, 1))
    (folder / "white-2047x1.png").write_bytes(png(2047, 1))


if __name__ == "__main__":
    main()
