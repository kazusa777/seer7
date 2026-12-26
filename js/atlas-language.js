import {catalog} from './local-data.js';

// Translate display nodes only. Preserve the exact original, including rare names
// that would not survive a round trip through simplified Chinese.
export function initLanguage({convertToSimplifiedChinese: simplify, convertToTraditionalChinese: traditional}) {
    const key = 'seer-ui-language';
    const button = document.createElement('button');
    button.id = 'atlas-language';
    button.type = 'button';
    document.getElementById('atlas-theme').after(button);
    const originals = new WeakMap();
    const names = new Map();
    const attributes = ['title','aria-label','placeholder','alt'];
    const skip = 'script,style,textarea,[contenteditable=true],[translate=no],.dnote,.cnote,.ld-name,.ld-title,option:not([value]),#atlas-language';
    let simplified = false;
    let dictionary;
    let frameDocument;

    function convert(node, field) {
        const current = field ? node.getAttribute(field) : node.data;
        if (!current || !/[\u3400-\u9fff]/.test(current)) return;
        const store = originals.get(node);
        const pair = store?.get(field);
        const source = pair?.display === current ? pair.source : current;
        const result = simplified ? names.get(source) ?? simplify(source) : source;
        if (result === current) return;
        if (!store) originals.set(node,new Map());
        originals.get(node).set(field,{source,display:result});
        if (field) node.setAttribute(field,result);
        else node.data = result;
    }
    function visit(node) {
        if (node.nodeType === 3) return convert(node,'');
        if (node.nodeType !== 1 || node.matches(skip)) return;
        for (const attr of attributes) if (node.hasAttribute(attr)) convert(node,attr);
        for (const child of node.childNodes) visit(child);
    }
    const observer = new MutationObserver(records => {
        for (const r of records) {
            const parent = r.target.nodeType === 3 ? r.target.parentElement : r.target;
            if (!parent?.isConnected || parent.closest(skip)) continue;
            if (r.type === 'childList') r.addedNodes.forEach(visit);
            else convert(r.target,r.attributeName || '');
        }
    });
    function refresh() {
        observer.disconnect();
        for (const doc of [document,frameDocument]) {
            if (!doc?.body) continue;
            doc.documentElement.lang = simplified ? 'zh-Hans' : 'zh-Hant';
            for (const root of [doc.body,doc.querySelector('title')]) {
                if (!root) continue;
                visit(root);
                if (simplified) observer.observe(root,{subtree:true,childList:true,characterData:true,attributeFilter:attributes});
            }
        }
    }
    function render() {
        button.textContent = simplified ? '简体' : '繁體';
        button.title = simplified ? '切换为繁体中文' : '切換為簡體中文';
        button.setAttribute('aria-label',button.title);
        refresh();
        if (simplified && !dictionary) {
            dictionary = Promise.allSettled(['pet','pet_skin','mintmark','element_type_combination'].map(async resource => {
                for (const {name} of await catalog(resource)) {
                    if (name) names.set(traditional(name),name);
                }
            })).then(() => { if (simplified) refresh(); });
        }
    }
    button.addEventListener('click', () => {
        simplified = !simplified;
        try { localStorage.setItem(key,simplified ? 'zh-Hans' : 'zh-Hant'); } catch {}
        render();
    });
    try { simplified = localStorage.getItem(key) === 'zh-Hans'; } catch {}
    render();
    return frame => frame.addEventListener('load', () => {
        frameDocument = frame.contentDocument;
        refresh();
    });
}
