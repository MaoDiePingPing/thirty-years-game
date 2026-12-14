/* m90-test.js — M90 教程点击链路：立项推进、跳过委托一键退出、暂停不锁按钮
   用法：node tools/m90-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const store = {};
function makeEl(){ return { innerHTML:'', textContent:'', value:'', style:{},
  classList:{ _s:new Set(), add(c){this._s.add(c);}, remove(c){this._s.delete(c);}, contains(c){return this._s.has(c);} },
  _h:{}, addEventListener(ev,fn){ this._h[ev]=fn; },
  closest(){ return null; }, getAttribute(){ return null; }, hasAttribute(){ return false; },
  setAttribute(){}, removeAttribute(){}, scrollIntoView(){}, querySelector(){ return makeEl(); }, querySelectorAll(){ return []; },
  appendChild(){}, remove(){}, ownerDocument:{ createElementNS(){return makeEl();}, createElement(){return makeEl();} } }; }
const els = {};
function getEl(k){ if(!els[k]) els[k]=makeEl(); return els[k]; }
const docListeners = {};
const sandbox = { console, Math, process, Date, JSON, setTimeout(){}, clearTimeout(){},
  setInterval(){ return 1; }, clearInterval(){},
  window:{ confirm(){ return true; } },
  document:{ getElementById:getEl, querySelector:k=>getEl(k), querySelectorAll:()=>[],
    addEventListener(ev,fn){ docListeners[ev]=fn; },
    createElement(){ return makeEl(); }, createElementNS(){ return makeEl(); }, body:getEl('body') },
  localStorage:{ getItem:k=>(k in store?store[k]:null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];} } };
vm.createContext(sandbox);
['engine.js','spirits.js','decisions.js','m82chains.js','narrative.js','achievements.js','advisor.js','nuclear.js','endings.js','worldline.js',
 'nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js',
 'war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js',
 'globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js','ledger.js','agenda.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext('globalThis.newGame=newGame;globalThis.focusStart=focusStart;globalThis.WAR=WAR;', sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT,'ui.js'),'utf8'), sandbox);
vm.runInContext('globalThis.SPOT=SPOT;globalThis.TIMER=TIMER;', sandbox);
const SPOT = sandbox.SPOT, TIMER = sandbox.TIMER;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* 挂一个新局到全局 G，SPOT.done()/poll() 读它 */
const G = sandbox.newGame('China', null);
vm.runInContext('globalThis.G=G;', sandbox);
sandbox.G = G;
const p = G.countries[0];

console.log('\n--- T1 教程启动与立项推进 ---');
(function(){
  SPOT.start();
  check('T1 start 后停在第 0 步', SPOT.step===0, 'step='+SPOT.step);
  /* M92 灰罩永久关闭：spotlight 必须 none，只有清单面板显示 */
  check('T1 灰罩 display:none 不压屏', getEl('spotlight').style.display==='none', 'mask='+getEl('spotlight').style.display);
  check('T1 清单面板显示', getEl('spotTip').style.display==='block', '');
  /* 模拟立项成功：focusStart 置 F.active，显式推进 */
  const r = sandbox.focusStart(G, p, 'foundation');
  check('T1 立项 focusStart 返回 ok', r.ok===true, r.msg);
  check('T1 F.active 落盘', p.focus && p.focus.active==='foundation', 'active='+(p.focus&&p.focus.active));
  if(SPOT.step===0 && SPOT.steps[0].done()) SPOT.advance();
  check('T1 立项成功推进到第 1 步', SPOT.step===1, 'step='+SPOT.step);
})();

console.log('\n--- T2 跳过按钮委托一键退出 ---');
(function(){
  /* 重置到第 0 步再测跳过 */
  SPOT.step = 0; SPOT.dismissed = false; SPOT._suspended = null; SPOT.show();
  check('T2 委托监听已挂载', typeof docListeners.click==='function', '');
  /* 模拟真实点击 #spotSkip：target.closest('#spotSkip') 命中 */
  const fakeTarget = { closest(sel){ return sel==='#spotSkip' ? fakeTarget : null; } };
  docListeners.click({ target: fakeTarget });
  check('T2 跳过置 dismissed', SPOT.dismissed===true, '');
  check('T2 跳过步长越过末尾', SPOT.step >= SPOT.steps.length, 'step='+SPOT.step);
  check('T2 跳过后面板解除', getEl('spotlight').style.display==='none' && getEl('spotTip').style.display==='none', '');
})();

console.log('\n--- T3 跳过之后 resume 不得复活教程 ---');
(function(){
  SPOT._suspended = 0;
  SPOT.resume();
  check('T3 dismissed 后 resume 不重开', SPOT.dismissed===true && SPOT.step>=SPOT.steps.length, 'step='+SPOT.step);
})();

console.log('\n--- T4 默认暂停不锁立项按钮 ---');
(function(){
  check('T4 TIMER 默认暂停', TIMER.isPaused()===true, '');
  /* 暂停态下 focusStart 仍可成功，证明暂停只挡自动推进不挡点击 */
  const G2 = sandbox.newGame('China', null); const p2 = G2.countries[0];
  const r = sandbox.focusStart(G2, p2, 'foundation');
  check('T4 暂停态立项仍 ok', r.ok===true, r.msg);
})();

console.log('\n--- T5 清单打勾：召见/地图浏览标记驱动 done() ---');
(function(){
  SPOT.dismissed = false; SPOT.step = 0;
  check('T5 未召见时第 2 步未完成', SPOT.steps[1].done()===false, '');
  vm.runInContext('G._metMinister = true;', sandbox);
  check('T5 召见标记后第 2 步 done()', SPOT.steps[1].done()===true, '');
  check('T5 未点地图时第 3 步未完成', SPOT.steps[2].done()===false, '');
  vm.runInContext('G._browsedMap = true;', sandbox);
  check('T5 地图标记后第 3 步 done()', SPOT.steps[2].done()===true, '');
  SPOT.renderList();
  const html = getEl('spotTip').innerHTML;
  check('T5 清单渲染三行任务', (html.match(/☐|✅/g)||[]).length>=3, 'marks='+(html.match(/☐|✅/g)||[]).length);
})();

console.log('\n=== m90-test: '+pass+' PASS / '+fail+' FAIL ===');
process.exit(fail?1:0);
