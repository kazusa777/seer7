"""Generate a release preview without modifying the checkout."""
import gzip
import hashlib
import html
import json
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

KINDS = dict(zip(
    'pet pet_skin pet_skin_category element_type_combination skill skill_activation_item soulmark pet_advance mintmark mintmark_class glossary_entry soulmark_tag'.split(),
    '精靈 皮膚 皮膚分類 屬性 技能 技能道具 魂印 進階 刻印 刻印系列 魂印詞條 魂印標籤'.split()
))


def import_release(asset, sha, work):
    url = asset['browser_download_url']
    if not url.startswith('https://github.com/SeerAPI/api-data/releases/'):
        raise ValueError('資料包來源不符')
    arc = work/'tmp/offline-source/data.tar.gz'
    arc.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=180) as response, arc.open('wb') as f:
        shutil.copyfileobj(response, f)
    with arc.open('rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != sha:
            raise ValueError('上游資料包校驗失敗')
    subprocess.run([sys.executable, str(work/'tools/import-offline.py')], cwd=work, check=True)


def records(base, kind):
    file = base/(kind+'.json')
    if file.exists():
        data = json.loads(file.read_bytes())
    elif kind in ('glossary_entry', 'soulmark_tag'):
        return {}
    else:
        data = json.loads(gzip.decompress(Path(str(file)+'.bin').read_bytes()))
    return {r['id']: r for r in data}


def clean(text):
    return html.escape(' '.join(str(text).split())[:120]).replace('|', '｜').replace(chr(96), 'ˋ').replace('@', '＠')


def compare(base, candidate, summary):
    lines = ['### 圖鑑逐項比對', '|圖鑑|新增|修改|移除|', '|---|---:|---:|---:|']
    details = []
    for kind, label in KINDS.items():
        a, b = records(base, kind), records(candidate, kind)
        added = b.keys()-a.keys()
        removed = a.keys()-b.keys()
        changed = {i for i in a.keys() & b.keys() if a[i] != b[i]}
        lines.append(f'|{label}|{len(added)}|{len(changed)}|{len(removed)}|')
        if kind not in ('pet', 'pet_skin', 'mintmark'):
            continue
        for action, ids in [('新增', added), ('修改', changed), ('移除', removed)]:
            if not ids:
                continue
            details.append(f'<details><summary>{label} · {action} {len(ids)} 筆</summary>\n')
            for i in sorted(ids, reverse=True):
                old, new = a.get(i, {}), b.get(i, {})
                name = clean((new or old).get('name') or '未命名')
                fields = []
                if i in changed:
                    for k in sorted(old.keys() | new.keys()):
                        if k in old and k in new and old[k] == new[k]:
                            continue
                        x, y = old.get(k), new.get(k)
                        field = clean(k)
                        if not isinstance(x, (list, dict)) and not isinstance(y, (list, dict)):
                            field += f'：{clean(x)} → {clean(y)}'
                        fields.append(field)
                suffix = '　'+'、'.join(fields) if fields else ''
                details.append(f'- #{i} {name}{suffix}')
            details.append('\n</details>\n')
    summary('\n'.join(lines))
    return '\n'.join(details)


def preview(base, asset, sha, summary):
    with tempfile.TemporaryDirectory(prefix='seer7-preview-') as folder:
        work = Path(folder)
        (work/'tools').mkdir()
        shutil.copyfile(Path(__file__).parent/'tools/import-offline.py', work/'tools/import-offline.py')
        import_release(asset, sha, work)
        details = compare(base, work/'data/offline', summary)
        if len(details.encode()) <= 600_000:
            summary(details)
        else:
            summary('明細過長，完整內容請展開「比對上游版本」步驟的執行記錄。')
            print(details, flush=True)
