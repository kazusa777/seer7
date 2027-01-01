"""Read the three official Seer ConfigPackage TextAssets, independently per mode."""
import http.client
import subprocess, shutil, urllib.parse
import urllib.error
import gzip
import hashlib
import json
import os
import re
import struct
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from io import BytesIO
from pathlib import Path

import lz4.block

HOSTS = {'tw': 'seerdf.61.com.tw', 'cn': 'newseer.61.com'}
MODES = {'competitive': 'pvp_ban', 'expert': 'pvp_ban_expert', 'master': 'pvpCostMode_cost'}
LABELS = dict(tw='台服', cn='陸服', competitive='競技', expert='專家', master='大師',
              ban='禁止', ban2='限2', ban3='限3')


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def unpack(bundle):
    require(bundle.startswith(b'UnityFS\0'), 'UnityFS')
    end = bundle.index(0, bundle.index(0, 12)+1)+1
    size, packed, raw, flags = struct.unpack_from('>QIII', bundle, end)
    require(size == len(bundle) and not flags & 0x1400, 'bundle header')
    pos = (end+35) & ~15

    def decode(block, length, mode):
        require(mode & 63 in (0, 2, 3) and 0 < length <= 64 << 20, 'block')
        data = lz4.block.decompress(block, uncompressed_size=length) if mode & 63 else block
        require(len(data) == length, 'block length')
        return data

    offset = size-packed if flags & 128 else pos
    info = decode(bundle[offset:offset+packed], raw, flags)
    if not flags & 128:
        pos += packed
    if flags & 512:
        pos = (pos+15) & ~15
    stream = bytearray()
    for i in range(struct.unpack_from('>I', info, 16)[0]):
        length, count, mode = struct.unpack_from('>IIH', info, 20+10*i)
        require(len(stream)+length <= 160 << 20, 'bundle size')
        stream.extend(decode(bundle[pos:pos+count], length, mode))
        pos += count
    return stream


def asset(stream, name):
    # Unity TextAsset: length-prefixed name padded to four bytes, then script.
    key = struct.pack('<I', len(name))+name.encode()
    values = []
    for match in re.finditer(re.escape(key), stream):
        offset = (match.end()+3) & ~3
        length = struct.unpack_from('<I', stream, offset)[0]
        if 5 <= length <= 1000000 and offset+4+length <= len(stream):
            values.append(stream[offset+4:offset+4+length])
    require(len(values) == 1, name+' missing or ambiguous')
    return values[0]


def parse(stream, mode):
    f = BytesIO(asset(stream, MODES[mode]))

    def number():
        return struct.unpack('<i', f.read(4))[0]

    def string():
        n = struct.unpack('<H', f.read(2))[0]
        data = f.read(n)
        require(len(data) == n, 'string')
        return data.decode()

    f.read(1)
    groups, periods = {}, set()
    count = number()
    require(0 < count <= 10, 'group count')
    for _ in range(count):
        if mode == 'competitive':
            number()
            require(f.read(1) == b'\1', 'missing pool')
            n = number()
            require(0 < n <= 10000, 'pool size')
            ids = [number() for _ in range(n)]
            key = {0:'ban', 2:'ban2', 3:'ban3'}[number()]
            periods.add(number())
            number()
        elif mode == 'expert':
            number()
            ids = list(map(int, string().split(';')))
            require(number() == 0, 'expert quantity')
            string()
            number()
            periods.add(number())
            number()
            number()
            key = 'ban'
        else:
            key = str(number())
            number()
            string()
            pets = string()
            periods.add(number())
            number()
            string()
            if key == '0' and not pets:
                continue
            ids = list(map(int, pets.split(';')))
        require(key not in groups, '重複分組')
        groups[key] = sorted(ids)
    require(not f.read() and len(periods) == 1, '期次或資料格式異常')
    period = periods.pop()
    require(re.fullmatch(r'10\d{8}', str(period)), '期次格式')
    datetime.strptime(str(period)[2:], '%Y%m%d')
    return dict(period=period, groups=groups)


def download(url, limit):
    parsed = urllib.parse.urlsplit(url)
    official = parsed.scheme == 'https' and parsed.netloc in HOSTS.values()
    clean = url.split('?')[0]
    for attempt in range(3):
        try:
            target = url
            if official:
                target = urllib.request.Request(clean if attempt == 1 else url,
                    headers={'Cache-Control':'no-cache', 'User-Agent':'seer7-atlas/1.0'})
            with urllib.request.urlopen(target, timeout=25) as r:
                data = r.read(limit+1)
            break
        except (OSError, EOFError, http.client.IncompleteRead) as exc:
            if isinstance(exc, urllib.error.HTTPError) and exc.code not in (408,429,500,502,503,504):
                raise
            if attempt == 2:
                curl = shutil.which('curl') if official else None
                if not curl:
                    raise
                result = subprocess.run([curl, '-q', '-4', '--http1.1', '-fsS',
                    '--connect-timeout', '10', '--max-time', '25', '--max-filesize', str(limit),
                    '-H', 'Cache-Control: no-cache', clean], capture_output=True, timeout=30)
                if result.returncode:
                    reason = result.stderr.decode(errors='replace').strip()[:200]
                    raise OSError(f'{parsed.hostname} {type(exc).__name__} {exc} / IPv4 {reason}') from exc
                data = result.stdout
                break
        time.sleep(2 ** attempt)
    require(0 < len(data) <= limit, 'download size')
    return data


def fetch(region, platform):
    base = f'https://{HOSTS[region]}/Assets/{platform}/ConfigPackage/'
    stamp = '?t='+str(time.time_ns())
    version = download(base+'PackageManifest_ConfigPackage.version'+stamp, 128).decode().strip()
    require(re.fullmatch(r'\d{14}', version), 'version')
    manifest = download(base+f'PackageManifest_ConfigPackage_{version}.bytes'+stamp, 16 << 20)
    require(version.encode() in manifest[:60], 'manifest version')
    hashes = re.findall(rb'\x13\x00pgame_configs_bytes.{4}\x20\x00([a-f0-9]{32})', manifest, re.S)
    require(len(hashes) == 1, 'manifest hash')
    digest = hashes[0].decode()
    bundle = download(base+digest, 64 << 20)
    require(hashlib.md5(bundle, usedforsecurity=False).hexdigest() == digest, 'bundle mismatch')
    stream = unpack(bundle)
    result = {}
    for mode in MODES:
        try:
            result[mode] = parse(stream, mode)
        except Exception as e:
            result[mode] = str(e) or type(e).__name__
    return dict(version=version, digest=digest, modes=result)

def validate(row, mode, pets, previous):
    require(isinstance(row, dict), str(row)[:90])
    require(row['period'] >= previous['period'], '期次倒退')
    groups = row['groups']
    expected = {'competitive': {'ban','ban2','ban3'}, 'expert': {'ban'}, 'master': {'6','10','20','35'}}
    require(set(groups) == expected[mode] and all(groups.values()), '分組缺漏或不支援的點數')
    ids = sum(groups.values(), [])
    require(len(ids) == len(set(ids)), '重複或跨組衝突')
    require(not set(ids)-pets, '未知精靈 '+str(sorted(set(ids)-pets)[:10]))


def changes(old, new):
    def invert(row):
        return {i: LABELS.get(k, k+'點') for k, ids in row['groups'].items() for i in ids}
    a, b = invert(old), invert(new)
    return '、'.join(f"#{i} {a.get(i,'新增')} → {b.get(i,'移除')}"
                    for i in sorted(a.keys() | b.keys()) if a.get(i) != b.get(i))


def sync_peak(base, summary, apply=False, source=fetch):
    path = base/'peak-rules.json'
    snapshot = json.loads(path.read_bytes())
    data = base/'pet.json'
    pets = {p['id'] for p in json.loads(data.read_bytes() if data.exists()
            else gzip.decompress((base/'pet.json.bin').read_bytes()))}
    summary('### 巔峰圖鑑雙服核對')
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = {r:[pool.submit(source, r, platform) for platform in ('StandaloneWindows64','Android')]
                for r in HOSTS}
        for region, pair in jobs.items():
            for mode in MODES:
                label = LABELS[region]+LABELS[mode]
                old = snapshot[region][mode]
                validate(old, mode, pets, old)
                try:
                    sources = []
                    for platform, job in zip(('Windows', 'Android'), pair):
                        try:
                            data_source = job.result()
                            parsed = data_source['modes'][mode]
                            require(isinstance(parsed, dict), str(parsed) or '無法解析規則')
                            sources.append(data_source)
                        except Exception as err:
                            raise ValueError(f'{platform}：{type(err).__name__} {err}') from err
                    pc, android = sources
                    row = pc['modes'][mode]
                    validate(row, mode, pets, old)
                    require(row == android['modes'][mode], 'Windows 與 Android 不一致')
                    versions = [pc['version'], android['version']]
                    require(all(x >= y for x,y in zip(versions, old['versions'])), '來源版本倒退')
                    diff = changes(old, row)
                    if diff or row['period'] != old['period']:
                        d = str(row['period'])
                        display = old['display'] if row['period']==old['period'] else d[-4:-2]+'/'+d[-2:]
                        snapshot[region][mode] = dict(row, display=display, versions=versions,
                                                       hashes=[pc['digest'], android['digest']])
                        summary(f"- {label} {old['display']} → {display} {diff or '僅期次更新'}")
                    else:
                        summary(f"- {label} {old['display']} 無變更")
                except Exception as e:
                    summary(f"- ⚠️ {label} 未能核對，保留原資料（{str(e)[:160] or type(e).__name__}）")
    payload = json.dumps(snapshot, sort_keys=True, indent=2)+'\n'
    digest = hashlib.sha256(payload.encode()).hexdigest()
    if apply:
        require(os.getenv('PEAK_SHA', digest) == digest, '巔峰候選資料變動，請重新檢查')
        if json.loads(path.read_bytes()) != snapshot:
            path.write_bytes(payload.encode())
    elif os.getenv('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as out:
            print('peak_sha='+digest, file=out)
    return snapshot

