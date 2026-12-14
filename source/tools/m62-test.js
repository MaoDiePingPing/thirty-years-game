/* m62-test.js — M62 多边禁运/海上封锁 + M63 间谍四行动/反间谍 + M64 附庸抽取/驻军
   用法：node tools/m62-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.G=G; globalThis.WAR=WAR; globalThis.IG=IG; globalThis.TECH=TECH; globalThis.RES=RES; globalThis.INTEL=INTEL; globalThis.NODEGRAPH=NODEGRAPH; globalThis.newGame=newGame;`, sandbox);
const WAR = sandbox.WAR, IG = sandbox.IG, TECH = sandbox.TECH, RES = sandbox.RES, INTEL = sandbox.INTEL, NODEGRAPH = sandbox.NODEGRAPH;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 建机构与年产情报 --- */
console.log('\n--- T1 情报机构 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.treasury = 50; p.politicalCapital = 15;
  const b = INTEL.build(G, p);
  check('T1 建机构成功', b.ok && INTEL.built(p), b.msg);
  check('T1 扣25库/5PC', p.treasury===25 && p.politicalCapital===10, 'trea='+p.treasury+' pc='+p.politicalCapital);
  INTEL.step(G);
  check('T1 年产情报点', (p.intel||0)>=3, 'intel='+p.intel);
})();

/* --- T2 窃取科技 --- */
console.log('\n--- T2 偷科技 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], ru = G.countries.find(c=>c.id==='Russia');
  INTEL.build(G,p); p.intel = 20; p.treasury = 50;
  ru.techTree = {t_internet:true, t_egov:true};
  const r = INTEL.stealTech(G, p, ru);
  check('T2 偷取成功', r.ok && (TECH.unlocked(p,'t_internet')||TECH.unlocked(p,'t_egov')), r.msg);
  check('T2 扣8情报/10库', p.intel===12 && p.treasury===40, 'intel='+p.intel+' trea='+p.treasury);
})();

/* --- T3 煽动罢工 --- */
console.log('\n--- T3 煽动 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], ru = G.countries.find(c=>c.id==='Russia');
  INTEL.build(G,p); p.intel = 20; p.treasury = 50;
  const s0 = ru.stab, u0 = ru.unrest;
  const r = INTEL.incite(G, p, ru);
  check('T3 煽动成功', r.ok, r.msg);
  check('T3 稳定−8动乱+10', ru.stab===s0-8 && ru.unrest===u0+10, 'stab '+s0+'→'+ru.stab);
})();

/* --- T4 破坏工业区三年倒计时 --- */
console.log('\n--- T4 破坏 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], ru = G.countries.find(c=>c.id==='Russia');
  INTEL.build(G,p); p.intel = 20; p.treasury = 50;
  NODEGRAPH.ensure(G, ru);
  const ind = ru.nodes.find(n=>n.type==='industrial');
  const i0 = ind.y.ind;
  const r = INTEL.sabotage(G, p, ru, 'industrial');
  check('T4 破坏成功', r.ok, r.msg);
  check('T4 产出−2挂3年', ind.y.ind===i0-2 && ru.sabotage.years===3, 'ind '+i0+'→'+ind.y.ind);
  INTEL.step(G); INTEL.step(G); INTEL.step(G);
  check('T4 三年后修复', !ru.sabotage && ind.y.ind===i0, 'ind='+ind.y.ind);
})();

/* --- T5 策反附庸 --- */
console.log('\n--- T5 策反 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const v = G.countries.find(c=>c.id==='Vietnam');
  v.vassalOf = 'Russia'; v.indepTend = 20;
  INTEL.build(G,p); p.intel = 30; p.treasury = 60;
  const r = INTEL.bribeVassal(G, p, v.id);
  check('T5 策反成功', r.ok && !v.vassalOf && v.indepTend===100, r.msg);
})();

/* --- T6 反间谍 --- */
console.log('\n--- T6 反间谍 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  INTEL.build(G,p); p.intel = 10;
  const r = INTEL.counterSpy(G, p);
  check('T6 反间谍执行扣4情报(抓获则回补)', p.intel>=6, 'intel='+p.intel+' '+r.msg);
})();

/* --- T7 多边禁运翻倍 --- */
console.log('\n--- T7 多边禁运 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], ru = G.countries.find(c=>c.id==='Russia');
  G.alliance = {}; G.alliance[[p.id,ru.id].sort().join('-')] = true;
  p.politicalCapital = 10; p.laws = {exportCtrl:true};
  const r = RES.recruitAlly(G, p.id, ru.id, 'Japan');
  check('T7 拉盟友执行扣3PC', p.politicalCapital===7, 'pc='+p.politicalCapital+' '+r.msg);
  /* 手动挂同盟禁运，验证惩罚翻倍 */
  G.embargo = {Japan:{allied:true,members:['Russia']}};
  const jp = G.countries.find(c=>c.id==='Japan');
  RES.stock(jp).energy = 0; RES.stock(jp).chip = 0; RES.stock(jp).mineral = 0;
  jp.treasury = 0;
  const g0 = jp.gdp, u0 = jp.unrest;
  RES.step(G);
  check('T7 同盟禁运GDP×0.92', Math.abs(jp.gdp-g0*0.92)<0.01, 'gdp '+g0.toFixed(1)+'→'+jp.gdp.toFixed(1));
  check('T7 同盟禁运动乱+6', jp.unrest===u0+6, 'unrest='+jp.unrest);
})();

/* --- T8 海上封锁切断贸易 --- */
console.log('\n--- T8 封锁 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0], jp = G.countries.find(c=>c.id==='Japan');
  jp.gdp = 200; jp.mil = 0; p.mil = 40; /* M65：对方海军归零才无突围概率 */
  const r = RES.blockade(G, p.id, jp.id);
  check('T8 海军占优封锁成功', r.ok && G.blockade[jp.id], r.msg);
  /* 封锁下贸易不履约 */
  RES.trade(G, jp.id, p.id, 'chip', 2);
  jp.treasury = 20;
  RES.step(G);
  check('T8 封锁国贸易线被掐', !G.trade || !Object.keys(G.trade).length, 'trade='+JSON.stringify(G.trade));
})();

/* --- T9 附庸抽取与驻军 --- */
console.log('\n--- T9 附庸深化 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const v = G.countries.find(c=>c.id==='Vietnam');
  v.vassalOf = p.id; v.treasury = 10; v.gdp = 40; v.indepTend = 0;
  RES.stock(v).energy = 10; RES.stock(p).energy = 0;
  const ex = IG.extractVassal(G, v.id);
  check('T9 抽走一半资源', ex.ok && RES.stock(p).energy===5 && RES.stock(v).energy===5, ex.msg);
  /* 驻军：独立倾向增长减半 + 年耗3库 */
  const g = IG.garrisonVassal(G, v.id);
  check('T9 驻军挂上', g.ok && v.garrisoned, g.msg);
  p.treasury = 20;
  IG.stepVassals(G);
  check('T9 驻军年耗3库', p.treasury<20 && p.treasury>15, 'trea='+p.treasury);
  check('T9 驻军压独立倾向', v.indepTend < 14, 'indep='+v.indepTend);
})();

/* --- T10 静态挂载 --- */
console.log('\n--- T10 静态 ---');
(function(){
  const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  check('T10 intel.js 入包', html.includes('intel.js') && html.includes('intelBody'));
  const ui = fs.readFileSync(path.join(ROOT,'ui.js'),'utf8');
  check('T10 暗战面板/四行动/拉盟友/封锁', /renderIntel/.test(ui)&&/data-op="steal"/.test(ui)&&/data-ally/.test(ui)&&/data-block/.test(ui));
  const intel = fs.readFileSync(path.join(ROOT,'intel.js'),'utf8');
  check('T10 四行动+反间谍齐全', /stealTech/.test(intel)&&/incite/.test(intel)&&/sabotage/.test(intel)&&/bribeVassal/.test(intel)&&/counterSpy/.test(intel));
  const res = fs.readFileSync(path.join(ROOT,'resource.js'),'utf8');
  check('T10 盟友跟进/海上封锁', /recruitAlly/.test(res)&&/blockade/.test(res));
  const ig = fs.readFileSync(path.join(ROOT,'ig.js'),'utf8');
  check('T10 抽资源/驻军导出', /extractVassal/.test(ig)&&/garrisonVassal/.test(ig));
})();

console.log('\n==== M62 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
