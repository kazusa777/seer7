import {entries, tags} from './soul-dictionary.js';

const headings = ['專屬名詞解釋', '通用／時點名詞解釋', '語法解釋'];
const colors = ['f35555','57c975','52a5f2'];
const dictionary = new Map();
for (const [name, kind, desc] of entries) {
    const group = kind === 1 ? 0 : kind === 4 ? 2 : 1;
    if (!dictionary.has(name)) dictionary.set(name, new Map());
    const variants = dictionary.get(name);
    if (!variants.has(group)) variants.set(group, new Set());
    variants.get(group).add(desc);
}
const byLength = (a,b) => b.length - a.length;
const legacy = [...dictionary.keys()].filter(name => name.length >= 3 ||
    (name.length === 2 && dictionary.get(name).has(1))).sort(byLength);
function element(tag, cls, text) {
    const node = document.createElement(tag);
    node.className = cls;
    if (text) node.textContent = text;
    return node;
}

export function decorateSoul(card, description, record, convert) {
    const text = description.textContent;
    const matches=atlasMatches(text,record,convert);
    const groups = headings.map(() => new Map());
    const content = document.createDocumentFragment();
    let start = 0;
    for (const {i,name,group} of matches) {
        const variants=dictionary.get(name);
        groups[group].set(name, variants.get(group));
        content.append(text.slice(start,i), element('span','soul-tone tone-'+group,name));
        start = i + name.length;

    }
    const available = [0,1,2].filter(i => groups[i].size);
    if (!available.length) return;
    content.append(text.slice(start));
    description.replaceChildren(content);
    const bar = element('div','soul-tools');
    if (card.id !== 'peak-soul') for (const tag of tags[record.id] || []) bar.append(element('span','soul-tag',tag));
    const button = element('button','soul-cycle');
    button.type = 'button';
    const ns = 'http://www.w3.org/2000/svg';
    const ring = document.createElementNS(ns,'svg');
    ring.setAttribute('viewBox','0 0 36 36');
    ring.setAttribute('aria-hidden','true');
    for (const [i,color] of ['#fa495d','#16bd82','#368bff'].entries()) {
        const arc = document.createElementNS(ns,'path');
        arc.setAttribute('d','M 6.24 26.55 A 14.5 14.5 0 0 1 16.48 3.58');
        arc.setAttribute('transform','rotate('+120*i+' 18 18)');
        arc.setAttribute('stroke',color);
        ring.append(arc);
    }
    button.append(ring);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let slide, turn = 60 - 120 * available[0];
    ring.style.transform = `rotate(${turn}deg)`;
    const panel = element('div','soul-glossary');
    panel.id = card.id+'-glossary';
    button.setAttribute('aria-controls',panel.id);
    panel.setAttribute('aria-live','polite');
    button.setAttribute('aria-expanded','true');
    function show(index) {
        const group = available[index];
        const next = (index + 1) % available.length;
        const label = available.length === 1 ? headings[group] : '切換至' + headings[available[next]];
        button.title = label;
        button.setAttribute('aria-label',label);
        button.className = 'soul-cycle tone-'+group;
        const animate = button.isConnected && !motion.matches;
        const from = animate ? panel.getBoundingClientRect().height : 0;
        slide?.cancel();
        turn -= ((turn - (60 - 120 * group)) % 360 + 360) % 360;
        ring.style.transform = 'rotate('+turn+'deg)';
        const content = document.createDocumentFragment();
        content.append(element('strong','',headings[group]));
        for (const [name, definitions] of groups[group]) {
            content.append(element('b','',name));
            for (const definition of definitions) content.append(element('div','',definition));
        }
        panel.className = 'soul-glossary tone-'+group;
        panel.replaceChildren(content);
        if (animate) {
            const to = panel.getBoundingClientRect().height;
            slide = panel.animate({height:[from+'px',to+'px']},
                {duration:320,easing:'cubic-bezier(.22,.75,.24,1)'});
            for (const child of panel.children) {
                child.animate({opacity:[.45,1],transform:['translateY(4px)','translateY(0)']},
                    {duration:220,easing:'cubic-bezier(.2,.7,.25,1)'});
            }
        }
        button.onclick = next === index ? null : () => show(next);
    }

    if (card.id === 'peak-soul') {
        function setAction(label, action) {
            button.title = label;
            button.setAttribute('aria-label', label);
            button.onclick = action;
        }
        function closeGlossary() {
            slide?.cancel();
            panel.hidden = true;
            panel.style.display = 'none';
            button.className = 'soul-cycle tone-'+available[0];
            button.setAttribute('aria-expanded','false');
            setAction('展開'+headings[available[0]], () => openGlossary(0));
        }
        function openGlossary(i) {
            panel.hidden = false;
            panel.style.removeProperty('display');
            button.setAttribute('aria-expanded','true');
            show(i);
            if (i+1 === available.length) setAction('收合名詞解釋', closeGlossary);
            else button.onclick = () => openGlossary(i+1);
        }
        closeGlossary();
        bar.append(button);
        card.append(bar,panel);
        return;
    }
    if (available.length === 1) button.setAttribute('aria-disabled','true');
    show(0);
    bar.append(button);
    card.append(bar,panel);
}


export function atlasMatches(text,record,convert){
    const marked = new Map();
    for (const match of (record.analyze_desc || '').matchAll(/\[color=#([a-f0-9]{6})\]([^[]+)\[\/color\]/gi)) {
        marked.set(convert(match[2].trim()), colors.indexOf(match[1].toLowerCase()));
    }

    const candidates = marked.size ? [...marked.keys()].sort(byLength) : legacy;
    const names = candidates.filter(name => name && dictionary.has(name) && text.includes(name));

 const hits=[];
 for(let i=0;i<text.length;i++){
   const name=names.find(n=>text.startsWith(n,i));
   if(!name)continue;
   const variants=dictionary.get(name);
   hits.push({i,name,group:variants.has(marked.get(name))?marked.get(name):variants.keys().next().value});
   i+=name.length-1;
 }
 return hits;
}
