/* m76-m77-test.js — M76 战术选择（闪电战/消耗战/焦土/游击战）+ M77 内战分裂
   用法：node tools/m76-m77-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.WAR=WAR; globalThis.CIVIL=CIVIL; globalThis.DIPLO=DIPLO; globalThis.newGame=newGame;`, sandbox);
const WAR = sandbox.WAR, CIVIL = sandbox.CIVIL, DIPLO = sandbox.DIPLO;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

function pickEnemy(G){ return G.countries.find(c=>c.ai && c.alive); }
function warObj(G){ const ks = Object.keys(G.war||{}); return ks.length ? G.war[ks[0]] : null; }
function hostile(G,p,t){ DIPLO.set(G,p.id,t.id,-70); }

/* --- T1 闪电战：通过校验、存战术、双倍消耗 --- */
console.log('\n--- T1 闪电战 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const t = pickEnemy(G);
  p.treasury = 30;
  hostile(G,p,t);
  const d = WAR.declare(G, p.id, t.id);
  check('T1 宣战成功', d.ok, d.msg);
  const r = WAR.setTactic(G, p.id, 'blitz');
  check('T1 闪电战获批', r.ok, r.msg);
  const w = warObj(G);
  check('T1 战术落盘', w && w.tactic==='blitz', 'tactic='+(w&&w.tactic));
  const before = p.treasury;
  WAR.step(G);
  check('T1 国库额外再耗6', p.treasury <= before-6, 'treasury '+before+'→'+p.treasury);
  check('T1 战损加重', p.mil < 80, 'mil='+p.mil);
})();

/* --- T1b 闪电战门槛：国库不足被拒 --- */
console.log('\n--- T1b 闪电战门槛 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const t = pickEnemy(G);
  p.treasury = 5;
  hostile(G,p,t);
  WAR.declare(G, p.id, t.id);
  const r = WAR.setTactic(G, p.id, 'blitz');
  check('T1b 国库不足拒闪电战', !r.ok, r.msg);
})();

/* --- T2 消耗战：双方减半、敌方+5厌战+3动乱 --- */
console.log('\n--- T2 消耗战 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const t = pickEnemy(G);
  p.treasury = 30;
  hostile(G,p,t);
  WAR.declare(G, p.id, t.id);
  const r = WAR.setTactic(G, p.id, 'attrition');
  check('T2 消耗战获批', r.ok, r.msg);
  const exUnrest = t.unrest, exEx = G.warExhaustion||0;
  WAR.step(G);
  check('T2 敌方动乱+3', t.unrest >= exUnrest+3, 'unrest '+exUnrest+'→'+t.unrest);
  check('T2 厌战额外+5', (G.warExhaustion||0) >= exEx+5, 'ex='+exEx+'→'+G.warExhaustion);
})();

/* --- T3 焦土：弱军撤退毁工业、敌方倒贴 --- */
console.log('\n--- T3 焦土政策 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const t = pickEnemy(G);
  p.treasury = 30;
  hostile(G,p,t);
  WAR.declare(G, p.id, t.id);
  const w = warObj(G);
  w.front = 20;
  p.mil = 1; p.gdp = 5; p.ind = 30; p.tech = 0; p.stab = 0; p.warIntel = 0;
  t.mil = 80; t.gdp = 100; t.tech = 60; t.stab = 80;
  const r = WAR.setTactic(G, p.id, 'scorch');
  check('T3 焦土获批', r.ok, r.msg);
  const eT = t.treasury;
  const _r = sandbox.Math.random; sandbox.Math.random = ()=>0;
  WAR.step(G);
  sandbox.Math.random = _r;
  check('T3 我方工业被毁', p.ind < 30, 'ind='+p.ind);
  check('T3 敌方倒贴维稳', t.treasury <= eT-2, 'treasury '+eT+'→'+t.treasury);
})();

/* --- T4 游击战：弱国专属、敌军掉血+10厌战 --- */
console.log('\n--- T4 游击战 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const t = pickEnemy(G);
  p.treasury = 30;
  hostile(G,p,t);
  WAR.declare(G, p.id, t.id);
  p.mil = 10; t.mil = 60;
  const r = WAR.setTactic(G, p.id, 'guerrilla');
  check('T4 弱国游击战获批', r.ok, r.msg);
  const eMil = t.mil, eT = t.treasury, exEx = G.warExhaustion||0;
  WAR.step(G);
  check('T4 敌军军力−3', t.mil <= eMil-3, 'mil '+eMil+'→'+t.mil);
  check('T4 敌军补给−2', t.treasury <= eT-2, 'treasury '+eT+'→'+t.treasury);
  check('T4 厌战+10', (G.warExhaustion||0) >= exEx+10, 'ex='+exEx+'→'+G.warExhaustion);
})();

/* --- T4b 游击战门槛：强国不可用 --- */
console.log('\n--- T4b 游击战门槛 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const t = pickEnemy(G);
  p.treasury = 30;
  hostile(G,p,t);
  WAR.declare(G, p.id, t.id);
  p.mil = 90; t.mil = 20;
  const r = WAR.setTactic(G, p.id, 'guerrilla');
  check('T4b 强国被拒游击战', !r.ok, r.msg);
})();

/* --- T5 内战分裂：残部 vs 叛军 --- */
console.log('\n--- T5 内战分裂 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.mil = 80; p.gdp = 100; p.ind = 60;
  const r = CIVIL.start(G, '政变');
  check('T5 内战启动', r.ok, r.msg);
  check('T5 玩家军力六折', Math.abs(p.mil-48)<0.5, 'mil='+p.mil);
  check('T5 叛军存在', G.civilWar && G.civilWar.rebel.mil > 0, 'rebel='+(G.civilWar&&G.civilWar.rebel.mil));
  const info = CIVIL.info(G);
  check('T5 情报可读', info && info.active && info.rebelMil>0, JSON.stringify(info));
})();

/* --- T6 打赢内战：合法性暴增、叛军被吞 --- */
console.log('\n--- T6 内战胜利 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const r0 = CIVIL.start(G, '内乱失控');
  const cw = G.civilWar;
  p.mil = 90; p.gdp = 200; p.legit = 20;
  cw.rebel.mil = 5; cw.rebel.gdp = 10;
  const oldRandom = sandbox.Math.random; sandbox.Math.random = ()=>0;
  let res;
  res = CIVIL.step(G); res = CIVIL.step(G);
  sandbox.Math.random = oldRandom;
  check('T6 两回合定胜', res && res.result==='win', res && res.result);
  check('T6 合法性70', p.legit===70, 'legit='+p.legit);
  check('T6 内战清除', !G.civilWar, 'civilWar残留');
})();

/* --- T7 打输内战：Game Over --- */
console.log('\n--- T7 内战失败 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  CIVIL.start(G, '政变');
  const cw = G.civilWar;
  p.mil = 5; p.gdp = 10;
  cw.rebel.mil = 90; cw.rebel.gdp = 200;
  const oldRandom = sandbox.Math.random; sandbox.Math.random = ()=>0;
  let res;
  res = CIVIL.step(G); res = CIVIL.step(G);
  sandbox.Math.random = oldRandom;
  check('T7 两回合定败', res && res.result==='lose', res && res.result);
  check('T7 政权覆亡', !p.alive && p.cause==='内战失败', 'alive='+p.alive+' cause='+p.cause);
})();

/* --- T8 拉盟友镇压：20库换军力 --- */
console.log('\n--- T8 盟友镇压 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  CIVIL.start(G, '政变');
  p.treasury = 20; p.mil = 40;
  const r = CIVIL.support(G);
  check('T8 镇压获批', r.ok, r.msg);
  check('T8 国库清零', p.treasury===0, 'treasury='+p.treasury);
  check('T8 军力+8', p.mil===48, 'mil='+p.mil);
})();

console.log('\n==== '+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
