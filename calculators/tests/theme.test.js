const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
function walk(dir) { return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]); }
const pages = walk(root).filter(p=>p.endsWith('.html') && !p.includes(`${path.sep}tools${path.sep}partials${path.sep}`));
test('all public HTML pages load the shared theme stylesheet and controller',()=>{
  assert.equal(pages.length,49);
  for (const file of pages) { const html=fs.readFileSync(file,'utf8'); assert.match(html,/href="\/theme\.css\?v=20261227"/,path.relative(root,file)); assert.match(html,/src="\/theme\.js\?v=20261227"/,path.relative(root,file)); }
});
test('shared theme controller persists a single site-wide preference and syncs tabs',()=>{
  const js=fs.readFileSync(path.join(root,'theme.js'),'utf8');
  assert.match(js,/palladium-theme-v1/); assert.match(js,/localStorage\.setItem\(KEY, mode\)/); assert.match(js,/addEventListener\('storage'/); assert.match(js,/prefers-color-scheme: dark/); assert.match(js,/meta\[name=\"theme-color\"\]/); assert.match(js,/querySelector\('.header-tools'\)/);
});
test('shared theme CSS defines accessible light and dark palettes for site and tools',()=>{
  const css=fs.readFileSync(path.join(root,'theme.css'),'utf8');
  assert.match(css,/:root\[data-theme="dark"\]/); assert.match(css,/--paper:/); assert.match(css,/--surface:/); assert.match(css,/\.palladium-theme-toggle:focus-visible/);
  for (const selector of ['.section-light','.section-white','.form-card','.filters','.acc','.finder','.hook-band.soft','.l-card']) assert.ok(css.includes(selector), `dark theme missing ${selector}`);
});
test('legacy calculator-specific theme persistence has been removed',()=>{
  for (const file of ['calculators/index.html','calculators/contractor/index.html']) {
    const html=fs.readFileSync(path.join(root,file),'utf8');
    assert.doesNotMatch(html,/palladium-calculator-theme-v1|palladium-contractor-theme/);
    assert.doesNotMatch(html,/applyTheme\(savedTheme\)|themeBtn'\)\.onclick/);
  }
});
test('theme controller applies system mode, toggles, persists and responds to cross-tab changes',()=>{
  const vm=require('node:vm');
  const source=fs.readFileSync(path.join(root,'theme.js'),'utf8');
  const store=new Map(); const handlers={}; const buttonHandlers={};
  const button={dataset:{},setAttribute(k,v){this[k]=v;},addEventListener(k,fn){buttonHandlers[k]=fn;}};
  const rootEl={dataset:{}};
  const media={matches:false,addEventListener(k,fn){handlers.media=fn;}};
  const win={matchMedia(){return media;},addEventListener(k,fn){handlers[k]=fn;}};
  const doc={documentElement:rootEl,readyState:'complete',getElementById(id){return id==='themeToggle'?button:null;},querySelector(){return null;},addEventListener(){}};
  const ctx={window:win,document:doc,localStorage:{getItem(k){return store.has(k)?store.get(k):null;},setItem(k,v){store.set(k,v);}},matchMedia:win.matchMedia,console};
  vm.runInNewContext(source,ctx);
  assert.equal(rootEl.dataset.theme,'light');
  buttonHandlers.click();
  assert.equal(rootEl.dataset.theme,'dark');
  assert.equal(store.get('palladium-theme-v1'),'dark');
  store.set('palladium-theme-v1','light'); handlers.storage({key:'palladium-theme-v1'});
  assert.equal(rootEl.dataset.theme,'light');
});


test('main calculator mode buttons expose exactly one selected state and explicit styling state',()=>{
  const html=fs.readFileSync(path.join(root,'calculators/index.html'),'utf8');
  assert.match(html,/id="simpleMode"[^>]*aria-pressed="false"[^>]*data-selected="false"/);
  assert.match(html,/id="proMode"[^>]*aria-pressed="true"[^>]*data-selected="true"/);
  assert.match(html,/dataset\.selected=String\(selected\)/);
  assert.match(html,/setAttribute\('aria-pressed',String\(selected\)\)/);
  const css=fs.readFileSync(path.join(root,'theme.css'),'utf8');
  assert.match(css,/#simpleMode\[aria-pressed="false"\]/);
  assert.match(css,/#proMode\[aria-pressed="false"\]/);
  assert.match(css,/#simpleMode\[aria-pressed="true"\]/);
  assert.match(css,/#proMode\[aria-pressed="true"\]/);
});
