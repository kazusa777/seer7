"""Offline fixtures only. Do not contact upstream or modify deployed files."""
import gzip
import hashlib
import io
import json
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

from guard import public_content, public_path
from peak import download
from report import KINDS, preview


class UpdateTests(unittest.TestCase):
    @patch('peak.time.sleep')
    @patch('peak.urllib.request.urlopen')
    def test_retries(self, fetch, sleep):
        bad = HTTPError('https://example.invalid', 502, 'Bad Gateway', {}, None)
        fetch.side_effect = [bad, TimeoutError(), io.BytesIO(b'ok')]
        self.assertEqual(download('test', 8), b'ok')
        self.assertEqual(fetch.call_count, 3)
        self.assertEqual(sleep.call_count, 2)
        fetch.reset_mock()
        fetch.side_effect = bad
        with self.assertRaises(HTTPError):
            download('test', 8)
        self.assertEqual(fetch.call_count, 3)

    @patch('peak.time.sleep')
    @patch('peak.urllib.request.urlopen', side_effect=TimeoutError())
    @patch('peak.shutil.which', return_value='curl')
    @patch('peak.subprocess.run')
    def test_transport(self, run, which, fetch, sleep):
        url = 'https://seerdf.61.com.tw/Assets/test?t=123'
        run.return_value.returncode = 0
        run.return_value.stdout = b'ok'
        self.assertEqual(download(url, 2), b'ok')
        self.assertEqual(run.call_args.args[0][-1], url.split('?')[0])
        with self.assertRaises(ValueError):
            download(url, 1)

    def test_type_icons(self):
        from type_icons import decode, repair
        source = Path('assets/icons/types/10.png').read_bytes()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            folder = root/'assets/icons/types'
            folder.mkdir(parents=True)
            rows = [{'id':i, 'is_double':False} for i in (10,18)]
            rows.append(dict(id=134, is_double=True, primary=dict(id=10), secondary=dict(id=18)))
            catalog = root/'data/offline/element_type_combination.json'
            catalog.parent.mkdir(parents=True)
            catalog.write_text(json.dumps(rows))
            icon = folder/'134.png'
            icon.write_bytes(b'broken')
            with self.assertRaises(ValueError):
                repair(root, str, lambda url:b'bad')
            for i in (10,18):
                (folder/f'{i}.png').write_bytes(source)
            repair(root, str, lambda url:b'bad')
            self.assertTrue(decode(icon.read_bytes())[1])
            repair(root, str, lambda url:source if 'api.github.com' in url else b'bad')
            self.assertEqual(icon.read_bytes(), source)
            repair(root, str, lambda url:self.fail(url))
            public_path('assets/icons/types/134.png')

    def test_privacy(self):
        for path in ('assets/peak/defaults.json', 'assets/peak/workspace.json',
                     'data/offline/seer7-private-backup.json', 'js/local-visitors.js'):
            with self.assertRaises(ValueError):
                public_path(path)
        public_content(b'const format = "seer7-private-v1";')
        for raw in (b'{"format":"seer7-private-v1"}', '樹海冰律'.encode()):
            for payload in (raw, gzip.compress(raw)):
                with self.assertRaises(ValueError):
                    public_content(payload)

    def test_read_only_preview(self):
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            archive = io.BytesIO()
            before = [dict(id=1, name='old'), dict(id=3, name='gone')]
            after = [dict(id=1, name='changed'), dict(id=2, name='new')]
            with tarfile.open(fileobj=archive, mode='w:gz') as tar:
                for k in KINDS:
                    raw = json.dumps(before).encode()
                    if k in ('pet', 'mintmark', 'skill', 'soulmark'):
                        (base/(k+'.json.bin')).write_bytes(gzip.compress(raw))
                    else:
                        (base/(k+'.json')).write_bytes(raw)
                    for suffix, data in [('', dict(results=after, count=2)),
                                         ('1/', after[0]), ('2/', after[1])]:
                        entry = tarfile.TarInfo(f'data/{k}/{suffix}index.json')
                        body = json.dumps(data).encode()
                        entry.size = len(body)
                        tar.addfile(entry, io.BytesIO(body))
            original = {p.name: p.read_bytes() for p in base.iterdir()}
            sha = hashlib.sha256(archive.getvalue()).hexdigest()
            archive.seek(0)
            result = []
            with patch('report.urllib.request.urlopen', return_value=archive):
                preview(base, {'browser_download_url': 'https://github.com/SeerAPI/api-data/releases/download/test/data.tar.gz'}, sha, result.append)
            for category in ('精靈', '刻印', '皮膚'):
                self.assertIn('|'+category+'|1|1|1|', result[0])
                self.assertIn(category+' · 新增', result[1])
            self.assertIn('old → changed', result[1])
            self.assertIn('#3 gone', result[1])
            self.assertEqual(original, {p.name: p.read_bytes() for p in base.iterdir()})


if __name__ == '__main__':
    unittest.main()
