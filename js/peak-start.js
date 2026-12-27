// Start peak requests in parallel with the app's module graph.
(() => {
  let id = '4942';
  try {
    const last = localStorage.getItem('seer7.lastCatalog');
    if (last && last !== 'peak' && new URLSearchParams(location.search).get('catalog') !== 'peak') return;
    const selected = location.hash.slice(1) || JSON.parse(localStorage.getItem('seer7.peak.lastVisit') || 'null')?.sel;
    if (/^[1-9]\d{0,5}$/.test(selected)) id = String(selected);
  } catch {}
  function preload(path, as='fetch') {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = as;
    if (as === 'fetch') link.crossOrigin = 'anonymous';
    link.href = './' + path;
    document.head.append(link);
  }
  for (const file of ['catalog.json.bin','defaults.json','panel.html','peak.css']) preload('assets/peak/'+file);
  for (const file of ['soulmark-images.json','peak-rules.json']) preload('data/offline/'+file);
  preload('data/offline/details/'+id+'.json.bin');
  if (!navigator.connection?.saveData && id==='4942') preload('assets/offline/monster/body/4942.webp','image');
})();