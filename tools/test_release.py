"""Offline, synthetic release tests. Do not read any private input."""
import io
from pathlib import Path
import tarfile
import tempfile
import unittest
from tools.release import digest, public, ROOT, scan

from deploy.site import stage, switch


def sample(text, names=None):
    base = {'index.html': text, 'notices.txt': b'license',
            'assets/sql-12345678.wasm': b'wasm', 'assets/main-'+digest(text)[:8]+'.js': text}
    entries = {k+ext: data for k, data in base.items() for ext in ['', '.gz', '.br']}
    manifest = ''.join(f'{digest(data)}  {name}\n' for name,data in entries.items()).encode()
    entries['SHA256SUMS'] = manifest
    if names:
        entries.update(names)
    out = io.BytesIO()
    with tarfile.open(fileobj=out, mode='w:gz') as tar:
        for name, data in entries.items():
            info = tarfile.TarInfo(name)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
    return 'stack-city-'+digest(manifest)[:16], out.getvalue()


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def add(self, text, extra=None, sha=None):
        label, data = sample(text, extra)
        archive = self.root / (label+'.tar.gz')
        archive.write_bytes(data)
        return stage(self.root, archive, sha or digest(data))

    def test_exclusions(self):
        for data in [b'%PDF-1.7', b'private-books', b'.private-research', b'file.PdF',
                     b'sourceMappingURL', b'/Users/sample', b'/home/example', b'.env.local',
                     b'R1_CANARY', b'apiKey="1234567890xyz"', b'-----BEGIN PRIVATE KEY-----']:
            with self.assertRaises(ValueError):
                scan(data)

    def test_reject_extra_files_and_links(self):
        for name in ['.env', 'foo.pdf', 'archive.tar', 'entry.map', 'extra.txt', 'assets/other-12345678.js']:
            path = self.root / name
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(b'public')
            with self.assertRaisesRegex(ValueError, 'Unexpected'):
                public(self.root)
            path.unlink()
        (self.root/'entry').symlink_to('not-a-file')
        with self.assertRaisesRegex(ValueError, 'Linked'):
            public(self.root)

    def test_refuse_bad_archive(self):
        for name in ['../foo', '/file', 'private.pdf', 'assets/code.js.map', '.git/config']:
            with self.assertRaises(ValueError):
                self.add(b'a', {name:b'x'})
        with self.assertRaises(ValueError):
            self.add(b'b', sha='0'*64)
        with self.assertRaises(ValueError):
            self.add(b'c', {'index.html':b'changed'})
        self.assertFalse((self.root/'current').exists())

    def test_switch_and_rollback(self):
        a,b = self.add(b'previous'),self.add(b'next')
        for label, text in [(a,b'previous'),(b,b'next'),(a,b'previous')]:
            switch(self.root,label)
            self.assertEqual((self.root/'current/index.html').read_bytes(),text)
        self.assertEqual(len(list((self.root/'shared/assets').glob('*.js'))),2)
        (self.root/'releases'/b/'index.html').write_bytes(b'tamper')
        with self.assertRaises(ValueError):
            switch(self.root,b)
        self.assertEqual((self.root/'current/index.html').read_bytes(),b'previous')
