// Package the static ES module graph and DSP without a server or third-party tooling.
import { readFileSync, writeFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const modules = {};
function collect(name) {
  if (name in modules) return;
  const source = read('public/js/' + name);
  modules[name] = source;
  for (const m of source.matchAll(/from ['"]\.\/([\w.-]+\.js)['"]/g)) collect(m[1]);
}
collect('app.js');
collect('dsp-worklet.js');
modules['app.js'] = modules['app.js'].replace("if ('serviceWorker' in navigator)", "if (false)");
function boot(sources) {
  const urls = new Map();
  function url(name) {
    if (!urls.has(name)) {
      const code = sources[name]
        .replace(/from ['"]\.\/([\w.-]+\.js)['"]/g, (_, dependency) => 'from "' + url(dependency) + '"')
        .replace("'/js/dsp-worklet.js'", () => JSON.stringify(url('dsp-worklet.js')));
      urls.set(name, URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    }
    return urls.get(name);
  }
  import(url('app.js')).catch(error => {
    document.body.prepend('Unable to open Phaser in this browser. ' + error.message);
  });
}
const js = '(' + boot.toString() + ')(' + JSON.stringify(modules).replaceAll('<', '\\u003c') + ')';
const html = read('index.html')
  .replace(/<link\b[^>]*>/g, '')
  .replace('</head>', () => '<style>' + read('public/css/styles.css') + '</style></head>')
  .replace('<script type="module" src="/js/app.js"></script>', () => '<script>' + js + '</script>');
if (!html.includes(js)) throw new Error('Missing app entry point');
writeFileSync('Phaser-Wave-2.0.html', html);
