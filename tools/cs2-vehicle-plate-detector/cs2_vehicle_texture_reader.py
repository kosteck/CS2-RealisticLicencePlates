"""Turns the texture tiles that cs2-read-and-measure-vehicle-models.mjs exports into a picture. Pillow does the decoding.

Adapted from the skill cs2-vehicle-asset-review (same owner, copied 2026-12-29 so that this repository works on its own).
"""
import io
import struct

from PIL import Image

BORDER = 8  # px around every tile


def bc7_image(raw, side):
    """Pillow decodes BC7 only from a DDS file, so wrap the blocks in one."""
    pixel_format = struct.pack("<II4sIIIII", 32, 4, b"DX10", 0, 0, 0, 0, 0)
    header = struct.pack("<7I44x", 124, 0x81007, side, side, len(raw), 1, 1) + pixel_format + struct.pack("<5I", 0x1000, 0, 0, 0, 0)
    return Image.open(io.BytesIO(b"DDS " + header + struct.pack("<5I", 98, 3, 0, 1, 0) + raw)).convert("RGB")


def picture_of_tiles(data, tile, columns, rows):
    """RGB image from the tiles of an exported texture: row by row, each with its border, packed in BC7."""
    side = tile + 2 * BORDER
    image = Image.new("RGB", (columns * tile, rows * tile))
    for i in range(columns * rows):
        picture = bc7_image(data[i * side * side:(i + 1) * side * side], side)
        image.paste(picture.crop((BORDER, BORDER, BORDER + tile, BORDER + tile)), (i % columns * tile, i // columns * tile))
    return image
