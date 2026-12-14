/* m91-test.js — M91 显示层：教程文案非空、深色对比度、立项按钮文案存在
   用法：node tools/m91-test.js */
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
vm.runInContext('globalThis.newGame=newGame;globalThis.focusStart=focusStart;', sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT,'ui.js'),'utf8'), sandbox);
vm.runInContext('globalThis.SPOT=SPOT;', sandbox);
const SPOT = sandbox.SPOT;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* 相对亮度 + 对比度（WCAG） */
function lum(hex){
  const m=hex.replace('#','');
  const ch=[0,2,4].map(i=>parseInt(m.substr(i,2),16)/255)
    .map(v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4));
  return 0.2126*ch[0]+0.7152*ch[1]+0.0722*ch[2];
}
function ratio(fg,bg){ const a=lum(fg),b=lum(bg); return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05); }

console.log('\n--- T1 教程每步文案非空 ---');
SPOT.steps.forEach((s,i)=>{
  check('T1 第'+(i+1)+'步提示文案非空', typeof s.tip==='string' && s.tip.trim().length>0, 'len='+(s.tip||'').length);
});

console.log('\n--- T2 深色配色对比度 ≥4.5 ---');
check('T2 羊皮纸字 #e9dfc6 对深底 #1b2330 可读', ratio('#e9dfc6','#1b2330')>=4.5, 'ratio='+ratio('#e9dfc6','#1b2330').toFixed(2));
check('T2 次级字 #b6ad95 对深底可读', ratio('#b6ad95','#1b2330')>=3.0, 'ratio='+ratio('#b6ad95','#1b2330').toFixed(2));
check('T2 金描边 #c9a44e 对深底可读', ratio('#c9a44e','#1b2330')>=3.0, 'ratio='+ratio('#c9a44e','#1b2330').toFixed(2));

console.log('\n--- T3 立项按钮文案与挂载点 ---');
const uiSrc = fs.readFileSync(path.join(ROOT,'ui.js'),'utf8');
check('T3 国策树渲染 data-focus 立项按钮', uiSrc.includes('data-focus') && uiSrc.includes('立 项'), '');
check('T3 提示条容器 spotTip 存在于 index.html', fs.readFileSync(path.join(ROOT,'index.html'),'utf8').indexOf('id="spotTip"')>=0, '');

console.log('\n--- T4 空文案兜底不渲染空容器 ---');
(function(){
  const saved = SPOT.steps[0].tip;
  SPOT.steps[0].tip = '';
  SPOT.step = 0; SPOT.show();
  const tip = getEl('spotTip');
  check('T4 空文案不炸，innerHTML 非空', tip.innerHTML && tip.innerHTML.length>0, 'len='+(tip.innerHTML||'').length);
  check('T4 跳过引导按钮常驻', tip.innerHTML.indexOf('跳过引导')>=0, '');
  SPOT.steps[0].tip = saved;
})();

console.log('\n=== m91-test: '+pass+' PASS / '+fail+' FAIL ===');
process.exit(fail?1:0);
