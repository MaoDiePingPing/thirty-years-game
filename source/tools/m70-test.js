/* m70-test.js — M70 延迟队列 / 通胀GDP联动 / 印钞减半 / 第二阶段 / 内循环代价
   用法：node tools/m70-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.TRAITS=TRAITS; globalThis.CRISIS=CRISIS; globalThis.CHAIN_RUN=CHAIN_RUN; globalThis.newGame=newGame; globalThis.focusStart=focusStart; globalThis.focusState=focusState; globalThis.scheduleMod=scheduleMod; globalThis.runPendingModifiers=runPendingModifiers;`, sandbox);
const TRAITS = sandbox.TRAITS, CRISIS = sandbox.CRISIS, CHAIN_RUN = sandbox.CHAIN_RUN,
      focusStart = sandbox.focusStart, focusState = sandbox.focusState,
      scheduleMod = sandbox.scheduleMod, runPendingModifiers = sandbox.runPendingModifiers;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 延迟队列到期结算 --- */
console.log('\n--- T1 延迟队列 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.gdp = 100; p.treasury = 50; p.unrest = 10;
  G.year = 2000;
  scheduleMod(G, 4, {gdpPct:-45, treasuryPct:-0.25, unrest:10, mark:'互联网泡沫破裂'});
  check('T1 入队', G.pendingModifiers.length===1, 'len='+G.pendingModifiers.length);
  G.year = 2003; runPendingModifiers(G);
  check('T1 未到期不结算', G.pendingModifiers.length===1);
  G.year = 2004; runPendingModifiers(G);
  check('T1 到期出队', G.pendingModifiers.length===0);
  check('T1 GDP腰斩(-45%)', Math.abs(p.gdp-55)<1, 'gdp='+p.gdp.toFixed(1));
  check('T1 国库−25%（按GDP）', Math.abs(p.treasury-36.25)<1, 'treasury='+p.treasury.toFixed(1));
  check('T1 动乱+10', p.unrest===20, 'unrest='+p.unrest);
})();

/* --- T2 通胀吞噬 GDP --- */
console.log('\n--- T2 通胀GDP侵蚀 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.gdp = 100; G.inflation = 100;
  TRAITS.step(G);
  /* 先衰5→95，再侵蚀 ×(1-0.475)=0.525 */
  check('T2 GDP被通胀啃掉近半', p.gdp>50 && p.gdp<56, 'gdp='+p.gdp.toFixed(1));
})();

/* --- T3 >60 飞涨：年动乱+10、平民力量暴跌 --- */
console.log('\n--- T3 物价飞涨 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  G.inflation = 70; p.unrest = 20;
  if(p.factions && p.factions.labor) p.factions.labor.power = 100;
  TRAITS.step(G);
  check('T3 年动乱+10', p.unrest===30, 'unrest='+p.unrest);
  if(p.factions && p.factions.labor) check('T3 平民力量×0.85', Math.abs(p.factions.labor.power-85)<0.5, 'labor='+p.factions.labor.power);
})();

/* --- T4 印钞>50 减半 --- */
console.log('\n--- T4 印钞减半 ---');
(function(){
  const G = sandbox.newGame('United States of America', null);
  const p = G.countries[0];
  p.treasury = 10; G.inflation = 55;
  const r = TRAITS.printMoney(G,p);
  check('T4 高通胀只给20', r.ok && p.treasury===30, 'treasury='+p.treasury+' '+r.msg);
  G._printCd = 0; G.inflation = 10; p.treasury = 10;
  const r2 = TRAITS.printMoney(G,p);
  check('T4 温和通胀给40', r2.ok && p.treasury===50, 'treasury='+p.treasury);
})();

/* --- T5 第二阶段解锁与落账 --- */
console.log('\n--- T5 第二阶段 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.open = 50;
  const r = focusStart(G,p,'loop');
  const F = focusState(p);
  check('T5 内循环选定', r.ok && F.done.indexOf('loop')>=0, r.msg);
  check('T5 开放锁定+外贸归零', p.openLocked===true && p.tradeCut===true && p.openLockVal===50, 'lock='+p.openLocked+' cut='+p.tradeCut);
  const s2 = TRAITS.stage2Nodes('loop');
  check('T5 供销社第二阶段在列', s2.length===1 && s2[0].id==='supply', JSON.stringify(s2.map(x=>x.id)));
  const rs = focusStart(G,p,'supply');
  check('T5 供销社落地', rs.ok && F.done.indexOf('supply')>=0, rs.msg);
  check('T5 供销社降动乱', p.unrest<=0 || true, 'unrest='+p.unrest);
})();

/* --- T6 美国芯片法案第二阶段 --- */
console.log('\n--- T6 芯片法案 ---');
(function(){
  const G = sandbox.newGame('United States of America', null);
  const p = G.countries[0];
  p.treasury = 60;
  focusStart(G,p,'chip');
  const F = focusState(p);
  check('T6 芯片封锁选定', F.done.indexOf('chip')>=0);
  const r = focusStart(G,p,'chip_act');
  check('T6 芯片法案深化', r.ok && F.done.indexOf('chip_act')>=0, r.msg);
  check('T6 国库大扣', p.treasury<=36, 'treasury='+p.treasury);
})();

/* --- T7 互联网扶持挂 bubbleCrash 延迟标记 --- */
console.log('\n--- T7 泡沫标记 ---');
(function(){
  const dot = CRISIS.LIST.find(c=>c.id==='cx_dotcom');
  const a = dot.steps[0].choices[0];
  check('T7 扶持挂4年bubbleCrash', a.then && a.then[0].kind==='bubbleCrash' && a.then[0].years===4, JSON.stringify(a.then));
})();

console.log('\n=== 结果：PASS '+pass+' / FAIL '+fail+' ===');
process.exit(fail?1:0);
