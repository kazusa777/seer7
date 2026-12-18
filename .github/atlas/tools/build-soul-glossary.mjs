// Build the Traditional Chinese dictionary from the same release as the soulmarks.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const site=resolve('artifacts/github-pages');
const {Converter}=await import(pathToFileURL(resolve(site,'assets/vendor/opencc.js')));
const {createChineseConverters}=await import(pathToFileURL(resolve(site,'js/shared/chinese.js')));
const {convertToTraditionalChinese:tw}=createChineseConverters(Converter);
const load=async name=>JSON.parse(await readFile('data/offline/'+name+'.json','utf8'));
const terms=await load('glossary_entry'), labels=await load('soulmark_tag');
const entries=terms.filter(x=>x.name?.trim() && x.desc?.trim() && !['待补','待補'].includes(x.name.trim())).map(x=>{
    assert(Number.isInteger(x.kind));
    return [tw(x.name.trim()),x.kind,tw(x.desc.trim()).replaceAll('爲','為')];
});
const names=new Map(labels.map(x=>[x.id,tw(x.name)]));
const tags={};
for(const mark of await load('soulmark')){
    const list=(mark.tag||[]).map(t=>names.get(t.id));
    assert(list.every(Boolean),'Missing tag for '+mark.id);
    if(list.length) tags[mark.id]=list;
}
assert(entries.length>=500 && Object.keys(tags).length>=1800,'Incomplete SeerAPI glossary or tags');
const code='// Generated from SeerAPI glossary_entry and soulmark_tag.\nexport const entries='+JSON.stringify(entries)+';\nexport const tags='+JSON.stringify(tags)+';\n';
await writeFile(resolve(site,'js/lookup/soul-dictionary.js'),code);
console.log('Glossary:',entries.length,'Tagged soulmarks:',Object.keys(tags).length);

