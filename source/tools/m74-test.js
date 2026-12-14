/* m74-test.js — M74 联合国投票否决 / 真断供 / 条约 / 退群
   用法：node tools/m74-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.DIPLO=DIPLO; globalThis.UN=UN; globalThis.RES=RES; globalThis.WAR=WAR; globalThis.newGame=newGame;`, sandbox);
const DIPLO = sandbox.DIPLO, UN = sandbox.UN, RES = sandbox.RES, WAR = sandbox.WAR;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 五常一票否决 --- */
console.log('\n--- T1 一票否决 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const target = G.countries.find(c=>c.id==='Russia');
  /* 美国对俄关系 ≤−20 → 否决 */
  DIPLO.add(G,'United States of America','Russia',-40);
  const r = UN.proposeSanction(G,'Russia','China');
  check('T1 任一五常反对即否决', !r.ok && r.vetoed===true, r.msg);
})();

/* --- T2 制裁真断供：合同作废/拒签/黑市三倍/厌战+5 --- */
console.log('\n--- T2 真断供 ---');
(function(){
  const G = sandbox.newGame('United States of America', null);
  const tgt = G.countries.find(c=>c.ai && c.id!=='United States of America');
  /* 全体活国对目标关系 >−20，全体多数通过 */
  G.countries.forEach(o=>{ if(o.alive && o.id!==tgt.id) DIPLO.add(G,o.id,tgt.id,40); });
  /* 先签一份涉目标合同 */
  RES.trade(G,'United States of America',tgt.id,'energy',3);
  const r = UN.proposeSanction(G,tgt.id,'United States of America');
  check('T2 制裁通过', r.ok, r.msg);
  check('T2 目标挂 sanctioned', tgt.sanctioned===true, 'sanctioned='+tgt.sanctioned);
  check('T2 涉目标合同作废', !G.trade || !Object.keys(G.trade).some(k=>{const x=G.trade[k];return x.buyer===tgt.id||x.seller===tgt.id;}), 'trade='+Object.keys(G.trade||{}).join(','));
  const r2 = RES.trade(G,'United States of America',tgt.id,'energy',3);
  check('T2 制裁中拒签新约', !r2.ok, r2.msg);
  /* 黑市三倍价：18 库买 3 单位，买不起则 GDP×0.94 */
  tgt.treasury = 100;
  const s = RES.stock(tgt); s.energy=0; s.mineral=0; s.chip=0;
  G.warExhaustion = 0;
  RES.step(G);
  check('T2 黑市三倍价买入', tgt.treasury===46, 'treasury='+tgt.treasury); /* 100−54 */
  check('T2 年厌战+5', G.warExhaustion===5, 'warExhaustion='+G.warExhaustion);
})();

/* --- T3 条约：NAP 拦截开战 / 撕毁惩罚 --- */
console.log('\n--- T3 条约 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const us = G.countries.find(c=>c.id==='United States of America');
  const r = UN.signTreaty(G,'China',us.id,'nap');
  check('T3 签互不侵犯', r.ok, r.msg);
  const chk = WAR.canDeclare(G,'China',us.id);
  check('T3 NAP 拦截宣战', !chk.ok && /互不侵犯/.test(chk.why), chk.why);
  /* 撕毁贸易互惠：声望−20、紧张+15 */
  delete G.treaty;
  UN.signTreaty(G,'China',us.id,'trade');
  G.worldTension = 0;
  const p = G.countries[0];
  p.globalPrestige = 60;
  UN.breach(G,'China',us.id);
  check('T3 撕毁声望−20', p.globalPrestige===40, 'prestige='+p.globalPrestige);
  check('T3 撕毁紧张+15', G.worldTension===15, 'tension='+G.worldTension);
  check('T3 条约删除', !UN.getTreaty(G,'China',us.id));
})();

/* --- T4 核不扩散时代门控 / 退群 --- */
console.log('\n--- T4 NPT门控/退群 ---');
(function(){
  const G = sandbox.newGame('China', null);
  G.year = 1995;
  const us = G.countries.find(c=>c.id==='United States of America');
  const r = UN.signTreaty(G,'China',us.id,'npt');
  check('T4 2020s前拒签NPT', !r.ok && /2020s/.test(r.msg), r.msg);
  G.year = 2025;
  const r2 = UN.signTreaty(G,'China',us.id,'npt');
  check('T4 2020s可签NPT', r2.ok, r2.msg);
  const p = G.countries[0];
  p.globalPrestige = 70;
  const leave = UN.leave(G);
  check('T4 退群成功', leave.ok, leave.msg);
  check('T4 声望清零', p.globalPrestige===0, 'prestige='+p.globalPrestige);
  check('T4 unMember=false', G.unMember===false);
})();

/* --- T5 五常否决待决提案 --- */
console.log('\n--- T5 待决提案/否决 ---');
(function(){
  const G = sandbox.newGame('United States of America', null);
  const p = G.countries[0];
  p.globalPrestige = 80;
  G.unPending = {proposer:'Russia', target:p.id};
  const r = UN.vetoPending(G);
  check('T5 五常行使否决', r.ok, r.msg);
  check('T5 声望−20', p.globalPrestige===60, 'prestige='+p.globalPrestige);
  check('T5 提案撤销', !G.unPending);
})();

/* --- T6 非五常无从否决 --- */
console.log('\n--- T6 非五常否决权 ---');
(function(){
  const G = sandbox.newGame('Germany', null);
  G.unPending = {proposer:'Russia', target:G.countries[0].id};
  const r = UN.vetoPending(G);
  check('T6 非五常拒绝否决', !r.ok && /非常任/.test(r.msg), r.msg);
});

console.log('\n=== 结果：PASS '+pass+' / FAIL '+fail+' ===');
process.exit(fail?1:0);
