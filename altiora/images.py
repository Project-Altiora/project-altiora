"""Check and clean uploaded pictures without any outside library.

The browser does the heavy work: the picture editor crops, resizes and re-encodes the photo (WebP,
or JPEG where the browser cannot write WebP). The server never trusts that. It reads the file's own
bytes to learn what it really is and how big it is, refuses anything else, and removes every block
that can carry hidden information (EXIF with GPS position, XMP, ICC profiles, comments, text).
"""
import struct
import zlib

KINDS = ('webp', 'png', 'jpeg')
EXT = {'webp': 'webp', 'png': 'png', 'jpeg': 'jpg'}


class ImageError(ValueError):
    pass


def sniff(data):
    if data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        return 'webp'
    if data[:8] == b'\x89PNG\r\n\x1a\n':
        return 'png'
    if data[:3] == b'\xff\xd8\xff':
        return 'jpeg'
    return None


# ------------------------------------------------------------------ WebP

WEBP_KEEP = {b'VP8X', b'VP8 ', b'VP8L', b'ALPH'}


def _webp(data):
    size = struct.unpack('<I', data[4:8])[0]
    if size + 8 > len(data) or size < 12:
        raise ImageError('the file is cut short')
    pos, keep, w, h, vp8x = 12, [], None, None, None
    while pos + 8 <= size + 8:
        tag, ln = data[pos:pos + 4], struct.unpack('<I', data[pos + 4:pos + 8])[0]
        body = data[pos + 8:pos + 8 + ln]
        if len(body) < ln:
            raise ImageError('the file is cut short')
        nxt = pos + 8 + ln + (ln & 1)
        if tag in (b'ANIM', b'ANMF'):
            raise ImageError('moving pictures are not accepted')
        if tag == b'VP8X':
            vp8x = len(keep)
            w = 1 + int.from_bytes(body[4:7], 'little')
            h = 1 + int.from_bytes(body[7:10], 'little')
        elif tag == b'VP8 ':
            if body[3:6] != b'\x9d\x01\x2a':
                raise ImageError('the picture data is damaged')
            w0, h0 = struct.unpack('<HH', body[6:10])
            w, h = w or (w0 & 0x3fff), h or (h0 & 0x3fff)
        elif tag == b'VP8L':
            if body[:1] != b'\x2f':
                raise ImageError('the picture data is damaged')
            bits = int.from_bytes(body[1:5], 'little')
            w, h = w or (bits & 0x3fff) + 1, h or ((bits >> 14) & 0x3fff) + 1
        if tag in WEBP_KEEP:
            keep.append(data[pos:nxt])
        pos = nxt
    if not w or not h:
        raise ImageError('no picture found in the file')
    if vp8x is not None:
        c = bytearray(keep[vp8x])
        c[8] &= ~(0x20 | 0x08 | 0x04) & 0xff   # no ICC, EXIF or XMP any more
        keep[vp8x] = bytes(c)
    payload = b'WEBP' + b''.join(keep)
    return w, h, b'RIFF' + struct.pack('<I', len(payload)) + payload


# ------------------------------------------------------------------ PNG

PNG_KEEP = {b'IHDR', b'PLTE', b'IDAT', b'IEND', b'tRNS', b'sRGB', b'gAMA'}


def _png(data):
    pos, out, w, h = 8, [data[:8]], None, None
    while pos + 12 <= len(data):
        ln = struct.unpack('>I', data[pos:pos + 4])[0]
        tag = data[pos + 4:pos + 8]
        end = pos + 12 + ln
        if end > len(data):
            raise ImageError('the file is cut short')
        if zlib.crc32(data[pos + 4:pos + 8 + ln]) & 0xffffffff != struct.unpack('>I', data[pos + 8 + ln:end])[0]:
            raise ImageError('the picture data is damaged')
        if tag == b'IHDR':
            w, h = struct.unpack('>II', data[pos + 8:pos + 16])
        if tag == b'acTL':
            raise ImageError('moving pictures are not accepted')
        if tag in PNG_KEEP:
            out.append(data[pos:end])
        pos = end
        if tag == b'IEND':
            break
    if not w or not h:
        raise ImageError('no picture found in the file')
    return w, h, b''.join(out)


# ------------------------------------------------------------------ JPEG

def _jpeg(data):
    pos, out, w, h = 2, [b'\xff\xd8'], None, None
    while True:
        if pos + 2 > len(data):
            raise ImageError('the file is cut short')
        if data[pos] != 0xff:
            raise ImageError('the picture data is damaged')
        marker = data[pos + 1]
        if marker == 0xff:
            pos += 1
            continue
        if marker == 0xd9:              # the end of the picture: anything after it is not part of it
            out.append(b'\xff\xd9')
            break
        ln = struct.unpack('>H', data[pos + 2:pos + 4])[0]
        seg = data[pos:pos + 2 + ln]
        if marker in (0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf):
            h, w = struct.unpack('>HH', data[pos + 5:pos + 9])
        if marker == 0xda:              # picture data: copy it up to the next marker (ff 00 and ff d0-d7 are data)
            end = pos + 2 + ln
            while True:
                end = data.find(b'\xff', end)
                if end < 0 or end + 1 >= len(data):
                    raise ImageError('the file is cut short')
                if data[end + 1] == 0 or 0xd0 <= data[end + 1] <= 0xd7:
                    end += 2
                elif data[end + 1] == 0xff:
                    end += 1
                else:
                    break
            out.append(data[pos:end])
            pos = end
            continue
        drop = (0xe1 <= marker <= 0xef and marker != 0xee) or marker == 0xfe   # APP1-15 except Adobe, comments
        if not drop:
            out.append(seg)
        pos += 2 + ln
    if not w or not h:
        raise ImageError('no picture found in the file')
    return w, h, b''.join(out)


def inspect_and_clean(data, max_bytes, min_side=64, max_side=2048, square=False):
    """Returns (kind, width, height, cleaned bytes) or raises ImageError with a plain reason."""
    if not data:
        raise ImageError('the picture is empty')
    if len(data) > max_bytes:
        raise ImageError('the picture is too large (%d KB; the limit is %d KB)' % (len(data) // 1024, max_bytes // 1024))
    kind = sniff(data)
    if kind not in KINDS:
        raise ImageError('only WebP, PNG and JPEG pictures are accepted')
    try:
        w, h, cleaned = {'webp': _webp, 'png': _png, 'jpeg': _jpeg}[kind](data)
    except (struct.error, IndexError):
        raise ImageError('the picture data is damaged')
    if min(w, h) < min_side or max(w, h) > max_side:
        raise ImageError('the picture must be between %d and %d pixels on each side (it is %d by %d)' % (min_side, max_side, w, h))
    if square and w != h:
        raise ImageError('the picture must be square')
    return kind, w, h, cleaned
