"""Exercise the Bash client and remote activation locally, with no SSH or HTTP connection."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from tools.release import ROOT, digest
from tools.test_release import sample


class DeploymentTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        base = Path(temp.name).resolve()
        self.site = base / 'site'
        (self.site / 'incoming').mkdir(parents=True)
        self.project = base / 'local project'
        (self.project / 'releases').mkdir(parents=True)
        shutil.copytree(ROOT / 'deploy', self.project / 'deploy')
        shutil.copyfile(ROOT / 'deploy.sh', self.project / 'deploy.sh')
        self.env = dict(os.environ, PATH=f"{base}:{os.environ['PATH']}",
                        STACK_CITY_SSH='deploy@local.invalid', STACK_CITY_PORT='2222',
                        LOCAL_SITE=str(self.site))
        mocks = {
            'npm': 'test "$*" = "run release" && cat build-info',
            'ssh': r"""
cmd=${!#}
[[ $* == *StrictHostKeyChecking=yes* && $* == *Port=2222* ]] || exit 1
# Only the sandbox root may be used. Simulate a non-root SSH account even in root CI.
cmd=${cmd//\/srv\/stack-city/$LOCAL_SITE}
cmd=${cmd//\$\(id -u\)/1234}
bash -c "$cmd"
""",
            'scp': r"""
while [[ $1 == -o ]]; do shift 2; done
dest=${!#}
[[ $dest == deploy@local.invalid:/srv/stack-city/incoming/sc.*/ ]] || exit 1
dest=$LOCAL_SITE/${dest#*:/srv/stack-city/}
for f in "${@:1:$#-1}"; do
    [[ $f == deploy/site.py || $f == releases/stack-city-*.tar.gz ]] || exit 1
    cp "$f" "$dest"
done
if [[ ${CORRUPT:-} ]]; then echo bad >> "$dest/site.py"; fi
""",
            'curl': r"""
[[ $* == *game.bhosdike.tech:443:127.0.0.1* ]] || exit 1
[[ -z ${OFFLINE:-} ]] || exit 1
url=${!#}
path=${url#https://game.bhosdike.tech/}
cp "$LOCAL_SITE/current/${path:-index.html}" response
case $path in
  *.wasm) echo application/wasm ;;
  *.js) echo application/javascript ;;
  *) echo text/html ;;
esac
""",
            'flock': '[[ $* == "-n 9" && -z ${BUSY:-} ]]',
        }
        for name, text in mocks.items():
            path = base / name
            path.write_text('#!/bin/bash\nset -eu\n' + text + '\n')
            path.chmod(0o700)

    def release(self, data):
        label, blob = sample(data)
        filename = label + '.tar.gz'
        (self.project / 'releases' / filename).write_bytes(blob)
        (self.project / 'build-info').write_text(f'{filename} {len(blob)} {digest(blob)}\n')
        return label

    def call(self, *args, fail=False, **env):
        command = ['bash', '--noprofile', '--norc', '-c',
                   'source "$1"; shift; cd /; deploy_stack_city "$@"',
                   'test', str(self.project / 'deploy.sh'), *args]
        result = subprocess.run(command, capture_output=True, text=True, env={**self.env, **env})
        self.assertEqual(result.returncode != 0, fail, result.stdout + result.stderr)
        return result.stdout

    def test_shell_and_prompt(self):
        self.assertIn('check', self.call())
        prompt = self.call('prompt')
        self.assertIn('game.bhosdike.tech {', prompt)
        self.assertIn('/srv/stack-city/shared', prompt)
        self.assertNotIn('{$SC_', prompt)
        self.call('rollback', '../wrong', fail=True)
        self.call('deploy', STACK_CITY_SSH='root@local.invalid', fail=True)
        self.assertEqual(list((self.site / 'incoming').iterdir()), [])

    def test_release_and_recovery(self):
        current = self.site / 'current'
        a = self.release(b'a')
        self.call('check')
        self.assertFalse(current.is_symlink())
        self.call('deploy', OFFLINE='1', fail=True)
        self.assertFalse(current.is_symlink())
        self.call('deploy')
        self.call('deploy')
        self.assertEqual(current.resolve().name, a)
        b = self.release(b'b')
        for condition in ('CORRUPT', 'BUSY', 'OFFLINE'):
            self.call('deploy', fail=True, **{condition: '1'})
            self.assertEqual(current.resolve().name, a)
        self.call('deploy')
        self.assertEqual(current.resolve().name, b)
        self.call('rollback', a)
        self.assertEqual(current.resolve().name, a)
