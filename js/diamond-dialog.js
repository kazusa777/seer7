const dialog = document.getElementById('diamond-dialog');
const frame = dialog.querySelector('iframe');

function syncTheme() {
  const root = frame.contentDocument.documentElement;
  const site = getComputedStyle(document.body);
  root.dataset.theme = document.body.dataset.theme;
  for (const key of ['paper', 'soft', 'edge', 'text', 'muted', 'primary']) {
    root.style.setProperty('--site-' + key, site.getPropertyValue('--' + key));
  }
  root.style.setProperty('--site-bg', site.backgroundColor);
}

frame.addEventListener('load', () => {
  syncTheme();
  frame.contentDocument.addEventListener('keydown', event => {
    if (event.key === 'Escape') dialog.close();
  });
});
document.getElementById('diamond-open').addEventListener('click', () => {
  if (!frame.src) frame.src = './diamond.html';
  else syncTheme();
  dialog.showModal();
});
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
