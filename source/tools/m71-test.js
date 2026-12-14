/* m71-test.js — M71 AI公平(延迟队列/通胀全球) / 槽位锁死 / 领土交割 / 政变二元结局
   用法：node tools/m71-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.TRAITS=TRAITS; globalThis.CRISIS=CRISIS; globalThis.CHAIN_RUN=CHAIN_RUN; globalThis.WAR=WAR; globalThis.LEADERS=LEADERS; globalThis.NODEGRAPH=NODEGRAPH; globalThis.newGame=newGame; globalThis.focusStart=focusStart; globalThis.focusState=focusState; globalThis.scheduleMod=scheduleMod; globalThis.runPendingModifiers=runPendingModifiers;`, sandbox);
const TRAITS = sandbox.TRAITS, CRISIS = sandbox.CRISIS, WAR = sandbox.WAR, LEADERS = sandbox.LEADERS, NODEGRAPH = sandbox.NODEGRAPH,
      focusStart = sandbox.focusStart, focusState = sandbox.focusState,
      scheduleMod = sandbox.scheduleMod, runPendingModifiers = sandbox.runPendingModifiers;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 延迟队列全球生效：AI 条目到期一样落账 --- */
console.log('\n--- T1 AI 延迟队列 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const ai = G.countries.find(c=>c.ai);
  check('T1 找到 AI 国家', !!ai, ai ? ai.id : 'none');
  ai.gdp = 100; ai.treasury = 50; ai.unrest = 5;
  G.year = 2000;
  scheduleMod(G, 4, {gdpPct:-45, treasuryPct:-0.25, unrest:10, mark:'AI泡沫破裂'}, ai.id);
  check('T1 AI 条目入队', G.pendingModifiers.length===1);
  G.year = 2003; runPendingModifiers(G);
  check('T1 未到期不动', G.pendingModifiers.length===1);
  G.year = 2004; runPendingModifiers(G);
  check('T1 到期出队', G.pendingModifiers.length===0);
  check('T1 AI GDP被啃(-45%)', Math.abs(ai.gdp-55)<1, 'gdp='+ai.gdp.toFixed(1));
  check('T1 AI 国库按GDP扣(-25%×新GDP)', Math.abs(ai.treasury-36.25)<1, 'treasury='+ai.treasury.toFixed(1));
  check('T1 AI 动乱+10', ai.unrest===15, 'unrest='+ai.unrest);
})();

/* --- T2 AI 通胀：自己的通胀账，GDP同样减半、动乱挤兑 --- */
console.log('\n--- T2 AI 通胀 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const ai = G.countries.find(c=>c.ai && c.trait==='finance') || G.countries.find(c=>c.ai);
  ai.gdp = 100; ai.unrest = 5; ai.inflation = 100;
  TRAITS.step(G);
  check('T2 AI 通胀年衰5', Math.abs(ai.inflation-95)<0.01, 'inf='+ai.inflation);
  check('T2 AI GDP被通胀啃近半', ai.gdp>50 && ai.gdp<56, 'gdp='+ai.gdp.toFixed(1));
  check('T2 AI >60 年动乱+10', ai.unrest===15, 'unrest='+ai.unrest);
})();

/* --- T3 槽位锁死：选定路线后常规国策/兄弟路线全拒，第二阶段落地解锁 --- */
console.log('\n--- T3 槽位锁死 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const F = focusState(p);
  const r = focusStart(G,p,'loop');
  check('T3 内循环选定', r.ok && F.branchActive==='loop', r.msg);
  const rb = focusStart(G,p,'road');
  check('T3 兄弟路线一带一路被拒', !rb.ok, rb.msg);
  const rf = focusStart(G,p,'heavy');
  check('T3 常规重工业被拒', !rf.ok, rf.msg);
  const s2 = TRAITS.stage2Nodes('loop')[0];
  const rs = focusStart(G,p,s2.id);
  check('T3 第二阶段供销社可深化', rs.ok, rs.msg);
  check('T3 第二阶段落地后槽位释放', F.branchActive===null, 'branchActive='+F.branchActive);
  const rf2 = focusStart(G,p,'heavy');
  check('T3 解锁后常规国策可立', rf2.ok || rf2.msg.indexOf('前置')>=0, rf2.msg);
})();

/* --- T4 领土交割：和平会议后节点真实易主、产出归赢家 --- */
console.log('\n--- T4 领土交割 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const q = G.countries.find(c=>c.ai);
  NODEGRAPH.ensure(G, q);
  NODEGRAPH.ensure(G, p);
  G.war = {};
  const k = [p.id,q.id].sort().join('|');
  G.war[k] = {a:p.id, b:q.id, front:30, nodeCtrl:{depth:1}};
  const before = q.nodes.filter(n=>n.owner===q.id).length;
  const r = WAR.peace(G, p.id, q.id);
  check('T4 议和达成', r.ok, r.msg);
  const moved = q.nodes.filter(n=>n.owner===p.id);
  check('T4 节点真实易主(≥1块)', moved.length>=1, 'moved='+moved.length+' / before='+before);
  check('T4 易主节点守军清零', moved.every(n=>n.garrison===0), 'garrison='+moved.map(n=>n.garrison).join(','));
  const rec = p.occupiedNodes && p.occupiedNodes.some(o=>o.of===q.id);
  check('T4 占领记录入册', !!rec);
})();

/* --- T5 政变二元结局：成功军政府上台，失败 Game Over --- */
console.log('\n--- T5 政变换代 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.legit = 10; p.unrest = 90;
  if(p.factions && p.factions.army) p.factions.army.power = 90;
  const oldRand = Math.random;
  Math.random = ()=>0.99;
  LEADERS.coupCheck(G);
  check('T5 政变成功→军政府', p.regime==='军政府' && p.alive, 'regime='+p.regime);
  Math.random = ()=>1;
  p._coupDone = false; p.legit = 8; p.unrest = 95;
  if(p.factions && p.factions.army) p.factions.army.power = 0;
  LEADERS.coupCheck(G);
  check('T5 政变失败→Game Over', p.defeated===true && p.cause==='coup', 'defeated='+p.defeated+' cause='+p.cause);
  Math.random = oldRand;
})();

/* --- T6 危机事件 bubbleCrash 标记仍在 --- */
console.log('\n--- T6 泡沫标记 ---');
(function(){
  const dot = CRISIS.LIST.find(c=>c.id==='cx_dotcom');
  const a = dot.steps[0].choices[0];
  check('T6 扶持挂4年bubbleCrash', a.then && a.then[0].kind==='bubbleCrash' && a.then[0].years===4);
})();

console.log('\n=== 结果：PASS '+pass+' / FAIL '+fail+' ===');
process.exit(fail?1:0);
