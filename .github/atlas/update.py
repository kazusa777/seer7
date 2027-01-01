"""Run in a disposable checkout. Publish is a separate, manual PR merge."""
import os, sys, json, hashlib, shutil, subprocess, urllib.request
from pathlib import Path

site = Path.cwd()
work = Path(__file__).resolve().parent
base = site/'data/offline'
def load(path):
    return json.loads(path.read_text(encoding='utf8'))
def summary(line):
    print(line, flush=True)
    if '⚠️' in line and '保留' in line and os.getenv('GITHUB_ACTIONS'):
        print('::warning::' + line.replace('%', '%25').replace('\r','%0D').replace('\n','%0A'), flush=True)
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a',encoding='utf8') as f:
            print(line,file=f)
def run(*cmd):
    subprocess.run(cmd,cwd=work,check=True)
def copy(src,dst):
    dst.parent.mkdir(exist_ok=True,parents=True)
    shutil.copyfile(src,dst)

old = load(base/'catalog-manifest.json')
url = 'https://api.github.com/repos/SeerAPI/api-data/releases/tags/latest'
with urllib.request.urlopen(url,timeout=40) as response:
    asset = next(a for a in json.load(response)['assets'] if a['name']=='data.tar.gz')
sha = asset['digest'].removeprefix('sha256:')
assert len(sha)==64 and int(sha,16)
same = sha == old['archiveSha256'] and all((base/f'{k}.json').exists() for k in ('glossary_entry','soulmark_tag'))
summary('## SeerAPI 圖鑑資料 ｜'+('已是最新版' if same else '有新版可更新'))
summary('上游發布時間（UTC） '+asset['updated_at'])
from report import import_release, preview
from peak import sync_peak
from taiwan import sync
if sys.argv[1]=='check':
    messages = []
    def status(line):
        messages.append(line)
        summary(line)
    sync_peak(base,status)
    sync(site,status,False)
    if any('⚠️' in line for line in messages):
        summary('**部分來源未能核對，已保留原資料。請勿將警告解讀為無變更。**')
    if not same:
        preview(base,asset,sha,summary)
    else:
        summary('SeerAPI 版本一致，精靈、皮膚、刻印沒有新版資料包。')
    if os.getenv('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'],'a') as f: print('sha='+sha,file=f)
    sys.exit()
assert sys.argv[1]=='build' and not work.is_relative_to(site)
assert sha==os.getenv('SHA256',sha), '上游已變更，請重新執行'
sync(site,summary,True)
out=work/'artifacts/github-pages'
out.parent.mkdir(exist_ok=True)
if os.name=='nt':
    run('cmd.exe','/d','/c','mklink','/J',str(out),str(site))
else:
    out.symlink_to(site,target_is_directory=True)
(work/'tmp/performance').mkdir(parents=True)
for p in ['index.html','data/abnormal.json','assets/vendor/opencc.js']:
    copy(site/p,work/p)
shutil.copytree(site/'js',work/'js',ignore=shutil.ignore_patterns('runtime'))
shutil.copytree(site/'data/mintmarks',work/'data/mintmarks')
os.environ['ATLAS_RETAIN_RUNTIME'] = json.dumps([p.name for p in (site/'js/runtime').glob('*.js')])
run('node','tools/compact.mjs',str(site),'expand')
for p in base.glob('*.json'):
    copy(p,work/'data/offline'/p.name)
if not same:
    import_release(asset,sha,work)
labels='精靈 皮膚 皮膚分類 屬性 技能 技能道具 魂印 進階 刻印 刻印系列 魂印詞條 魂印標籤'.split()
kinds='pet pet_skin pet_skin_category element_type_combination skill skill_activation_item soulmark pet_advance mintmark mintmark_class glossary_entry soulmark_tag'.split()
summary('|圖鑑|新增|修改|移除|\n|---|---:|---:|---:|')
for label,kind in zip(labels,kinds):
    p=kind+'.json'
    before={x['id']:x for x in (load(base/p) if (base/p).exists() or kind not in ('glossary_entry','soulmark_tag') else [])}
    after={x['id']:x for x in load(work/'data/offline'/p)}
    assert all(type(i)==int and i>=0 for i in after)
    assert len(after)>=len(before)*0.9,kind
    for x in after.values():
        assert all(x.get(k) is None or str(x[k]).isdigit() for k in ('resource_id',))
    summary(f'|{label}|{len(after.keys()-before.keys())}|{sum(before[i]!=after[i] for i in before.keys()&after.keys())}|{len(before.keys()-after.keys())}|')
if not same:
    run('node','tools/build-catalog-index.mjs')
    run('node','tools/build-local-mintmarks.mjs')
    run('node','tools/download-offline.mjs')
    run(sys.executable,'tools/sync-pages-media.py')
    run('node','tools/prerender-pages-mintmarks.mjs','--missing-webp')
    run(sys.executable,'tools/sync-pages-media.py')
    report=work/'tmp/mintmark-prerender/report.json'
    if report.exists():
        failed=load(report)['failures']
        if failed:
            summary('⚠️ 刻印預覽圖轉換失敗，保留 SWF 備援。編號 '+', '.join(str(int(row['id'])) for row in failed))
    for name in kinds+['catalog-manifest','media-report']:
        copy(work/'data/offline'/(name+'.json'),base/(name+'.json'))
    shutil.copytree(work/'data/offline/catalog',base/'catalog',dirs_exist_ok=True)
    shutil.copytree(work/'data/mintmarks',site/'data/mintmarks',dirs_exist_ok=True)
    run('node','tools/build-soul-glossary.mjs')
    run('node','tools/optimize-pages.mjs')
sync_peak(base,summary,True)
def prune():
    import re
    marks=site/'data/mintmarks'
    manifest=(marks/'manifest.json').read_text(encoding='utf8')
    pattern=r'(?:ability|general|exclusive|skill)-(?:list|full)\.[a-f0-9]{64}\.json'
    live=set(re.findall(pattern,manifest))
    assert len(live)>=8
    for name in live:
        assert hashlib.sha256((marks/name).read_bytes()).hexdigest()==name.split('.')[1]
    stale=[p for p in marks.iterdir() if re.fullmatch(pattern,p.name) and p.name not in live]
    # Keep cached stylesheet URLs from the previous publication.
    for kind in ('pet','skill','mintmark','soulmark'):
        ids={row['id'] for row in load(work/'data/offline'/(kind+'.json'))}
        for folder,expected in [(base/'catalog'/kind,{i//100 for i in ids})]+([(base/'details',ids)] if kind=='pet' else []):
            assert expected and all((folder/f'{i}.json').is_file() for i in expected)
            stale.extend(p for p in folder.iterdir() if re.fullmatch(r'\d+\.json(?:\.bin)?',p.name) and int(p.name.split('.')[0]) not in expected)
    for p in stale:
        assert p.resolve().is_relative_to(site) and not p.is_symlink()
        p.unlink()
    summary('清除過期生成檔 '+str(len(stale))+' 份')
prune()
from type_icons import repair as repair_types
repair_types(site,summary)
from soulmarks import repair
repair(site,summary)
run('node','tools/compact.mjs',str(site))
summary('精靈、皮膚及刻印素材未取得數量（含既有缺圖） '+str(len(load(base/'media-report.json')['failures'])))
size=sum(p.stat().st_size for p in site.rglob('*') if '.git' not in p.parts and p.is_file())
summary(('⚠️ ' if size>=900_000_000 else '')+f'部署容量 {size/1e6:.2f} MB / 1000 MB')
if size>=1_000_000_000: raise RuntimeError('部署容量超限')
run('node','--test','tests/pages-build.test.mjs')
run('node','tools/test-pages-browser.mjs')
summary('✅ 資料完整性、網站大小及瀏覽器測試均通過。')

