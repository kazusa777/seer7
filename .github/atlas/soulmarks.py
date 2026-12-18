"""Repair missing soulmark images on every build, including unchanged snapshots."""
import subprocess,io,json,time,urllib.request,urllib.parse,html,re
from pathlib import Path
from PIL import Image
from concurrent.futures import ThreadPoolExecutor

def get(url):
    for n in range(3):
        try:
            req=urllib.request.Request(url,headers={'User-Agent':'seer7-atlas/1.0'})
            with urllib.request.urlopen(req,timeout=20) as r:
                return r.read(16000000)
        except OSError as e:
            if n==2 or getattr(e,'code',0)==404: raise
            time.sleep(n+1)

def image(url):
    data=get(url) if isinstance(url,str) else url
    with Image.open(io.BytesIO(data)) as im:
        if im.format!='PNG' or not 16<=min(im.size)<=max(im.size)<=2048:
            raise ValueError('invalid icon')
        rgba=im.convert('RGBA')
        if not rgba.getbbox(): raise ValueError('blank icon')
        return rgba

def wiki(key):
    url='https://wiki.biligame.com/seer/api.php?'+urllib.parse.urlencode(dict(action='parse',page='魂印:'+key,prop='text',format='json'))
    page=html.unescape(json.loads(get(url))['parse']['text']['*'])
    for src in reversed(re.findall(r'https://patchwiki\.biligame\.com/images/seer/[^"\s,<>]+?\.png/\d+px-[^"\s,<>]+?\.png',page)):
        if urllib.parse.unquote(src).endswith('魂印-'+key+'.png'):
            return src
    raise ValueError('no matching Wiki image')

def repair(site,summary,local=None):
    base=site/'data/offline'
    manifest=base/'soulmark-images.json'
    mapping=json.loads(manifest.read_text(encoding='utf8'))
    rows=json.loads((base/'soulmark.json').read_text(encoding='utf8'))
    def present(row):
        name=mapping.get(str(row['id']),{}).get('path')
        return name and (site/name).is_file() and (site/name).stat().st_size>0
    missing=[r for r in rows if not present(r)]
    config={}
    if missing:
        try:
            raw=get('https://raw.githubusercontent.com/SeerAPI/config-sources/main/unity/effectIcon.json')
            config={x['id']:x for x in json.loads(raw)['root']['effect']}
        except Exception as e: print('Unity config:',e)
    if local:
        localfile=local/'data/offline/soulmark-images.json'
        localmap=json.loads(localfile.read_text(encoding='utf8'))
    def fetch(row):
        i=row['id']
        assert type(i)==int and i>0
        key=str(i)
        if i==2162 and (site/'assets/icons/soulmarks/2162.png').exists():
            original=site/'assets/icons/soulmarks/2162.png'
            with Image.open(original) as im: im.save(original.with_suffix('.webp'),'WEBP',lossless=True)
            return key,'assets/icons/soulmarks/2162.webp',None
        item=config.get(i,{})
        icon=item.get('icon_id')
        effect=((row.get('effect') or {}).get('effect') or {}).get('id')
        im=None
        if type(icon)==int and icon>0 and effect and item.get('effect_id')==effect:
            src=f'https://raw.githubusercontent.com/SeerAPI/seer-unity-assets/main/newseer/assets/art/ui/assets/effecticon/{icon}.png'
            try: im=image(src)
            except Exception as e: print(key,'Unity:',e); im=None
            if im is None:
                try:
                    src=f'https://seer.61.com/resource/effectIcon/{icon}.swf'
                    data=get(src)
                    if data[:3] not in [b'CWS',b'FWS'] or len(data)>1048576: raise ValueError('Invalid SWF')
                    png=subprocess.check_output(['node',str(Path(__file__).parent/'tools/render-icon.mjs'),str(site.resolve())],input=data,timeout=45)
                    im=image(png)
                except Exception as e: print(key,'SWF:',e)
        if im is None:
            try: src=wiki(key); im=image(src)
            except Exception as e: print(key,'Wiki:',e);return key,None,None
        rel=f'assets/offline/soulmarks/{key}'
        (site/rel).parent.mkdir(parents=True,exist_ok=True)
        im.save(site/(rel+'.webp'),'WEBP',lossless=True)
        if local:
            (local/rel).parent.mkdir(parents=True,exist_ok=True)
            im.save(local/(rel+'.png'))
        return key,rel+'.webp',src
    fixed=[]
    with ThreadPoolExecutor(2) as pool:
        for key,path,src in pool.map(fetch,missing):
            if path:
                fixed.append(key)
                mapping[key]={'path':path}
                if local and src: localmap[key]={'path':path.replace('.webp','.png'),'source':src}
    if fixed:
        manifest.write_text(json.dumps(mapping,ensure_ascii=False,separators=(',',':')),encoding='utf8')
        if local: localfile.write_text(json.dumps(localmap,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    left=[str(r['id']) for r in rows if not present(r)]
    summary('\n### 魂印圖示')
    summary(f'已補 {len(fixed)} 張，仍缺 {len(left)} 張，共 {len(rows)} 筆。')
    if fixed: summary('補齊 ID '+', '.join(fixed))
    if left: summary('⚠️ 下次建置重試 ID '+', '.join(left))
    return left

