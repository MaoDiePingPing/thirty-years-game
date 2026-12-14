/* m61-test.js — M61 假机制修复(代差叠加/厌战衰减/教育乘区/环保概率门)
   + 资源贸易禁运 + 地块建设/精准打击 + UI 静态
   用法：node tools/m61-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','graph.js','map.js','ig.js','tech.js','resource.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.G=G; globalThis.WAR=WAR; globalThis.IG=IG; globalThis.TECH=TECH; globalThis.RES=RES; globalThis.NODEGRAPH=NODEGRAPH; globalThis.newGame=newGame;`, sandbox);
const WAR = sandbox.WAR, IG = sandbox.IG, TECH = sandbox.TECH, RES = sandbox.RES, NODEGRAPH = sandbox.NODEGRAPH;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 代差叠加 1.5^gap --- */
console.log('\n--- T1 代差叠加 ---');
(function(){
  const src = fs.readFileSync(path.join(ROOT,'war.js'),'utf8');
  check('T1 代差按 1.5^gap 叠加', /Math\.pow\(1\.5,\s*gapAB/.test(src), 'gap2=×2.25');
  const G = sandbox.newGame('China', null);
  const a = G.countries[0], b = G.countries.find(c=>c.id==='Russia');
  a.techTree = {t_internet:true,t_egov:true,t_green:true,t_ai:true,t_quantum:true};
  b.techTree = {t_internet:true};
  const gap = TECH.gap(a,b);
  check('T1 两档代差 gap=2', gap===2, 'gap='+gap);
})();

/* --- T2 厌战停战衰减 --- */
console.log('\n--- T2 厌战衰减 ---');
(function(){
  const G = sandbox.newGame('China', null);
  G.war = null; G.warExhaustion = 70;
  WAR.step(G);
  check('T2 无战事年 −8', G.warExhaustion===62, 'exh=70→'+G.warExhaustion);
  G.warExhaustion = 5; WAR.step(G);
  check('T2 不扣成负数', G.warExhaustion===0, 'exh='+G.warExhaustion);
})();

/* --- T3 教育法 researchRate 乘区 --- */
console.log('\n--- T3 教育乘区 ---');
(function(){
  function base(){
    const G = sandbox.newGame('China', null);
    const p = G.countries[0];
    p.treasury = 100; p.politicalCapital = 20;
    const t0 = p.tech;
    TECH.research(G, p, 't_internet');
    return p.tech - t0;
  }
  function edu(){
    const G = sandbox.newGame('China', null);
    const p = G.countries[0];
    p.laws = {education:true};
    p.treasury = 100; p.politicalCapital = 20;
    const t0 = p.tech;
    TECH.research(G, p, 't_internet');
    return p.tech - t0;
  }
  const b = base(), e = edu();
  check('T3 教育法研发收益 ×1.2', e >= b*1.19, 'base='+b+' edu='+e);
})();

/* --- T4 环保法危机概率门 --- */
console.log('\n--- T4 环保概率门 ---');
(function(){
  const src = fs.readFileSync(path.join(ROOT,'crisis.js'),'utf8');
  check('T4 环保法事件概率 ×0.7', /laws\.environment && Math\.random\(\) > 0\.7/.test(src));
})();

/* --- T5 资源产出/贸易/短缺/禁运 --- */
console.log('\n--- T5 资源贸易禁运 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const ru = G.countries.find(c=>c.id==='Russia');
  check('T5 俄能源禀赋高', RES.endow(ru).energy>=7, 'energy='+RES.endow(ru).energy);
  /* 贸易签约 */
  p.treasury = 20;
  const tr = RES.trade(G, p.id, ru.id, 'energy', 2);
  check('T5 贸易协议签成', tr.ok, tr.msg);
  RES.step(G);
  check('T5 履约进货入库存', RES.stock(p).energy >= 2, 'energy='+RES.stock(p).energy);
  /* 短缺惩罚：清空库存后工业/军力受损 */
  delete G.trade;
  RES.stock(p).energy = 0; RES.stock(p).chip = 0; RES.stock(p).mineral = 0;
  const mil0 = p.mil, ind0 = p.ind;
  RES.step(G);
  check('T5 断石油军力流失', p.mil < mil0, 'mil '+mil0+'→'+p.mil);
  check('T5 断芯片工业滑坡', p.ind < ind0, 'ind '+ind0+'→'+p.ind);
  /* 禁运：无管制法被拒 */
  const noLaw = RES.embargo(G, ru.id, p.id);
  check('T5 无管制法禁运被拒', !noLaw.ok, noLaw.msg);
  p.laws = p.laws || {}; p.laws.exportCtrl = true;
  const emb = RES.embargo(G, ru.id, p.id);
  check('T5 立管制法后禁运成功', emb.ok, emb.msg);
  /* 被禁运国缺资源：黑市或崩盘 */
  RES.stock(ru).energy = 0; ru.treasury = 0;
  const g0 = ru.gdp;
  RES.step(G);
  check('T5 被禁运买不起则GDP受损', ru.gdp < g0, 'gdp '+g0.toFixed(1)+'→'+ru.gdp.toFixed(1));
})();

/* --- T6 地块建设与精准打击 --- */
console.log('\n--- T6 地块 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  NODEGRAPH.ensure(G, p);
  p.treasury = 30; p.politicalCapital = 10;
  const node = p.nodes.find(n=>n.type==='industrial');
  const ind0 = node.y.ind, gar0 = node.garrison;
  const imp = NODEGRAPH.improve(G, p, node.key);
  check('T6 重点建设成', imp.ok, imp.msg);
  check('T6 建设工业+3守军+10', node.y.ind===ind0+3 && node.garrison===gar0+10, 'ind '+ind0+'→'+node.y.ind);
  check('T6 建设扣12库/2PC', p.treasury===18 && p.politicalCapital===8, 'trea='+p.treasury);
  const ru = G.countries.find(c=>c.id==='Russia');
  NODEGRAPH.ensure(G, ru);
  const ind = ru.nodes.find(n=>n.type==='industrial');
  const gi = ind.y.ind, gg = ind.garrison, rt = ru.treasury;
  const raid = NODEGRAPH.raidNode(G, p, ru, 'industrial');
  check('T6 精准打击成', raid.ok, raid.msg);
  check('T6 打击毁产出守军', ind.y.ind===Math.max(0,gi-2) && ind.garrison===Math.max(0,gg-20), '');
})();

/* --- T7 静态挂载 --- */
console.log('\n--- T7 静态 ---');
(function(){
  const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  check('T7 resource.js 入包', html.includes('resource.js'));
  check('T7 资源面板挂载', html.includes('resBody')&&html.includes('resPanel'));
  const ui = fs.readFileSync(path.join(ROOT,'ui.js'),'utf8');
  check('T7 renderResources/禁运/建设/打击', /renderResources/.test(ui)&&/data-embargo/.test(ui)&&/data-improve/.test(ui)&&/data-raid/.test(ui));
  const ig = fs.readFileSync(path.join(ROOT,'ig.js'),'utf8');
  check('T7 资源出口管制法入池', ig.includes('exportCtrl'));
  const map = fs.readFileSync(path.join(ROOT,'map.js'),'utf8');
  check('T7 经济悬停显示禀赋', /RES\.endow/.test(map));
  const res = fs.readFileSync(path.join(ROOT,'resource.js'),'utf8');
  check('T7 三资源/贸易/禁运/黑市', /energy/.test(res)&&/trade/.test(res)&&/embargo/.test(res)&&/黑市/.test(res)||/三倍/.test(res));
})();

console.log('\n==== M61 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
