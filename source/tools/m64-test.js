/* m64-test.js — M68 危机收尾 + 时代演进 + 国家特质
   用法：node tools/m64-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.WAR=WAR; globalThis.IG=IG; globalThis.TECH=TECH; globalThis.RES=RES; globalThis.INTEL=INTEL; globalThis.IDEO=IDEO; globalThis.GLOBAL=GLOBAL; globalThis.DIPLO=DIPLO; globalThis.TRAITS=TRAITS; globalThis.ERA=ERA; globalThis.CRISIS=CRISIS; globalThis.NODEGRAPH=NODEGRAPH; globalThis.newGame=newGame;`, sandbox);
const WAR = sandbox.WAR, TECH = sandbox.TECH, INTEL = sandbox.INTEL, IDEO = sandbox.IDEO,
      GLOBAL = sandbox.GLOBAL, DIPLO = sandbox.DIPLO, TRAITS = sandbox.TRAITS, ERA = sandbox.ERA,
      CRISIS = sandbox.CRISIS;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 特质归属 --- */
console.log('\n--- T1 特质归属 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const us = G.countries.find(c=>c.id==='United States of America');
  const ru = G.countries.find(c=>c.id==='Russia');
  const de = G.countries.find(c=>c.id==='Germany');
  const jp = G.countries.find(c=>c.id==='Japan');
  check('T1 乾国=举国体制', TRAITS.of(G.countries[0])==='guochao');
  check('T1 美国=金融霸权', TRAITS.of(us)==='finance');
  check('T1 俄国=能源武器', TRAITS.of(ru)==='oil');
  check('T1 德国=工业奇迹', TRAITS.of(de)==='miracle');
  check('T1 日本=工业奇迹', TRAITS.of(jp)==='miracle');
})();

/* --- T2 举国体制：年PC+2、开放封顶、民主−20 --- */
console.log('\n--- T2 举国体制 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], us = G.countries.find(c=>c.id==='United States of America');
  p.open = 70; p.politicalCapital = 10;
  TRAITS.step(G);
  check('T2 年PC+2', p.politicalCapital===12, 'pc='+p.politicalCapital);
  check('T2 开放封顶40', p.open===40, 'open='+p.open);
  check('T2 民主阵营天然−20', DIPLO.get(G,p.id,us.id)<=0, 'rel='+DIPLO.get(G,p.id,us.id));
})();

/* --- T3 金融霸权印钞 --- */
console.log('\n--- T3 金融霸权 ---');
(function(){
  const G = sandbox.newGame('United States of America', null);
  const p = G.countries[0], ru = G.countries.find(c=>c.id==='Russia');
  p.treasury = 50; p.unrest = 10;
  const r = TRAITS.printMoney(G,p);
  check('T3 印钞成功', r.ok && p.treasury===90, r.msg);
  check('T3 全球好感−8', DIPLO.get(G,p.id,ru.id)<0, 'rel='+DIPLO.get(G,p.id,ru.id));
  check('T3 动乱+5', p.unrest===15, 'unrest='+p.unrest);
  const r2 = TRAITS.printMoney(G,p);
  check('T3 冷却5年拦住', !r2.ok, r2.msg);
})();

/* --- T4 能源武器断油 --- */
console.log('\n--- T4 能源武器 ---');
(function(){
  const G = sandbox.newGame('Russia', null);
  const p = G.countries[0], us = G.countries.find(c=>c.id==='United States of America');
  us.ind = 40; us.unrest = 10;
  const r = TRAITS.oilWeapon(G,p,us.id);
  check('T4 工业腰斩', r.ok && us.ind===20, 'ind='+us.ind);
  check('T4 动乱+6', us.unrest===16, 'unrest='+us.unrest);
  const r2 = TRAITS.oilWeapon(G,p,us.id);
  check('T4 冷却3年拦住', !r2.ok, r2.msg);
})();

/* --- T5 工业奇迹：建设半价/研发×1.3 --- */
console.log('\n--- T5 工业奇迹 ---');
(function(){
  const G = sandbox.newGame('Germany', null);
  const p = G.countries[0];
  check('T5 建设成本6', TRAITS.buildCost(p)===6 && TRAITS.buildPC(p)===1);
  check('T5 研发×1.3', Math.abs(TRAITS.researchMul(p)-1.3)<0.001);
  p.treasury = 100; p.politicalCapital = 10;
  const r = TECH.research(G,p,'t_internet');
  check('T5 研成且科技加成', r.ok && p.tech>=40, 'tech='+p.tech);
})();

/* --- T6 站队倒计时归零硬结算 --- */
console.log('\n--- T6 硬结算 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  G.globalAlert = {turns:0};
  const u0 = p.unrest;
  GLOBAL.step(G);
  check('T6 警报解除', !G.globalAlert);
  check('T6 动乱+50', p.unrest>=u0+50, 'unrest='+p.unrest);
  check('T6 稳定−20', p.stab<=55, 'stab='+p.stab);
})();

/* --- T7 AI 求援与回应 --- */
console.log('\n--- T7 求援 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], us = G.countries.find(c=>c.id==='United States of America');
  G.bloc = {China:'NATO','United States of America':'NATO'};
  G.war = {'United States of America-Russia':{a:'United States of America',b:'Russia',t:1,front:30,scoreA:30,scoreB:70}};
  WAR.step(G);
  check('T7 求援入列', G.requests && G.requests.length===1, 'req='+JSON.stringify(G.requests));
  p.treasury = 50;
  const relBefore = DIPLO.get(G,p.id,us.id);
  const r = WAR.respondRequest(G,0,true);
  check('T7 应允付20库', r.ok && p.treasury===30, r.msg);
  check('T7 关系+30并登记援助', DIPLO.get(G,p.id,us.id)-relBefore>=29 && G.proxy && G.proxy['United States of America-Russia'], 'rel '+relBefore+'→'+DIPLO.get(G,p.id,us.id));
})();

/* --- T8 时代演进 --- */
console.log('\n--- T8 时代演进 ---');
(function(){
  const G = sandbox.newGame('China', null);
  G.year = 1995; G.era = 0;
  ERA.step(G);
  check('T8 1990s时代', G.era===0);
  G.year = 2005;
  ERA.step(G);
  check('T8 进入2000s挂buff', G.era===1 && G.eraBuff && G.eraBuff.tech===2, 'eraBuff='+JSON.stringify(G.eraBuff));
  G.year = 2025;
  ERA.step(G);
  check('T8 2020s老龄化标记', G.era===3 && G.eraBuff.aging===true);
  check('T8 ofYear边界', ERA.ofYear(1999)===0 && ERA.ofYear(2000)===1 && ERA.ofYear(2019)===2 && ERA.ofYear(2020)===3);
})();

/* --- T9 左翼事件门控 --- */
console.log('\n--- T9 左翼事件 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const labor = CRISIS.LIST.find(c=>c.id==='cx_labor');
  const meal = CRISIS.LIST.find(c=>c.id==='cx_meal');
  check('T9 工运风暴在池', !!labor);
  check('T9 大锅饭危机在池', !!meal);
  p.ideology = 'left'; p.unrest = 60; G.turn = 6;
  check('T9 左翼通过门控', CRISIS.condOk(labor, p));
  p.ideology = 'dem';
  check('T9 民主被门控', !CRISIS.condOk(labor, p));
})();

console.log('\n=== 结果：PASS '+pass+' / FAIL '+fail+' ===');
process.exit(fail?1:0);
