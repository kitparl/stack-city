"""Local filesystem only. Stage approved bytes, verify and atomically switch one site."""
import argparse
from hashlib import sha256
import os
from pathlib import Path
import re
import tarfile
import tempfile

ENTRY = r'(?:index\.html|notices\.txt|assets/[A-Za-z0-9-]+-[A-Za-z0-9_-]{8}\.(?:css|js|wasm))(?:\.br|\.gz)?'
ID = r'stack-city-[0-9a-f]{16}'


def require(test):
    if not test:
        raise ValueError('Unsafe or inconsistent release')


def check(folder):
    manifest = folder / 'SHA256SUMS'
    require(not folder.is_symlink() and not manifest.is_symlink())
    raw = manifest.read_bytes()
    require(folder.name == 'stack-city-' + sha256(raw).hexdigest()[:16])
    entries = {}
    for line in raw.decode('ascii').splitlines():
        digest, name = line.split('  ', 1)
        require(re.fullmatch(ENTRY, name) and name not in entries)
        entries[name] = digest
    require('index.html' in entries and 'notices.txt' in entries)
    require(any(name.endswith('.wasm') for name in entries))
    for name in entries:
        base = re.sub(r'\.(?:br|gz)$', '', name)
        require(all(base + suffix in entries for suffix in ['', '.br', '.gz']))
    require(not (folder / 'assets').is_symlink())
    require({p.relative_to(folder).as_posix() for p in folder.rglob('*')} ==
            set(entries) | {'assets', 'SHA256SUMS'})
    for name, digest in entries.items():
        f = folder / name
        require(not f.is_symlink() and f.is_file() and sha256(f.read_bytes()).hexdigest() == digest)
    return entries


def stage(root, archive, digest):
    name = archive.name.removesuffix('.tar.gz')
    require(re.fullmatch(ID, name) and archive.name == name + '.tar.gz')
    require(not archive.is_symlink() and archive.stat().st_size < 32_000_000)
    require(sha256(archive.read_bytes()).hexdigest() == digest)
    releases = root / 'releases'
    require(not releases.is_symlink())
    releases.mkdir(exist_ok=True)
    dest = releases / name
    require(not dest.exists() and not dest.is_symlink())
    with tempfile.TemporaryDirectory(dir=releases) as tmp:
        folder = Path(tmp) / name
        (folder / 'assets').mkdir(parents=True)
        size = 0
        with tarfile.open(archive, 'r:gz') as tar:
            for i, m in enumerate(tar):
                size += m.size
                require(i < 256 and size <= 64_000_000 and m.isfile())
                require(m.name == 'SHA256SUMS' or re.fullmatch(ENTRY, m.name))
                with (folder / m.name).open('xb') as f:
                    f.write(tar.extractfile(m).read())
        check(folder)
        folder.rename(dest)
    return name


def switch(root, name):
    require(re.fullmatch(ID, name) and not (root / 'releases').is_symlink())
    folder = root / 'releases' / name
    entries = check(folder)
    current = root / 'current'
    require(current.is_symlink() or not current.exists())
    # Append immutable assets before switching HTML. Old tabs can still lazy-load.
    assets = root / 'shared' / 'assets'
    require(not assets.is_symlink() and not assets.parent.is_symlink())
    assets.mkdir(parents=True, exist_ok=True)
    for path, digest in entries.items():
        if path.startswith('assets/'):
            target = root / 'shared' / path
            require(not target.is_symlink())
            if not target.exists():
                os.link(folder / path, target)
            require(sha256(target.read_bytes()).hexdigest() == digest)
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        link = Path(tmp) / 'next'
        link.symlink_to('releases/' + name)
        os.replace(link, current)
    return name


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('root', type=Path)
    cmd = parser.add_subparsers(dest='op', required=True)
    add = cmd.add_parser('stage')
    add.add_argument('archive', type=Path)
    add.add_argument('sha256')
    cmd.add_parser('switch').add_argument('release')
    args = parser.parse_args()
    require(args.root.is_dir() and not args.root.is_symlink())
    if args.op == 'stage':
        print(stage(args.root, args.archive, args.sha256))
    else:
        print(switch(args.root, args.release))
