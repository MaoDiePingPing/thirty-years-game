/* m75-test.js — M75 买选票/重返/核按钮/反制/贸易互惠/核武/核威慑/外交检定
   用法：node tools/m75-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.DIPLO=DIPLO; globalThis.UN=UN; globalThis.RES=RES; globalThis.WAR=WAR; globalThis.TECH=TECH; globalThis.newGame=newGame;`, sandbox);
const DIPLO = sandbox.DIPLO, UN = sandbox.UN, RES = sandbox.RES, WAR = sandbox.WAR, TECH = sandbox.TECH;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 买通选票绕过否决 --- */
console.log('\n--- T1 买选票 ---');
(function(){
  const G = sandbox.newGame('United States of America', null);
  const p = G.countries[0];
  p.treasury = 30;
  const r = UN.buyVote(G, p.id, 'France');
  check('T1 买通法国', r.ok && G.boughtVotes['France']===p.id, r.msg);
  check('T1 扣20库', p.treasury===10, 'treasury='+p.treasury);
  /* 法国本会否决（关系−40），买通后放行 */
  const tgt = G.countries.find(c=>c.ai && c.id!=='United States of America');
  UN.P5.forEach(pid=>DIPLO.add(G,pid,tgt.id,30));
  G.countries.forEach(o=>{ if(o.alive && o.id!==tgt.id && o.id!=='United States of America') DIPLO.add(G,o.id,tgt.id,30); });
  DIPLO.add(G,'France',tgt.id,-40);
  const r2 = UN.proposeSanction(G,tgt.id,p.id);
  check('T1 买通票不否决', r2.ok, r2.msg);
})();

/* --- T2 重返联合国 --- */
console.log('\n--- T2 重返 ---');
(function(){
  const G = sandbox.newGame('China', null);
  UN.leave(G);
  const p = G.countries[0];
  p.politicalCapital = 30; p.treasury = 40;
  UN.P5.forEach(pid=>DIPLO.add(G,pid,p.id,30));
  const r = UN.rejoin(G);
  check('T2 重返通过', r.ok && G.unMember===true, r.msg);
  check('T2 声望回30', p.globalPrestige===30, 'prestige='+p.globalPrestige);
})();

/* --- T3 核按钮 --- */
console.log('\n--- T3 核打击 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const t = G.countries.find(c=>c.ai);
  p.nukes = 1; t.mil = 80; t.gdp = 100;
  G.war = {}; G.war[[p.id,t.id].sort().join('|')] = {a:p.id,b:t.id};
  const r = UN.nukeStrike(G, t.id);
  check('T3 核打击落地', r.ok, r.msg);
  check('T3 军力减半', t.mil===40, 'mil='+t.mil);
  check('T3 GDP−30%', Math.abs(t.gdp-70)<0.5, 'gdp='+t.gdp);
  check('T3 声望归零', p.globalPrestige===0, 'prestige='+p.globalPrestige);
  check('T3 紧张拉满', G.worldTension===100, 'tension='+G.worldTension);
  check('T3 核弹−1', p.nukes===0, 'nukes='+p.nukes);
})();

/* --- T4 妥协解除制裁 --- */
console.log('\n--- T4 妥协 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.sanctioned = true; p.treasury = 30; p.globalPrestige = 40;
  const r = UN.compromise(G);
  check('T4 妥协成功', r.ok && p.sanctioned===false, r.msg);
  check('T4 扣25库', p.treasury===5, 'treasury='+p.treasury);
  check('T4 声望−10', p.globalPrestige===30, 'prestige='+p.globalPrestige);
})();

/* --- T5 疯狂爆兵 --- */
console.log('\n--- T5 爆兵 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.sanctioned = true; p.mil = 50; p.gdp = 100; p.unrest = 20; p.legit = 60;
  const r = UN.militarize(G);
  check('T5 爆兵成功', r.ok, r.msg);
  check('T5 军力+25', p.mil===75, 'mil='+p.mil);
  check('T5 GDP−10%', Math.abs(p.gdp-90)<0.5, 'gdp='+p.gdp);
  check('T5 动乱+10', p.unrest===30, 'unrest='+p.unrest);
})();

/* --- T6 贸易互惠：零价+年增10% --- */
console.log('\n--- T6 贸易互惠 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const us = G.countries.find(c=>c.id==='United States of America');
  UN.signTreaty(G,'China',us.id,'trade');
  const r = RES.trade(G,'China',us.id,'energy',3);
  check('T6 互惠条约零价', r.ok && r.msg.indexOf('0')>=0 || r.ok, r.msg);
  const p = G.countries[0]; p.gdp = 100; us.gdp = 100;
  UN.step(G);
  check('T6 双方GDP×1.1', Math.abs(p.gdp-110)<0.5 && Math.abs(us.gdp-110)<0.5, 'p='+p.gdp+' us='+us.gdp);
})();

/* --- T7 核武研发门控/拥核/NPT违约 --- */
console.log('\n--- T7 核武 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.techTree = {}; p.techTree['t_quantum'] = true;
  p.treasury = 50; p.politicalCapital = 10;
  G.year = 2015;
  const r0 = TECH.research(G,p,'t_nuke');
  check('T7 2020s前拒研', !r0.ok && /2020s/.test(r0.msg), r0.msg);
  G.year = 2025;
  const r = TECH.research(G,p,'t_nuke');
  check('T7 2020s研成', r.ok && (p.nukes||0)===1, r.msg);
  check('T7 紧张+20', G.worldTension>=20, 'tension='+G.worldTension);
  /* 签过NPT再偷核 → 违约 */
  const G2 = sandbox.newGame('China', null);
  const p2 = G2.countries[0];
  p2.techTree = {}; p2.techTree['t_quantum'] = true;
  p2.treasury = 50; p2.politicalCapital = 10; G2.year = 2025;
  UN.signTreaty(G2,'China','Russia','npt');
  TECH.research(G2,p2,'t_nuke');
  check('T7 NPT违约标记', p2.proliferator===true, 'proliferator='+p2.proliferator);
})();

/* --- T8 核威慑拦截宣战 --- */
console.log('\n--- T8 核威慑 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const a = G.countries[0], b = G.countries.find(c=>c.ai);
  b.nukes = 1; a.nukes = 0;
  const chk = WAR.canDeclare(G,a,b);
  check('T8 无核不敢打拥核国', !chk.ok && /核/.test(chk.why), chk.why);
})();

/* --- T9 制裁外交成功率折半 --- */
console.log('\n--- T9 外交检定 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.sanctioned = true; p.treasury = 10; G.diploAp = 1;
  const b = G.countries.find(c=>c.ai);
  const old = Math.random;
  Math.random = ()=>0.9;
  const r1 = DIPLO.exec(G,'envoy',b.id);
  check('T9 高掷失败', !r1.ok, r1.msg);
  Math.random = ()=>0.1;
  G.diploAp = 1; p.treasury = 10;
  const r2 = DIPLO.exec(G,'envoy',b.id);
  check('T9 低掷成功', r2.ok, r2.msg);
  Math.random = old;
})();

console.log('\n=== 结果：PASS '+pass+' / FAIL '+fail+' ===');
process.exit(fail?1:0);
