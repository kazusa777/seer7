"""Read-only checks of a candidate Git index before publishing an update."""
import base64
import gzip
import hashlib
import json
import re
import subprocess
from pathlib import Path

DEFAULTS = 'assets/peak/defaults.json'
PRIVATE_ID_HASH = '5b05df4dbf6c31b6185cacd9032bfc217c1d7de99d429ad21ae8a6d597db2abb'
ROOTS = ('assets/icons/types/', 'assets/icons/soulmarks/', 'assets/offline/', 'data/offline/', 'data/mintmarks/', 'js/', 'css/')
FILES = ('index.html', 'assets/vendor/opencc-fast.mjs', 'assets/peak/catalog.json.bin')


def public_path(name):
    if not (name in FILES or name.startswith(ROOTS)) or re.search(
            r'private|workspace|backup|local-visitors|config-card-test|\.bak|(^|/)\.', name, re.I):
        raise ValueError('非公開生成檔，已中止發布')


def public_content(raw):
    if raw.startswith(b'\x1f\x8b'):
        raw = gzip.decompress(raw)
    if raw.lstrip().startswith((b'{', b'[')) and (b'seer7-private-v1' in raw or b'seer7.peak.workspace.v1' in raw):
        raise ValueError('發現私人備份，已中止發布')
    if any(token.encode() in raw for token in ('樹海冰律', '树海冰律')):
        raise ValueError('發現私人內容，已中止發布')
    if b'tm' not in raw:
        return
    for value in re.findall(rb'(?<![a-z0-9])tm[a-z0-9]{8}(?![a-z0-9])', raw):
        if hashlib.sha256(value).hexdigest() == PRIVATE_ID_HASH:
            raise ValueError('發現私人陣容識別碼，已中止發布')


def check_packs(root):
    folder = root/'assets/peak/split'
    versions = json.loads((folder/'versions.json').read_bytes())
    if 'core' not in versions or not any(k.startswith('skills-') for k in versions):
        raise ValueError('缺少首屏核心或技能分包')
    for key, digest in versions.items():
        if not re.fullmatch(r'core|skills-\d+', key):
            raise ValueError('無效分包名稱')
        data = (folder/(key+'.bin')).read_bytes()
        if base64.b64encode(hashlib.sha256(data).digest()).decode() != digest:
            raise ValueError('分包校驗失敗 '+key)
        public_content(data)


def stage_candidate():
    subprocess.run(['git', 'add', '-A', '--', *ROOTS, *FILES], check=True)


def check_index():
    def git(*args):
        return subprocess.check_output(['git', *args])
    defaults = git('show', ':'+DEFAULTS)
    if defaults != git('show', 'HEAD:'+DEFAULTS):
        raise ValueError('自動更新不可更動公開預設')
    public_content(defaults)
    diff = git('diff', '--cached', '--no-renames', '--name-only', '-z').split(b'\0')
    for name in filter(None, diff):
        public_path(name.decode())
    for entry in git('diff', '--cached', '--raw', '-z', '--no-abbrev', '--no-renames').split(b'\0')[::2]:
        if not entry:
            continue
        _, mode, _, sha, status = entry.split()
        if status == b'D':
            continue
        if mode not in (b'100644', b'100755'):
            raise ValueError('不允許連結或子模組')
        public_content(git('cat-file', 'blob', sha))
    check_packs(Path.cwd())
    print('公開預設、變更檔案及巔峰分包檢查通過')


if __name__ == '__main__':
    import sys
    if '--stage' in sys.argv:
        stage_candidate()
    check_index()
