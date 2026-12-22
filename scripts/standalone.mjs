// Bundle Phaser's named ES imports as private closures. No runtime module
// requests, dynamic import, eval or blob URLs are needed to start playback.
import { readFileSync, writeFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const modules = new Map();
function collect(name) {
  if (modules.has(name)) return;
  const names = [];
  const source = read('public/js/' + name)
    .replace(/^import\s*\{([^}]+)\}\s*from '\.\/([\w.-]+\.js)';/gm, (_, bindings, dependency) => {
      collect(dependency);
      return 'const {' + bindings + '} = modules[' + JSON.stringify(dependency) + '];';
    })
    .replace(/^export ((?:async )?(?:class|function|const) (\w+))/gm, (_, declaration, id) => {
      names.push(id);
      return declaration;
    })
    .replace(/^export \{ PhaserApp \};/m, '')
    .replace("if ('serviceWorker' in navigator)", 'if (false)')
    .replace("'/js/dsp-worklet.js'", 'workletURL()');
  if (/^(import|export)\s/m.test(source)) throw new Error('Unsupported module syntax in ' + name);
  modules.set(name,'modules[' + JSON.stringify(name) + '] = (() => {\n' + source +
    '\nreturn {' + names.join(',') + '};\n})();');
}
collect('app.js');
const js = `(() => {
  'use strict';
  const modules = {};
  let url;
  function workletURL() {
    return url || (url = URL.createObjectURL(new Blob([${JSON.stringify(read('public/js/dsp-worklet.js'))}], {type:'text/javascript'})));
  }
  const notice = document.getElementById('mobileStatus');
  function report(error) {
    notice.hidden = false;
    notice.textContent = 'Phaser 2.6.0 · ' + String(error?.message || error || 'Startup failed').slice(0,180);
  }
  window.addEventListener('error', event => report(event.error || event.message));
  window.addEventListener('unhandledrejection', event => report(event.reason));
  document.addEventListener('DOMContentLoaded', () => { notice.hidden = true; }, {once:true});
  ${[...modules.values()].join('\n')}
})();`.replace(/<\/script/gi, '<\\/script');
const css = read('public/css/styles.css').replace(/url\('(\/fonts\/[\w-]+\.woff2)'\)/g, (_, path) => {
  const bytes = readFileSync(new URL('../public' + path, import.meta.url));
  return 'url(data:font/woff2;base64,' + bytes.toString('base64') + ')';
});
const html = read('index.html')
  .replace(/<link\b[^>]*>/g, '')
  .replace('</head>', () => '<style>/*' + read('public/fonts/LICENSE.txt') + '*/\n' + css + '</style></head>')
  .replace('<body>', '<body><div id="mobileStatus" role="status" style="position:sticky;top:0;z-index:99;background:#392b25;color:#fff;padding:10px">Opening Phaser 2.6.0… If this stays here, open the downloaded HTML in a browser with JavaScript enabled.</div>')
  .replace('<script type="module" src="/js/app.js"></script>', () => '<script>' + js + '</script>');
if (!html.includes(js)) throw new Error('Missing app entry point');
writeFileSync('Phaser-Wave-2.6.0.html', html);
