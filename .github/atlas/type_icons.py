"""Repair and verify every type icon, including unchanged releases."""
from io import BytesIO
import json
import http.client
import urllib.request
from PIL import Image, PngImagePlugin

SOURCES = (
    'https://raw.githubusercontent.com/yeeyu0512/seer-info/HEAD/assets/icons/types/',
    'https://api.github.com/repos/yeeyu0512/seer-info/contents/assets/icons/types/',
)
LIMIT = 512 * 1024
FLAG = 'seer7-composite'


def fetch(url):
    request = urllib.request.Request(url, headers={
        'User-Agent': 'seer7-atlas/1.0',
        'Accept': 'application/vnd.github.raw+json' if 'api.github.com' in url else 'image/png',
    })
    with urllib.request.urlopen(request, timeout=15) as response:
        return response.read(LIMIT+1)


def decode(data):
    if not data or len(data) > LIMIT:
        raise ValueError('圖示大小異常')
    with Image.open(BytesIO(data)) as im:
        if im.format != 'PNG' or min(im.size) < 16 or max(im.size) > 512:
            raise ValueError('圖示格式異常')
        im.verify()
    with Image.open(BytesIO(data)) as im:
        rgba = im.convert('RGBA')
        if not rgba.getbbox():
            raise ValueError('空白圖示')
        return rgba, FLAG in im.info


def composite(row, folder):
    if not row['is_double']:
        raise ValueError('單屬性缺少可靠來源')
    canvas = Image.new('RGBA', (40, 40))
    for key, corner in [('primary', 0), ('secondary', 14)]:
        part = int(row[key]['id'])
        icon, _ = decode((folder/f'{part}.png').read_bytes())
        icon.thumbnail((26, 26), Image.Resampling.LANCZOS)
        canvas.alpha_composite(icon, (corner, corner))
    meta = PngImagePlugin.PngInfo()
    meta.add_text(FLAG, '1')
    result = BytesIO()
    canvas.save(result, format='PNG', pnginfo=meta)
    return result.getvalue()


def repair(site, summary, get=fetch):
    rows = json.loads((site/'data/offline/element_type_combination.json').read_bytes())
    folder = site/'assets/icons/types'
    folder.mkdir(parents=True, exist_ok=True)
    fixed, fallback, missing = [], [], []
    for row in sorted(rows, key=lambda r: r['is_double']):
        i = row['id']
        if type(i) is not int or i < 1:
            raise ValueError('屬性編號不正確')
        path = folder/f'{i}.png'
        try:
            _, retry = decode(path.read_bytes())
            if not retry:
                continue
        except (OSError, ValueError, SyntaxError, http.client.IncompleteRead, Image.DecompressionBombError):
            pass
        data = None
        for url in SOURCES:
            try:
                raw = get(url+path.name)
                decode(raw)
                data = raw
                fixed.append(str(i))
                break
            except (OSError, ValueError, SyntaxError, http.client.IncompleteRead, Image.DecompressionBombError):
                continue
        if data is None:
            try:
                data = composite(row, folder)
                fallback.append(str(i))
            except (OSError, ValueError, KeyError, TypeError, SyntaxError):
                missing.append(str(i))
                continue
        decode(data)
        temp = path.with_suffix('.tmp')
        temp.write_bytes(data)
        temp.replace(path)
    summary(f'### 屬性圖示\n核對 {len(rows)} 種，補齊 {len(fixed)} 張，備援 {len(fallback)} 張，缺少 {len(missing)} 張。')
    if fixed:
        summary('補齊屬性 ID '+', '.join(fixed))
    if fallback:
        summary('⚠️ 使用兩個單屬性圖示合成備援，下次建置重試 ID '+', '.join(fallback))
    if missing:
        raise ValueError('缺少屬性圖示，停止發布：'+', '.join(missing))
    for row in rows:
        decode((folder/(str(row['id'])+'.png')).read_bytes())
