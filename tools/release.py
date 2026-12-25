"""Build a content-addressed, public-only archive. Requires Python 3.9+ and local Node."""
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import shutil
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
LICENSES = ['react', 'react-dom', 'scheduler', 'three', 'zod', '@sqlite.org/sqlite-wasm']
ASSETS = {
    'js': ['index', 'city', 'stadium', 'arena', 'stand', 'Stand', 'Editor', 'Race',
           'worker', 'sqlite3-opfs-async-proxy'],
    'css': ['index', 'Stand'],
    'wasm': ['sqlite3'],
}
EXPECTED = {(name, ext) for ext, names in ASSETS.items() for name in names}
HASHED = re.compile(r'assets/([a-zA-Z0-9-]+)-([a-zA-Z0-9_-]{8})\.(js|css|wasm)')
# Match specific signatures, never echo matching bytes or credentials.
DENY = re.compile(rb"""(?ix)
    %PDF-|\.pdf\b|private-books|\.private-research|stack-city-reference|sourceMappingURL
    |(?:/Users/|/home/|[a-z]:\\+Users\\+)|\.npmrc|\.env(?:\.|\b)
    |-----BEGIN[\w\s]*PRIVATE\sKEY-----|(?:AKIA|ASIA)[0-9A-Z]{16}
    |gh[pousr]_[a-z0-9]{30,}|github_pat_[a-z0-9_]{40,}|sk-(?:proj-)?[a-z0-9_-]{24,}
    |(?:https?|postgres(?:ql)?|mysql|mongodb)://[^/\s:"']+:[^/\s"']+@
    |(?:password|api[_-]?key|access[_-]?token|client[_-]?secret|_authToken)["']?\s*[:=]\s*["']?[\w/+.-]{10,}
    |stack-city-save["']\s*,\s*["']version["']\s*:|Page\shunt|SQL-EXTRA|DB-09|R1_CANARY
""")


def scan(data):
    # Emscripten creates this exact virtual home string inside the SQLite worker.
    if not data or DENY.search(data.replace(b'`/home/web_user`', b'""')):
        raise ValueError('Empty file or excluded material, review locally')


def files(root):
    if root.is_symlink() or not root.is_dir():
        raise ValueError('Unsafe root')
    for item in root.rglob('*'):
        if item.is_symlink() or not item.resolve().is_relative_to(root.resolve()):
            raise ValueError('Linked input')
        if item.is_dir():
            continue
        if not item.is_file() or item.stat().st_nlink != 1:
            raise ValueError('Non-regular or linked input')
        yield item.relative_to(root).as_posix(), item


def public(dist):
    found = set()
    result = {}
    for path, item in files(dist):
        if path != 'index.html':
            match = HASHED.fullmatch(path)
            if not match:
                raise ValueError('Unexpected file in build')
            kind = match.group(1), match.group(3)
            if kind not in EXPECTED or kind in found:
                raise ValueError('Unexpected or duplicate bundle')
            found.add(kind)
        data = item.read_bytes()
        scan(data)
        if path.endswith('.wasm') and not data.startswith(b'\x00asm'):
            raise ValueError('Invalid WASM')
        result[path] = data
    if found != EXPECTED or 'index.html' not in result:
        raise ValueError('Incomplete build')
    return result


def build():
    # Populate a separate clean input tree. No repository, environment files, docs or tests.
    with tempfile.TemporaryDirectory(prefix='stack-build-') as tmp:
        work = Path(tmp)
        for name in ('package.json', 'package-lock.json', 'vite.config.ts', 'tsconfig.json'):
            source = ROOT / name
            if source.is_symlink():
                raise ValueError('Linked configuration')
            shutil.copyfile(source, work / name)
        for folder in ('src', 'content/ui'):
            for path, source in files(ROOT / folder):
                if not re.fullmatch(r'[a-zA-Z0-9_/-]+\.(?:tsx?|css|html|json)', path):
                    raise ValueError('Unexpected public source path')
                if path == 'core/tr01/fixtures.ts':
                    continue
                scan(source.read_bytes())
                target = work / folder / path
                target.parent.mkdir(exist_ok=True, parents=True)
                shutil.copyfile(source, target)
        subprocess.run(['npm', 'ci', '--offline', '--ignore-scripts', '--engine-strict',
                        '--no-audit', '--no-fund'], cwd=work, check=True)
        subprocess.run(['npm', 'run', 'build'], cwd=work, check=True)
        result = public(work / 'dist')
        if result != public(ROOT / 'dist'):
            raise ValueError('Isolated build differs from tested dist')
        notices = []
        for name in LICENSES:
            package = work / 'node_modules' / name
            version = json.loads((package / 'package.json').read_bytes())['version']
            license_file = 'dist/LICENSE.md' if name.startswith('@sqlite') else 'LICENSE'
            notices.append(f"{name} {version}\n{(package / license_file).read_text()}")
        result['notices.txt'] = '\n'.join(notices).encode()
        scan(result['notices.txt'])
        return result


def compress(data):
    # Node provides Brotli locally. No compression work on the serving host.
    js = """const z=require('node:zlib'), d=require('node:fs').readFileSync(0)
    const b=z.brotliCompressSync(d,{params:{[z.constants.BROTLI_PARAM_QUALITY]:9}})
    if(!z.brotliDecompressSync(b).equals(d)) throw Error('Brotli round trip')
    process.stdout.write(b)"""
    br = subprocess.run(['node', '-e', js], input=data, capture_output=True, check=True).stdout
    gz = gzip.compress(data, compresslevel=9, mtime=0)
    if gzip.decompress(gz) != data:
        raise ValueError('gzip round trip')
    return {'.br': br, '.gz': gz}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def package(payload, out):
    members = {}
    for key, value in sorted(payload.items()):
        scan(value)
        members[key] = value
        for ext, encoded in compress(value).items():
            members[key + ext] = encoded
    manifest = ''.join(f'{digest(data)}  {name}\n' for name, data in members.items()).encode()
    members['SHA256SUMS'] = manifest
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode='w', format=tarfile.USTAR_FORMAT) as tar:
        for name, data in members.items():
            info = tarfile.TarInfo(name)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
    raw = buffer.getvalue()
    with tarfile.open(fileobj=io.BytesIO(raw)) as archive:
        if archive.getnames() != list(members):
            raise ValueError('Archive name mismatch')
        for info in archive:
            if not info.isfile() or archive.extractfile(info).read() != members[info.name]:
                raise ValueError('Archive mismatch')
    if out.is_symlink():
        raise ValueError('Linked output')
    out.mkdir(exist_ok=True)
    stem = 'stack-city-' + digest(manifest)[:16]
    name = stem + '.tar.gz'
    blob = gzip.compress(raw, compresslevel=9, mtime=0)
    if gzip.decompress(blob) != raw:
        raise ValueError('Archive compression')
    for path, data in [(name, blob), (name+'.sha256', f'{digest(blob)}  {name}\n'.encode()),
                       (stem+'.SHA256SUMS', manifest)]:
        dest = out / path
        if dest.is_symlink() or (dest.exists() and dest.read_bytes() != data):
            raise ValueError('Unexpected artifact collision')
        if not dest.exists():
            with dest.open('xb') as f:
                f.write(data)
    print(name, len(blob), digest(blob))
    print('files', len(members)-1, 'staged bytes', sum(map(len, members.values())))
    for ext in ('', '.br', '.gz'):
        print(ext or 'raw', sum(len(members[k+ext]) for k in payload))
    return out / name


if __name__ == '__main__':
    package(build(), ROOT / 'releases')
