"""Compare each response to the staged files on the fixed local preview ports."""
import http.client
import ssl
import sys
from pathlib import Path
from deploy.site import check


def verify(site, cert):
    release = (site/'current').resolve()
    checks = check(release)
    for port, prefix in [(4791,'/'), (4792,'/stack-city/'), (4793,'/')]:
        if port == 4793:
            client = http.client.HTTPSConnection('127.0.0.1', port, timeout=10,
                context=ssl.create_default_context(cafile=cert))
        else:
            client = http.client.HTTPConnection('127.0.0.1', port, timeout=10)
        def get(path, status=200, method='GET', **headers):
            client.request(method, prefix+path, headers=headers)
            r = client.getresponse()
            data = r.read()
            assert r.status == status, (port,path,r.status)
            return r.headers,data
        for name in checks:
            if name.endswith(('.gz','.br')):
                continue
            for enc,ext in [('identity',''),('br','.br'),('gzip','.gz')]:
                h, data = get('' if name=='index.html' else name, **{'Accept-Encoding':enc})
                assert data == (release/(name+ext)).read_bytes()
                assert h.get('Content-Encoding','identity')==enc
                assert h.get('X-Content-Type-Options')=='nosniff'
                assert "frame-ancestors 'none'" in h['Content-Security-Policy']
                assert "'unsafe-eval'" not in h['Content-Security-Policy']
                assert h['Referrer-Policy']=='no-referrer'
                if name.startswith('assets/'):
                    assert 'immutable' in h['Cache-Control']
                else:
                    assert h['Cache-Control']=='no-cache'
                if name.endswith('.wasm'):
                    assert h.get_content_type()=='application/wasm'
                if name.endswith('.js'):
                    assert 'javascript' in h.get_content_type()
            get(name,304,**{'If-None-Match':h['Etag'],'Accept-Encoding':'gzip'})
        for missing in ['.env','assets/','docs/','missing.map','missing.pdf','SHA256SUMS',
                        'assets/missing-12345678.js','index.html.br','unknown']:
            h, data = get(missing,404)
            assert b'<!doctype html>' not in data and 'immutable' not in h.get('Cache-Control','')
        get('',405,'POST')
        client.close()
        print(port, 'OK: 15 files × 3 encodings + 304s, 9 missing paths and POST',flush=True)


if __name__=='__main__':
    if not __debug__:
        raise SystemExit('Run without -O')
    verify(Path(sys.argv[1]),sys.argv[2])
