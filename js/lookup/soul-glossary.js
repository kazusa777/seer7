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
    const marked = new Map();
    for (const match of (record.analyze_desc || '').matchAll(/\[color=#([a-f0-9]{6})\]([^[]+)\[\/color\]/gi)) {
        marked.set(convert(match[2].trim()), colors.indexOf(match[1].toLowerCase()));
    }
    const text = description.textContent;
    const candidates = marked.size ? [...marked.keys()].sort(byLength) : legacy;
    const names = candidates.filter(name => name && dictionary.has(name) && text.includes(name));
    const groups = headings.map(() => new Map());
    const content = document.createDocumentFragment();
    let start = 0;
    for (let i=0; i<text.length; i++) {
        const name = names.find(n => text.startsWith(n,i));
        if (!name) continue;
        const variants = dictionary.get(name);
        const group = variants.has(marked.get(name)) ? marked.get(name) : variants.keys().next().value;
        groups[group].set(name, variants.get(group));
        content.append(text.slice(start,i), element('span','soul-tone tone-'+group,name));
        start = i + name.length;
        i = start - 1;
    }
    const available = [0,1,2].filter(i => groups[i].size);
    if (!available.length) return;
    content.append(text.slice(start));
    description.replaceChildren(content);
    const bar = element('div','soul-tools');
    for (const tag of tags[record.id] || []) bar.append(element('span','soul-tag',tag));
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
    function show(index) {
        const group = available[index];
        const open = group !== undefined;
        const next = available[index+1];
        const label = next === undefined ? '收合名詞解釋' : '顯示'+headings[next];
        button.title = label;
        button.setAttribute('aria-label',label);
        button.setAttribute('aria-expanded',String(open));
        button.className = 'soul-cycle'+(open ? ' tone-'+group : '');
        const from = panel.getBoundingClientRect().height;
        slide?.cancel();
        const animate = button.isConnected && !motion.matches;
        if (button.isConnected) {
            turn -= ((turn - (open ? 60 - 120*group : 0)) % 360 + 360) % 360;
            ring.style.transform = 'rotate('+turn+'deg)';
        }
        function hide() {
            panel.hidden = true;
            panel.replaceChildren();
        }
        if (open) {
            panel.hidden = false;
            panel.replaceChildren();
            panel.className = 'soul-glossary tone-'+group;
            panel.append(element('strong','',headings[group]));
            for (const [name, definitions] of groups[group]) {
                panel.append(element('b','',name));
                for (const definition of definitions) panel.append(element('div','',definition));
            }
        }
        if (animate) {
            const to = open ? panel.getBoundingClientRect().height : 0;
            slide = panel.animate([
                {height:from+'px', opacity:open ? (from ? .65 : 0) : 1, transform:'translateY('+(open ? -5 : 0)+'px)'},
                {height:to+'px', opacity:open ? 1 : 0, transform:'translateY('+(open ? 0 : -5)+'px)'}
            ], {duration:open ? 260 : 175, easing:'cubic-bezier(.22,.8,.3,1)'});
            if (!open) slide.onfinish = hide;
        } else if (!open) hide();
        button.onclick = () => show(next === undefined ? -1 : index+1);
    }
    show(0);
    bar.append(button);
    card.append(bar,panel);
}

