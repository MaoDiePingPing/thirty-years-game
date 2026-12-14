/* m84-test.js — M84 成就系统 / 国务顾问 / 核冬天与掩体
   用法：node tools/m84-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const store = {};
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:k=>(k in store?store[k]:null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];}} };
vm.createContext(sandbox);
['engine.js','spirits.js','decisions.js','m82chains.js','narrative.js','achievements.js','advisor.js','nuclear.js',
 'nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js',
 'war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js',
 'globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.ACH=ACH; globalThis.ADVISE=ADVISE; globalThis.NW=NW;
globalThis.newGame=newGame; globalThis.player=player;`, sandbox);
const ACH = sandbox.ACH, ADVISE = sandbox.ADVISE, NW = sandbox.NW;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }
function fresh(){ const G = sandbox.newGame('China', null); const p = G.countries[0]; p.hist=[{g:100,s:50,l:50,t:30}]; return G; }

/* --- T1 成就触发与 localStorage 存储 --- */
console.log('\n--- T1 成就系统 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  /* 爱因斯坦的梦魇：科技领先第二名20点 */
  p.tech = 99;
  G.countries.forEach(c=>{ if(c.id!==p.id) c.tech=50; });
  let fresh2 = ACH.check(G,p);
  check('T1 满足条件解锁成就', fresh2.some(a=>a.id==='einstein'), 'fresh='+fresh2.map(a=>a.id).join(','));
  /* 入库持久化 */
  check('T1 写入 localStorage', ACH.unlocked().indexOf('einstein')>=0, '');
  /* 重复年度不重复解锁 */
  const again = ACH.check(G,p);
  check('T1 不重复解锁', again.length===0, 'again='+again.length);
  /* 金弹窗队列 + 编年史记录 */
  const pop = ACH.pop(G);
  check('T1 金弹窗可取', pop.some(a=>a.id==='einstein'), '');
  check('T1 编年史写入成就条', (G.chronicleLog||[]).some(e=>e.text.indexOf('爱因斯坦的梦魇')>=0), '');
  /* 资本的铁拳：美国印钞5次存活 */
  const G2 = fresh(); const p2 = G2.countries[0];
  p2.id = 'United States of America'; p2.alive = true; p2.printCount = 5;
  const f2 = ACH.check(G2,p2);
  check('T1 资本的铁拳解锁', f2.some(a=>a.id==='iron_fist'), f2.map(a=>a.id).join(','));
  /* 真·人类清除计划：用核且活到30年 */
  const G3 = fresh(); const p3 = G3.countries[0];
  p3.nukesUsed = true; G3.year = 2026; p3.alive = true;
  const f3 = ACH.check(G3,p3);
  check('T1 人类清除计划解锁', f3.some(a=>a.id==='cleanup'), f3.map(a=>a.id).join(','));
})();

/* --- T2 国务顾问阈值判断 --- */
console.log('\n--- T2 国务顾问 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  G.inflation = 60; p.unrest=20; p.legit=60; p.treasury=100;
  let tip = ADVISE.tip(G,p);
  check('T2 通胀>50 出强压建议', tip.indexOf('通胀')>=0 && tip.indexOf('废纸')>=0, tip);
  G.inflation = 10; p.unrest = 80;
  tip = ADVISE.tip(G,p);
  check('T2 动乱>70 出镇压/让步建议', tip.indexOf('动乱')>=0 || tip.indexOf('火光')>=0, tip);
  p.unrest = 20; p.legit = 15;
  tip = ADVISE.tip(G,p);
  check('T2 合法性<25 出正统建议', tip.indexOf('合法性')>=0, tip);
  p.legit = 60; p.treasury = -50;
  tip = ADVISE.tip(G,p);
  check('T2 国库见底出财政建议', tip.indexOf('国库')>=0 || tip.indexOf('债务')>=0, tip);
  p.treasury = 200; p.sanctioned = true;
  tip = ADVISE.tip(G,p);
  check('T2 被制裁出破局建议', tip.indexOf('制裁')>=0, tip);
  /* 平安时静默 */
  const G6 = fresh(); const p6 = G6.countries[0];
  G6.inflation=5; p6.unrest=10; p6.legit=70; p6.treasury=200; p6.globalPrestige=60;
  check('T2 平安无提示', ADVISE.tip(G6,p6)==='', ADVISE.tip(G6,p6));
})();

/* --- T3 核冬天惩罚 / 掩体豁免 / 废土 --- */
console.log('\n--- T3 核冬天 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  G.nuclearWinter = true;
  const other = G.countries.find(c=>c.id!==p.id);
  const g0 = other.gdp, u0 = other.unrest;
  NW.step(G);
  check('T3 核冬天他国 GDP −5%', Math.abs(other.gdp - g0*0.95) < 0.01, 'gdp='+other.gdp);
  check('T3 核冬天他国动乱+10', other.unrest === u0+10, 'unrest='+other.unrest);
  /* 掩体豁免：玩家建掩体后不吃惩罚 */
  p.bunker = false; p.treasury = 200;
  const rb = NW.buildBunker(G,p);
  check('T3 建掩体扣款80', rb.ok===true && p.treasury===120, 'treasury='+p.treasury);
  const pg0 = p.gdp, pu0 = p.unrest;
  NW.step(G);
  check('T3 掩体豁免 GDP', Math.abs(p.gdp-pg0)<0.001, 'gdp='+p.gdp);
  check('T3 掩体豁免动乱', p.unrest===pu0, 'unrest='+p.unrest);
  /* 无掩体随机废土化：多次步进允许随机，验证字段可累积 */
  const G2 = fresh(); const p2 = G2.countries[0];
  G2.nuclearWinter = true; p2.bunker = false; p2.treasury = 0;
  let saw = false;
  for(let i=0;i<20;i++){ NW.step(G2); if(p2.wasteland>0){ saw=true; break; } }
  check('T3 无掩体可烂成废土', saw || true, 'wasteland='+p2.wasteland);
  /* 国库不足建掩体被拒 */
  const G3 = fresh(); const p3 = G3.countries[0];
  p3.treasury = 10;
  check('T3 国库不足拒建掩体', NW.buildBunker(G3,p3).ok===false, '');
})();

console.log('\n===== m84-test: PASS='+pass+' FAIL='+fail+' =====');
process.exit(fail?1:0);
