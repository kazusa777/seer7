"""Read the same public Taiwan settings as the original web client."""
import json, re, urllib.request, subprocess
from datetime import datetime

def get(url, headers=None):
    with urllib.request.urlopen(urllib.request.Request(url,headers=headers or {}),timeout=20) as r:
        return r.read(200000)

def fetch():
    source=get('https://raw.githubusercontent.com/yeeyu0512/seer-info/HEAD/js/supabase.js').decode()
    key=re.search(r'\bsb_publishable_[\w-]+',source)[0]
    url='https://fytveoihtxudmqxqjbqf.supabase.co/rest/v1/seer_server_settings?id=eq.1&select=id,latest_pet_id,latest_skin_id,latest_mintmark_id,updated_at,taiwan_exclusions,catalog_exclusions'
    row,=json.loads(get(url,{'apikey':key}))
    return row

def sync(site,summary,apply,source=fetch):
    path=site/'data/offline/server-settings.json'
    old=json.loads(path.read_bytes())
    fields=['latest_pet_id','latest_skin_id','latest_mintmark_id']
    try:
        data=source()
        if data['id']!=1 or any(type(data[k])!=int or data[k]<1 for k in fields):
            raise ValueError()
        if datetime.fromisoformat(data['updated_at'])<datetime.fromisoformat(old['updated_at']):
            raise ValueError()
        for name in ['taiwan_exclusions','catalog_exclusions']:
            rules=data[name]
            if not all(isinstance(rules[k],str) for k in ['pet','skin','mintmark','suit']) or 'latestSuitId' not in rules:
                raise ValueError()
            subprocess.run(['node','--input-type=module','-e',
              "import {normalizeTaiwanExclusions as check} from './js/shared/taiwan-availability.js';import fs from 'node:fs';check(JSON.parse(fs.readFileSync(0,'utf8')));"],
              cwd=site,input=json.dumps(rules).encode(),check=True,stderr=subprocess.PIPE)
    except Exception as e:
        summary('⚠️ 台服進度來源無法驗證，保留舊快照（'+type(e).__name__+'）')
        return False
    changes=[k for k in fields+['taiwan_exclusions','catalog_exclusions'] if old.get(k)!=data[k]]
    summary('台服精靈 / 皮膚 / 刻印 / 套裝：'+' / '.join(str(data[k]) for k in fields)+' / '+str(data['taiwan_exclusions']['latestSuitId'])+'。變更：'+(', '.join(changes) or '無'))
    if apply and changes:
        tmp=path.with_suffix('.tmp')
        tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
        tmp.replace(path)
    return True
