/* m72-test.js — M72 AI印钞/AI政变 + M73 声望/紧张度/联合国制裁 + 地图涂色函数
   用法：node tools/m72-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.DIPLO=DIPLO; globalThis.UN=UN; globalThis.TRAITS=TRAITS; globalThis.LEADERS=LEADERS; globalThis.WAR=WAR; globalThis.MAP=MAP; globalThis.newGame=newGame;`, sandbox);
const DIPLO = sandbox.DIPLO, UN = sandbox.UN, TRAITS = sandbox.TRAITS, LEADERS = sandbox.LEADERS, WAR = sandbox.WAR, MAP = sandbox.MAP;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 AI 主动印钞 --- */
console.log('\n--- T1 AI 印钞 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const ai = G.countries.find(c=>c.ai && c.trait==='finance');
  check('T1 找到 AI 金融国', !!ai, ai && ai.id);
  ai.treasury = 5; ai.unrest = 55; ai.inflation = 0;
  TRAITS.step(G);
  check('T1 AI 印钞得20库', ai.treasury===25, 'treasury='+ai.treasury);
  check('T1 AI 动乱+5', ai.unrest===60, 'unrest='+ai.unrest);
  check('T1 AI 通胀+15(年衰5后剩10)', ai.inflation===10, 'inflation='+ai.inflation);
})();

/* --- T2 AI 政变二元结局 --- */
console.log('\n--- T2 AI 政变 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const ai = G.countries.find(c=>c.ai);
  ai.legit = 10; ai.unrest = 90;
  if(ai.factions && ai.factions.army) ai.factions.army.power = 90;
  const oldRand = Math.random;
  Math.random = ()=>0.99;
  LEADERS.coupCheck(G, ai);
  check('T2 AI 政变成功→军政府', ai.regime==='军政府' && ai.alive, 'regime='+ai.regime);
  Math.random = ()=>1;
  ai._coupDone = false; ai.legit = 8; ai.unrest = 95;
  if(ai.factions && ai.factions.army) ai.factions.army.power = 0;
  LEADERS.coupCheck(G, ai);
  check('T2 AI 政变失败→崩溃', ai.defeated===true && ai.cause==='coup', 'defeated='+ai.defeated);
  Math.random = oldRand;
})();

/* --- T3 声望与紧张度结算 --- */
console.log('\n--- T3 声望/紧张度 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.globalPrestige = 50; G.worldTension = 0;
  DIPLO.prestigeBump(G,'declare');
  check('T3 宣战声望−8', p.globalPrestige===42, 'prestige='+p.globalPrestige);
  check('T3 宣战紧张+8', G.worldTension===8, 'tension='+G.worldTension);
  DIPLO.prestigeBump(G,'victory');
  check('T3 胜利声望+6', p.globalPrestige===48, 'prestige='+p.globalPrestige);
  check('T3 胜利紧张−4', G.worldTension===4, 'tension='+G.worldTension);
  DIPLO.prestigeBump(G,'annex');
  check('T3 吞并声望−15', p.globalPrestige===33, 'prestige='+p.globalPrestige);
  check('T3 吞并紧张+10', G.worldTension===14, 'tension='+G.worldTension);
})();

/* --- T4 联合国全球制裁（M74 起走安理会投票：非五常耗8PC拉拢） --- */
console.log('\n--- T4 联合国制裁 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const tgt = G.countries.find(c=>c.ai);
  p.globalPrestige = 70; p.politicalCapital = 15;
  G.countries.forEach(o=>{ if(o.alive && o.id!==tgt.id) DIPLO.add(G,o.id,tgt.id,40); });
  const r = DIPLO.unVote(G, tgt.id);
  check('T4 提案通过', r.ok, r.msg);
  check('T4 五常耗10PC', p.politicalCapital===5, 'pc='+p.politicalCapital);
  check('T4 目标挂制裁', tgt.sanctioned===true, 'sanctioned='+tgt.sanctioned);
  /* 声望<20 被踢群 */
  p.globalPrestige = 10;
  const r2 = DIPLO.unVote(G, tgt.id);
  check('T4 低声望被踢群拒绝', !r2.ok && /踢出/.test(r2.msg), r2.msg);
  /* 声望不足60 */
  p.globalPrestige = 45;
  const r3 = DIPLO.unVote(G, tgt.id);
  check('T4 声望<60 拒绝', !r3.ok && /60/.test(r3.msg), r3.msg);
})();

/* --- T5 紧张度年衰与地图涂色函数 --- */
console.log('\n--- T5 紧张度衰减/地图 ---');
(function(){
  const G = sandbox.newGame('China', null);
  G.worldTension = 80;
  DIPLO.step(G);
  check('T5 紧张度年衰2', G.worldTension===78, 'tension='+G.worldTension);
  check('T5 地图模块可用', typeof MAP==='object' && typeof MAP.renderMap==='function');
})();

console.log('\n=== 结果：PASS '+pass+' / FAIL '+fail+' ===');
process.exit(fail?1:0);
