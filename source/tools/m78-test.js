/* m78-test.js — M78 五维雷达 + P社称号 + 核废土标记
   用法：node tools/m78-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.UN=UN; globalThis.WAR=WAR; globalThis.DIPLO=DIPLO; globalThis.finalReport=finalReport; globalThis.newGame=newGame;`, sandbox);
const UN = sandbox.UN, WAR = sandbox.WAR, DIPLO = sandbox.DIPLO, finalReport = sandbox.finalReport;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

function fresh(){ const G = sandbox.newGame('China', null); const p = G.countries[0]; p.hist=[{g:100,s:50,l:50,t:30}]; return G; }

/* --- T1 雷达五轴 --- */
console.log('\n--- T1 五维雷达 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  const r = finalReport();
  check('T1 雷达存在', r.radar && r.radar.axes.length===5, 'axes='+(r.radar&&r.radar.axes.length));
  const names = r.radar.axes.map(a=>a.n).join(',');
  check('T1 五轴齐全', names.includes('政治')&&names.includes('经济')&&names.includes('外交')&&names.includes('社会')&&names.includes('军事'), names);
  r.radar.axes.forEach(a=>check('T1 '+a.n+' 在0-100', a.v>=0&&a.v<=100, 'v='+a.v));
})();

/* --- T2 超级大国 --- */
console.log('\n--- T2 超级大国 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.gdp=270; p.tech=75; p.globalPrestige=75;
  const r = finalReport();
  check('T2 称号超级大国', r.rank && r.rank.rank==='超级大国', r.rank&&r.rank.rank);
  check('T2 标题压过成长评级', r.title==='超级大国', r.title);
})();

/* --- T3 赛博朋克极权地狱 --- */
console.log('\n--- T3 赛博朋克极权地狱 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.gdp=120; p.tech=70; p.open=20; p.unrest=20; p.globalPrestige=30;
  const r = finalReport();
  check('T3 称号极权地狱', r.rank && r.rank.rank==='赛博朋克极权地狱', r.rank&&r.rank.rank);
})();

/* --- T4 绿色乌托邦 --- */
console.log('\n--- T4 绿色乌托邦 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.gdp=110; p.legit=75; p.ind=20; p.open=60; p.unrest=25; p.globalPrestige=40;
  const r = finalReport();
  check('T4 称号绿色乌托邦', r.rank && r.rank.rank==='绿色乌托邦', r.rank&&r.rank.rank);
})();

/* --- T5 濒临解体 --- */
console.log('\n--- T5 濒临解体 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.gdp=90; p.legit=20; p.unrest=65; p.globalPrestige=10;
  const r = finalReport();
  check('T5 称号濒临解体', r.rank && r.rank.rank==='濒临解体', r.rank&&r.rank.rank);
})();

/* --- T6 核废土：核打击打标记 + 终局判定 --- */
console.log('\n--- T6 核废土 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  const t = G.countries.find(c=>c.ai);
  p.nukes=1;
  DIPLO.set(G,p.id,t.id,-70);
  WAR.declare(G,p.id,t.id);
  const r = UN.nukeStrike(G,t.id);
  check('T6 核打击落地', r.ok, r.msg);
  check('T6 nukesUsed 标记', p.nukesUsed===true, 'nukesUsed='+p.nukesUsed);
  p.gdp=40; p.hist=[{g:100,s:50,l:50,t:30}];
  const fr = finalReport();
  check('T6 称号核废土', fr.rank && fr.rank.rank==='核废土', fr.rank&&fr.rank.rank);
})();

/* --- T7 普通国度：不抢称号，退回成长评级 --- */
console.log('\n--- T7 普通国度 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.gdp=140; p.tech=40; p.legit=50; p.unrest=30; p.open=50; p.ind=50; p.globalPrestige=30;
  const r = finalReport();
  check('T7 无特殊称号', r.rank===null, r.rank&&r.rank.rank);
  check('T7 保留成长评级', !!r.title, r.title);
})();

/* --- T8 编年史：宣战计数 --- */
console.log('\n--- T8 编年史 ---');
(function(){
  const G = sandbox.newGame('China', null); const p = G.countries[0];
  const t = G.countries.find(c=>c.ai);
  DIPLO.set(G,p.id,t.id,-70);
  WAR.declare(G,p.id,t.id);
  const r = finalReport();
  const warRow = r.chronicle.find(x=>x.k==='战争');
  check('T8 宣战计入编年史', warRow && warRow.v.includes('发动 1 次'), warRow&&warRow.v);
})();

/* --- T9 核按钮计数 + 辐射墓志铭 --- */
console.log('\n--- T9 核与墓志铭 ---');
(function(){
  const G = sandbox.newGame('China', null); const p = G.countries[0];
  const t = G.countries.find(c=>c.ai);
  p.nukes=1;
  DIPLO.set(G,p.id,t.id,-70);
  WAR.declare(G,p.id,t.id);
  UN.nukeStrike(G,t.id);
  p.gdp=200; p.hist=[{g:100,s:50,l:50,t:30}];
  const r = finalReport();
  const nu = r.chronicle.find(x=>x.k==='核武');
  check('T9 核按钮计数', nu && nu.v.includes('1 次'), nu&&nu.v);
  check('T9 辐射墓志铭', r.epitaph.includes('辐射废土'), r.epitaph);
})();

/* --- T10 超级大国墓志铭 --- */
console.log('\n--- T10 超级大国 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.gdp=270; p.tech=75; p.globalPrestige=75;
  const r = finalReport();
  check('T10 碎骨王座墓志铭', r.epitaph.includes('碎骨'), r.epitaph);
})();

/* --- T11 附庸墓志铭 --- */
console.log('\n--- T11 附庸 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.defeated=true; p.takeover='suzerain'; p.suzerainName='美利坚'; p.alive=false;
  const r = finalReport();
  check('T11 租来的办公桌', r.epitaph.includes('办公桌都是租来的'), r.epitaph);
})();

/* --- T12 绿色乌托邦经济差墓志铭 --- */
console.log('\n--- T12 乌托邦 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.gdp=105; p.legit=75; p.ind=20; p.open=60; p.unrest=25; p.globalPrestige=40; p.tech=30;
  const r = finalReport();
  check('T12 乌托邦称号', r.rank && r.rank.rank==='绿色乌托邦', r.rank&&r.rank.rank);
  check('T12 不吃饭墓志铭', r.epitaph.includes('不吃饭'), r.epitaph);
})();

/* --- T13 正常存活墓志铭 --- */
console.log('\n--- T13 奇迹 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.gdp=140; p.tech=40; p.legit=50; p.unrest=30; p.open=50; p.ind=50; p.globalPrestige=30;
  const r = finalReport();
  check('T13 绞肉机奇迹墓志铭', r.epitaph.includes('奇迹'), r.epitaph);
})();

/* --- T14 被制裁计入编年史 --- */
console.log('\n--- T14 制裁 ---');
(function(){
  const G = sandbox.newGame('China', null); const p = G.countries[0];
  const t = G.countries.find(c=>c.ai);
  UN.P5.forEach(pid=>DIPLO.set(G,pid,p.id,30));
  G.countries.forEach(o=>{ if(o.alive && o.id!==p.id) DIPLO.set(G,o.id,p.id,30); });
  UN.proposeSanction(G,p.id,t.id);
  const rep = finalReport();
  const row = rep.chronicle.find(x=>x.k==='安理会');
  check('T14 被全球制裁计数', row && row.v.includes('被全球制裁 1 次'), row&&row.v);
})();

console.log('\n==== '+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
