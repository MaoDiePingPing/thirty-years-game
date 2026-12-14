/* m63-test.js — M65 暗战补全 + M66 意识形态/代理人战争 + M67 全球危机链
   用法：node tools/m63-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.G=G; globalThis.WAR=WAR; globalThis.IG=IG; globalThis.TECH=TECH; globalThis.RES=RES; globalThis.INTEL=INTEL; globalThis.IDEO=IDEO; globalThis.GLOBAL=GLOBAL; globalThis.DIPLO=DIPLO; globalThis.NODEGRAPH=NODEGRAPH; globalThis.newGame=newGame;`, sandbox);
const WAR = sandbox.WAR, IG = sandbox.IG, TECH = sandbox.TECH, RES = sandbox.RES,
      INTEL = sandbox.INTEL, IDEO = sandbox.IDEO, GLOBAL = sandbox.GLOBAL, DIPLO = sandbox.DIPLO;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 M65 盟友跟进禁运：关系>60且同阵营必进 --- */
console.log('\n--- T1 盟友跟进禁运 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], us = G.countries.find(c=>c.id==='United States of America');
  G.alliance = {'China-United States of America':true};
  G.bloc = {China:'NATO','United States of America':'NATO'};
  DIPLO.set(G, p.id, us.id, 80);
  p.politicalCapital = 10;
  const r = RES.recruitAlly(G, p.id, us.id, 'Russia');
  check('T1 高关系同阵营必进', r.ok && G.embargo.Russia && G.embargo.Russia.allied &&
    G.embargo.Russia.members.indexOf('United States of America')>=0, r.msg);
})();

/* --- T2 M65 海军封锁：我方海军不占优直接拒 --- */
console.log('\n--- T2 海军封锁 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], ru = G.countries.find(c=>c.id==='Russia');
  p.mil = 5; ru.mil = 20;
  const r = RES.blockade(G, p.id, 'Russia');
  check('T2 海军劣势封不住', !r.ok && /海军/.test(r.msg), r.msg);
  check('T2 navy=军力×0.3', RES.navy(ru)===6, 'navy='+RES.navy(ru));
})();

/* --- T3 M65 反间谍抓获：0.1 掷骰必中 --- */
console.log('\n--- T3 反间谍 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], ru = G.countries.find(c=>c.id==='Russia');
  INTEL.build(G,p); p.intel = 10; p.treasury = 30;
  G.spyOnPlayer = {from:ru.id, turns:2};
  const orig = sandbox.Math.random;
  sandbox.Math.random = ()=>0.1;
  const r = INTEL.counterSpy(G,p);
  sandbox.Math.random = orig;
  check('T3 抓获成功', r.ok && !G.spyOnPlayer, r.msg);
  check('T3 获15库+5情报', p.treasury===45 && p.intel===11, 'trea='+p.treasury+' intel='+p.intel);
})();

/* --- T4 M66 意识形态：归属/好感修正/颜色革命 --- */
console.log('\n--- T4 意识形态与颜色革命 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], ru = G.countries.find(c=>c.id==='Russia');
  check('T4 乾国=一元统合', IDEO.of(p)==='uni', IDEO.of(p));
  check('T4 俄罗斯=神权保守', IDEO.of(ru)==='the', IDEO.of(ru));
  check('T4 异质−30', IDEO.relMod(p,ru)===-30, 'relMod='+IDEO.relMod(p,ru));
  check('T4 同质+30', IDEO.relMod(p,p)===30);
  INTEL.build(G,p); p.intel = 20; p.treasury = 50;
  ru.unrest = 60;
  const r = INTEL.colorRev(G,p,ru);
  check('T4 颜色革命成功', r.ok && IDEO.of(ru)==='uni', r.msg);
  check('T4 扣12情报/15库', p.intel===8 && p.treasury===35, 'intel='+p.intel+' trea='+p.treasury);
  check('T4 动乱−20稳定−5', ru.unrest===40, 'unrest='+ru.unrest);
})();

/* --- T5 M66 代理人战争：年贴2库，胜战分红15 --- */
console.log('\n--- T5 代理人战争 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], us = G.countries.find(c=>c.id==='United States of America'),
        ru = G.countries.find(c=>c.id==='Russia');
  p.treasury = 100;
  const key = [us.id,ru.id].sort().join('-');
  G.war = {}; G.war[key] = {a:us.id,b:ru.id,t:1,front:30,scoreA:70,scoreB:30};
  WAR.support(G, p.id, key, us.id);
  check('T5 登记援助', G.proxy && G.proxy[key] && G.proxy[key].side===us.id);
  WAR.step(G);
  check('T5 年贴2库', p.treasury===98, 'trea='+p.treasury);
  delete G.war[key];
  WAR.step(G);
  check('T5 胜战分红15库', p.treasury===113 && !G.proxy[key], 'trea='+p.treasury);
})();

/* --- T6 M65 附庸自动抽血/驻军扣费/撤军暴涨 --- */
console.log('\n--- T6 附庸抽血与驻军 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], v = G.countries.find(c=>c.id==='Vietnam');
  v.alive = true; v.vassalOf = p.id; v.gdp = 40; v.unrest = 0;
  RES.stock(v).energy = 10; RES.stock(p).energy = 0;
  IG.stepVassals(G);
  check('T6 年缴主导资源一半', RES.stock(v).energy===5 && RES.stock(p).energy===5,
    'v.energy='+RES.stock(v).energy+' p.energy='+RES.stock(p).energy);
  check('T6 附庸动乱+2', v.unrest===2, 'unrest='+v.unrest);
  /* 驻军：年扣3库 */
  p.treasury = 20; v.garrisoned = true; v.unrest = 2;
  IG.stepVassals(G);
  check('T6 驻军年耗3库（含贡款1.7）', p.treasury>17 && p.treasury<19, 'trea='+p.treasury);
  /* 撤军：独立倾向+30 */
  const r = IG.garrisonVassal(G, v.id);
  check('T6 撤军独立倾向+30', r.ok && v.indepTend===30, 'indepTend='+v.indepTend);
})();

/* --- T7 M67 海峡危机/全面战争警告/站队 --- */
console.log('\n--- T7 全球危机链 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], ru = G.countries.find(c=>c.id==='Russia');
  G.blockade = {Russia:true};
  RES.stock(ru).energy = 5;
  GLOBAL.step(G);
  check('T7 海峡危机能源−3且只触发一次', RES.stock(ru).energy===2 && G._straitFired===true,
    'energy='+RES.stock(ru).energy);
  GLOBAL.step(G);
  check('T7 不重复扣', RES.stock(ru).energy===2);
  /* 两大阵营深入交战 → 警告 */
  G.bloc = {'United States of America':'NATO', Russia:'EAST'};
  G.war = {'Russia-United States of America':{a:'United States of America',b:'Russia',t:1,front:70,scoreA:60,scoreB:40}};
  GLOBAL.step(G);
  check('T7 全面战争警告拉响', !!G.globalAlert && G.globalAlert.turns===10, 'alert='+JSON.stringify(G.globalAlert));
  const r = GLOBAL.stance(G,'join');
  check('T7 站队解除警告', r.ok && !G.globalAlert);
})();

console.log('\n=== 结果：PASS '+pass+' / FAIL '+fail+' ===');
process.exit(fail?1:0);
