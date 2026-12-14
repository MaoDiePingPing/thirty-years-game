/* m65-test.js — M69 通胀模型 / 国策分支互斥 / 时代事件门控 / applyEffects 新键
   用法：node tools/m65-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.TRAITS=TRAITS; globalThis.ERA=ERA; globalThis.CRISIS=CRISIS; globalThis.CHAIN_RUN=CHAIN_RUN; globalThis.newGame=newGame; globalThis.focusStart=focusStart; globalThis.focusState=focusState;`, sandbox);
const TRAITS = sandbox.TRAITS, ERA = sandbox.ERA, CRISIS = sandbox.CRISIS,
      CHAIN_RUN = sandbox.CHAIN_RUN, focusStart = sandbox.focusStart, focusState = sandbox.focusState;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 印钞通胀模型 --- */
console.log('\n--- T1 通胀模型 ---');
(function(){
  const G = sandbox.newGame('United States of America', null);
  const p = G.countries[0];
  p.treasury = 50; p.unrest = 10;
  const r = TRAITS.printMoney(G,p);
  check('T1 印钞通胀+15', r.ok && G.inflation===15, 'inflation='+G.inflation);
  check('T1 ≤30 不涨价', TRAITS.priceScale(G,100)===100, 'scale='+TRAITS.priceScale(G,100));
  G.inflation = 40;
  check('T1 >30 等比涨价', TRAITS.priceScale(G,100)===140, 'scale='+TRAITS.priceScale(G,100));
  p.politicalCapital = 10; p.unrest = 20;
  const rs = TRAITS.suppressPrice(G,p);
  check('T1 强压物价10PC', rs.ok && G.inflation===10 && p.politicalCapital===0 && p.unrest===12, 'infl='+G.inflation+' pc='+p.politicalCapital+' unrest='+p.unrest);
  TRAITS.step(G);
  check('T1 通胀年衰5%', G.inflation===5, 'inflation='+G.inflation);
  G.inflation = 70; p.unrest = 20;
  TRAITS.step(G);
  check('T1 >60 物价飞涨动乱+10', p.unrest===30, 'unrest='+p.unrest);
})();

/* --- T2 乾国分支互斥 --- */
console.log('\n--- T2 国策分支互斥 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.politicalCapital = 5; p.gdpShock = 0;
  const r = focusStart(G,p,'road');
  const F = focusState(p);
  check('T2 一带一路选定', r.ok && F.done.indexOf('road')>=0, r.msg);
  check('T2 PC+8', p.politicalCapital===13, 'pc='+p.politicalCapital);
  check('T2 gdpShock+0.03', Math.abs(p.gdpShock-0.03)<0.001, 'shock='+p.gdpShock);
  const r2 = focusStart(G,p,'reform');
  check('T2 深化改开被互斥锁', !r2.ok, r2.msg);
  const r3 = focusStart(G,p,'loop');
  check('T2 内循环被互斥锁', !r3.ok, r3.msg);
})();

/* --- T3 金融收割通胀落 G --- */
console.log('\n--- T3 金融收割 ---');
(function(){
  const G = sandbox.newGame('United States of America', null);
  const p = G.countries[0];
  G.inflation = 0; p.treasury = 10;
  const r = focusStart(G,p,'harvest');
  check('T3 金融收割选定', r.ok, r.msg);
  check('T3 国库+25', p.treasury===35, 'treasury='+p.treasury);
  check('T3 通胀+10落在G', G.inflation===10, 'inflation='+G.inflation);
})();

/* --- T4 时代事件门控 --- */
console.log('\n--- T4 时代事件门控 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const dot = CRISIS.LIST.find(c=>c.id==='cx_dotcom');
  const shale = CRISIS.LIST.find(c=>c.id==='cx_shale');
  const plague = CRISIS.LIST.find(c=>c.id==='cx_plague');
  check('T4 三事件在池', !!dot && !!shale && !!plague);
  G.year = 1995;
  check('T4 1990s互联网被门控', !CRISIS.condOk(dot,p,G));
  G.year = 2005;
  check('T4 2000s互联网放行', CRISIS.condOk(dot,p,G));
  check('T4 2000s页岩气被门控', !CRISIS.condOk(shale,p,G));
  G.year = 2015;
  check('T4 2010s页岩气放行', CRISIS.condOk(shale,p,G));
  check('T4 2010s大流行被门控', !CRISIS.condOk(plague,p,G));
  G.year = 2025;
  check('T4 2020s大流行放行', CRISIS.condOk(plague,p,G));
})();

/* --- T5 applyEffects 新键 gdpShock/pop --- */
console.log('\n--- T5 applyEffects ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.gdpShock = 0; p.pop = 40;
  CHAIN_RUN.applyEffects(p,{gdpShock:0.03,pop:-2},G,1);
  check('T5 gdpShock入账', Math.abs(p.gdpShock-0.03)<0.001, 'shock='+p.gdpShock);
  check('T5 人口−2', p.pop===38, 'pop='+p.pop);
})();

console.log('\n=== 结果：PASS '+pass+' / FAIL '+fail+' ===');
process.exit(fail?1:0);
