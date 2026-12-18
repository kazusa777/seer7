import {readFile} from 'node:fs/promises';
import {refreshMintmarkFiles} from './fetch-mintmarks.mjs';
import {queryCatalog} from '../js/local-data.js';
const tables=new Map();
await refreshMintmarkFiles({directory:new URL('../data/mintmarks/',import.meta.url),fetchJson:async url=>{
    const kind=new URL(url).pathname.split('/')[2];
    if(!tables.has(kind)) tables.set(kind,JSON.parse(await readFile(new URL('../data/offline/'+kind+'.json',import.meta.url),'utf8')));
    return queryCatalog(tables.get(kind),url);
}});
console.log('本機刻印快照已建立');
