/* m80-test.js — M80 沙盒模式 / 内阁自动代政 / 国运护盾 / 紧急状态兜底 / 闲置委任
   用法：node tools/m80-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const store = {};
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:k=>(k in store?store[k]:null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.UN=UN; globalThis.DIPLO=DIPLO; globalThis.newGame=newGame;
globalThis.endYear=endYear; globalThis.autoGovern=autoGovern; globalThis.emergencyShutdown=emergencyShutdown;
globalThis.yearlyEvent=yearlyEvent; globalThis.focusStart=focusStart; globalThis.player=player;`, sandbox);
const DIPLO = sandbox.DIPLO;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

function fresh(){ const G = sandbox.newGame('China', null); const p = G.countries[0]; p.hist=[{g:100,s:50,l:50,t:30}]; return G; }

/* --- T1 沙盒模式：取消三十年上限，越线不强制终局 --- */
console.log('\n--- T1 沙盒模式 ---');
(function(){
  const G = fresh();
  G.sandbox = true;
  const start = G.year;
  let r = endYearSafe(G);
  check('T1 沙盒里跨年不触发 timeUp', r && r.timeUp !== true, 'year='+G.year);
  /* 直接把年份推过30年线，沙盒仍不报终局 */
  G.year = 2026 + 28; /* 距 START_YEAR(1996) 超30年 */
  r = endYearSafe(G);
  check('T1 越过30年线沙盒继续走', r && r.timeUp !== true && G.over !== true, 'timeUp='+(r&&r.timeUp)+' over='+G.over);
})();

/* --- T2 国运护盾：简单模式每5年免疫一次随机事件 --- */
console.log('\n--- T2 国运护盾 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  G.easy = true; p.shield = 1;
  const oldRand = Math.random; Math.random = () => 0; /* 强制抽中事件 */
  try { sandbox.yearlyEvent(); } finally { Math.random = oldRand; }
  check('T2 护盾被消耗免疫一次', p.shield === 0, 'shield='+p.shield);
})();

/* --- T3 紧急状态兜底：国库归零非核战，停摆一年换债务减免，不灭国 --- */
console.log('\n--- T3 紧急状态兜底 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.debt = 86; p.treasury = 0; p.alive = true;
  const r = sandbox.emergencyShutdown(G);
  check('T3 兜底返回成功', r && r.ok === true, 'msg='+(r&&r.msg));
  check('T3 债务一笔勾销', p.debt === 0, 'debt='+p.debt);
  check('T3 国家不灭', p.alive === true, 'alive='+p.alive);
  check('T3 挂停摆一年', p.shutdownYears === 1, 'shut='+p.shutdownYears);
})();

/* --- T4 内阁自动代政：自动签约 + 自动接续国策 --- */
console.log('\n--- T4 自动代政 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  G.autoDiplo = true;
  const nb = G.countries.find(c=>c.id!==p.id && c.alive);
  DIPLO.set(G, p.id, nb.id, 40);
  G.pact = G.pact || {};
  const k = [p.id, nb.id].sort().join('-');
  delete G.pact[k];
  sandbox.autoGovern(G);
  check('T4 关系>0 自动补贸易协定', !!G.pact[k], 'pact='+(G.pact[k]?'Y':'N'));
  /* 自动拨款：当前国策完工空转，自动接下一条 */
  G.autoDiplo = false; G.autoFund = true;
  p.focus = {done:[],active:null,progress:0,branchActive:null};
  p.treasury = 60; p.politicalCapital = 20;
  sandbox.autoGovern(G);
  check('T4 自动接续国策', !!(p.focus && p.focus.active), 'active='+(p.focus&&p.focus.active));
})();

/* --- T5 委任统治：AI 托管可运行，收回权力即退出 --- */
console.log('\n--- T5 委任统治 ---');
(function(){
  const G = fresh();
  G.regent = true;
  let threw = false;
  try { sandbox.autoGovern(G); } catch(e){ threw = true; }
  check('T5 委任托管 aiAct 不崩', !threw, 'ok');
  G.regent = false;
  sandbox.autoGovern(G);
  check('T5 收回权力后不再托管', G.regent === false, 'regent='+G.regent);
})();

/* --- T6 连续3回合不操作自动委任 --- */
console.log('\n--- T6 闲置委任 ---');
(function(){
  const G = fresh();
  G.idleTurns = 3; G.picked = []; G.regent = false;
  endYearSafe(G);
  check('T6 三回合闲置自动进入委任', G.regent === true, 'regent='+G.regent);
})();

function endYearSafe(G){ return sandbox.endYear(); }

console.log('\n==== m80-test: PASS='+pass+' FAIL='+fail+' ====');
process.exit(fail ? 1 : 0);
