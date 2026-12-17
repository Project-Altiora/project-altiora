"""Uploaded pictures: real type from the bytes, size limits, and camera data removed."""
import io
import unittest

from tests.helpers import fixture
from altiora import images as I

try:
    from PIL import Image  # only used, when present, to prove the cleaned file still opens
except ImportError:
    Image = None

SECRETS = (b'Secret', b'Exif\x00', b'<x:xmpmeta')


class Clean(unittest.TestCase):
    def check_clean(self, name, kind, side):
        k, w, h, out = I.inspect_and_clean(fixture(name), 400_000, min_side=side, max_side=side, square=True)
        self.assertEqual((k, w, h), (kind, side, side))
        for s in SECRETS:
            self.assertNotIn(s, out, '%s still holds %r' % (name, s))
        if Image:
            im = Image.open(io.BytesIO(out))
            im.load()
            self.assertEqual(im.size, (side, side))
        return out

    def test_webp_loses_exif_and_xmp(self):
        self.assertIn(b'Secret', fixture('avatar-512-exif.webp'))
        out = self.check_clean('avatar-512-exif.webp', 'webp', 512)
        self.assertEqual(out[:4], b'RIFF')

    def test_jpeg_loses_exif_and_comments(self):
        self.assertIn(b'Secret', fixture('avatar-128-exif.jpg'))
        self.check_clean('avatar-128-exif.jpg', 'jpeg', 128)

    def test_png_loses_text_and_exif(self):
        self.assertIn(b'Secret', fixture('avatar-128-text.png'))
        self.check_clean('avatar-128-text.png', 'png', 128)

    def test_cleaning_twice_changes_nothing(self):
        once = I.inspect_and_clean(fixture('avatar-128-exif.webp'), 400_000)[3]
        self.assertEqual(once, I.inspect_and_clean(once, 400_000)[3])


class Refuse(unittest.TestCase):
    def refused(self, data, **kw):
        args = dict(max_bytes=400_000)
        args.update(kw)
        with self.assertRaises(I.ImageError) as e:
            I.inspect_and_clean(data, **args)
        return str(e.exception)

    def test_not_a_picture(self):
        self.assertIn('only WebP, PNG and JPEG', self.refused(b'GIF89a' + b'\x00' * 50))
        self.assertIn('only WebP, PNG and JPEG', self.refused(b'<svg xmlns="http://www.w3.org/2000/svg"></svg>'))

    def test_a_file_that_only_claims_to_be_png(self):
        self.refused(fixture('not-an-image.png'))

    def test_too_large(self):
        self.assertIn('too large', self.refused(fixture('avatar-512-exif.webp'), max_bytes=1000))

    def test_wrong_shape_and_size(self):
        self.assertIn('square', self.refused(fixture('wide.png'), min_side=64, square=True))
        self.assertIn('between', self.refused(fixture('avatar-128-exif.webp'), min_side=512, max_side=512))

    def test_animation_is_refused(self):
        self.refused(fixture('animated.webp'))

    def test_empty(self):
        self.assertIn('empty', self.refused(b''))


if __name__ == '__main__':
    unittest.main()
