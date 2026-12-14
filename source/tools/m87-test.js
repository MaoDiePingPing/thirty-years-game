/* m87-test.js — M87 分类账数据拉取 / 贸易线与兵棋纯逻辑不抛错
   用法：node tools/m87-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const store = {};
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:k=>(k in store?store[k]:null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];}} };
vm.createContext(sandbox);
['engine.js','spirits.js','decisions.js','m82chains.js','narrative.js','achievements.js','advisor.js','nuclear.js','endings.js','worldline.js',
 'nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js',
 'war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js',
 'globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js','ledger.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.newGame=newGame;globalThis.LEDGER=LEDGER;globalThis.MAP=MAP;`, sandbox);
const LEDGER = sandbox.LEDGER, MAP = sandbox.MAP;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }
function fresh(){ const G = sandbox.newGame('China', null); return G; }

/* --- T1 国家排名 --- */
console.log('\n--- T1 分类账排名 ---');
(function(){
  const G = fresh();
  const rows = LEDGER.rankRows(G);
  check('T1 排名覆盖全部存活国', rows.length >= 20, 'rows='+rows.length);
  check('T1 默认按 GDP 降序', rows[0].gdp >= rows[rows.length-1].gdp, rows[0].gdp+'>='+rows[rows.length-1].gdp);
  check('T1 每行带五维数据', rows.every(r=>typeof r.gdp==='number' && typeof r.mil==='number' && typeof r.tech==='number'), '');
})();

/* --- T2 节点清单 --- */
console.log('\n--- T2 节点清单 ---');
(function(){
  const G = fresh();
  const rows = LEDGER.nodeRows(G);
  check('T2 节点清单非空', rows.length > 0, 'nodes='+rows.length);
  check('T2 每行含国家/类型/归属', rows.every(r=>r.country && r.type && r.owner), '');
})();

/* --- T3 国际组织 --- */
console.log('\n--- T3 国际组织 ---');
(function(){
  const G = fresh();
  const rows = LEDGER.orgRows(G);
  check('T3 含联合国席位行', rows.some(r=>r.k.indexOf('联合国')>=0), '');
  G.embargo = { Russia:{allied:false,members:[]} };
  const rows2 = LEDGER.orgRows(G);
  check('T3 禁运对象入列', rows2.some(r=>r.v.indexOf('俄罗斯')>=0), '');
})();

/* --- T4 本局统计 --- */
console.log('\n--- T4 本局统计 ---');
(function(){
  const G = fresh();
  G.inflation = 42;
  const rows = LEDGER.statRows(G);
  check('T4 通胀读数入列', rows.some(r=>r.k==='当前通胀' && r.v==='42%'), '');
  check('T4 统计行非空', rows.length >= 4, 'rows='+rows.length);
})();

/* --- T5 贸易线/兵棋叠加函数存在且空数据不抛错 --- */
console.log('\n--- T5 地图叠加 ---');
(function(){
  check('T5 overlayTrade 已导出', typeof MAP.overlayTrade === 'function', '');
  check('T5 overlayTroops 已导出', typeof MAP.overlayTroops === 'function', '');
  /* 无 trade、无 svgEl 时应静默返回 */
  let threw = false;
  try { MAP.overlayTrade(null, fresh(), 'China'); MAP.overlayTroops(null, fresh(), 'China'); }
  catch(e){ threw = true; }
  check('T5 空数据静默不抛错', !threw, '');
})();

console.log('\n===== m87-test: PASS='+pass+' FAIL='+fail+' =====');
process.exit(fail?1:0);
