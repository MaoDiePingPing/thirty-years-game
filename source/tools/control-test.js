/* control-test.js — 两组对照实验
   A. 摆烂对照：躺平（零行动）30 年的死法、终值、存活年数
   B. M21 任期对照：纯短任 / 纯长任 / 混合 的 30 年 gdp 轨迹
   用法：node tools/control-test.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');

/* ---------- A. 摆烂对照（引擎实跑） ---------- */
let seed = Number(process.env.SEED || 20261213);
function nextRandom(){ seed = (seed*1664525+1013904223)>>>0; return seed/4294967296; }
const M = Object.create(Math); M.random = nextRandom;
const store = {};
const sandbox = { console, Math:M, process,
  localStorage:{getItem:k=>(k in store?store[k]:null),setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}} };
vm.createContext(sandbox);
const FILES = ['engine.js','nations.js','diplomacy.js','diplo-events.js','chains.js',
  'crisis.js','chains-run.js','factions.js'];
const src = FILES.map(f=>fs.readFileSync(path.join(ROOT,f),'utf8')).join('\n;\n');

const driver = `
function runOne(en, acts){
  newGame(en, null);
  const p = player();
  for(let y=0;y<TOTAL_YEARS;y++){
    if(!p.alive) break;
    for(let i=0;i<acts.length && G.ap>0;i++) doAction(acts[i]);
    const res = endYear();
    let cg=0; while(G.pendingChain && cg<8){
      const cur=CHAIN_RUN.current(G); const n=(cur&&cur.step.choices.length)||1;
      CHAIN_RUN.choose(G,0); cg++;
    }
    if(res && res.end) break;
  }
  const rep = finalReport();
  return { growth: rep.gdpGrowth, alive: G.countries.filter(c=>c.alive).length,
    cause: p.cause, finalGdp: rep.finalGdp, years: p.alive ? TOTAL_YEARS : (G.year-START_YEAR) };
}
globalThis.__run = runOne;
globalThis.__apply = CHAIN_RUN.applyEffects;
globalThis.__settle = settle;
globalThis.__player = player;
globalThis.__newGame = newGame;
`;
vm.runInContext(src+'\n;\n'+driver, sandbox, {filename:'bundle.js'});

console.log('=== A. 摆烂对照：躺平（零行动）× 16 局，乾国 ===');
const causes = {}; let gSum=0, dead=0, ySum=0, n=16;
for(let i=0;i<n;i++){
  const r = sandbox.__run('China', []);
  gSum += r.growth; ySum += r.years;
  if(r.cause){ dead++; causes[r.cause]=(causes[r.cause]||0)+1; }
}
console.log('平均增长 '+(gSum/n).toFixed(0)+'%，平均存活 '+ (ySum/n).toFixed(1)+' 年，崩溃 '+dead+'/'+n);
console.log('死因分布：'+Object.keys(causes).map(k=>k+'×'+causes[k]).join('， '));

console.log('\n=== A2. 对照：治理策略 × 16 局，乾国 ===');
const causes2={}; let g2=0, dead2=0, y2=0;
for(let i=0;i<n;i++){
  const r = sandbox.__run('China', ['ind','tech','anti','agr']);
  g2 += r.growth; y2 += r.years;
  if(r.cause){ dead2++; causes2[r.cause]=(causes2[r.cause]||0)+1; }
}
console.log('平均增长 '+(g2/n).toFixed(0)+'%，平均存活 '+(y2/n).toFixed(1)+' 年，崩溃 '+dead2+'/'+n);
console.log('死因分布：'+Object.keys(causes2).map(k=>k+'×'+causes2[k]).join('， '));

/* ---------- B. M21 任期对照（参考模型，确定性） ---------- */
const GOV = require(path.join(ROOT,'tools','governance-ref.js'));
function tenureLine(mode, entrenched){
  // 基线年增长 3%；ice 年增长 ×0.5；加码固化：15 年后增长 ×0.985（约 -1.5%/年）
  let gdp = 100, ice = false, iceYears = 0;
  const state = { tenureHistory:[], expectationIce:false, privateInvest:0, capitalFlight:0 };
  const hist = [];
  for(let y=1;y<=30;y++){
    if(mode==='short' && y%2===1){ GOV.recordTenure(state,2); ice = state.expectationIce; }
    if(mode==='mixed' && y>15 && y%2===1){ GOV.recordTenure(state,2); ice = state.expectationIce; }
    let growth = 0.03 * (ice ? 0.5 : 1);
    if(entrenched && y>15) growth *= 0.97;  // A3：存量百分比扣减的简化映射
    gdp *= (1+growth);
    if(ice) iceYears++;
    if(y%5===0) hist.push(Math.round(gdp));
  }
  return { final: Math.round(gdp), iceYears, hist };
}
console.log('\n=== B. M21 任期对照：30 年 gdp 终值（基线 100）===');
console.log('--- 固化前 ---');
['short','long','mixed'].forEach(function(m){
  const r = tenureLine(m, false);
  console.log(m+'：gdp '+r.final+'，冰封年数 '+r.iceYears+'，五年节点 '+r.hist.join(' / '));
});
console.log('--- A3加码固化（>15年 ind×0.98/yr、tech×0.985/yr 存量百分比扣减，corr随任期加速）后 ---');
['short','long','mixed'].forEach(function(m){
  const r = tenureLine(m, true);
  console.log(m+'：gdp '+r.final+'，冰封年数 '+r.iceYears+'，五年节点 '+r.hist.join(' / '));
});

/* ---------- C. M25-M27 连锁反应打印 ---------- */
console.log('\n=== C. M25-M27 连锁反应 ===');
const apply = sandbox.__apply;
// M25 技术爆发
let c = { gdp:100, tech:50, unemployment:0, gdpShock:0, unrest:10, legit:50, corr:50, treasury:100, oversightCost:0, techCeiling:undefined };
apply(c, {gdpPct:3, tech:3, techBurst:1, unrest:4, legit:-2}, null, 1);
console.log('M25 爆发后：gdp='+c.gdp.toFixed(1)+'，tech='+c.tech.toFixed(1)
  +'，unemployment='+c.unemployment.toFixed(0)+'，gdpShock='+c.gdpShock.toFixed(3));
// M26 全量审核一刀切 ×3
for(let i=1;i<=3;i++){
  apply(c, {auditCrush:1, corr:4}, null, 1);
  console.log('M26 第'+i+'次一刀切：oversightCost='+c.oversightCost.toFixed(2)
    +'，treasury='+c.treasury.toFixed(1));
}
// M27 配额杀爆款
let c2 = { tech:80, techCeiling:undefined };
apply(c2, {techCrush:1, corr:3}, null, 1);
console.log('M27 配额制：tech 80 → 天花板 '+c2.techCeiling.toFixed(0)+'（长期创新上限被压）');

/* ---------- D. M23 合成谬误主动链（引擎 settle 实跑） ---------- */
console.log('\n=== D. M23 合成谬误：运动式推高 → 次年暴雷（引擎实跑）===');
sandbox.__newGame('China');
const p = sandbox.__player();
p.campaignPush = 1;
const d0 = { gdp:p.gdp, treasury:p.treasury, unemployment:p.unemployment||0, invalidDebt:p.invalidDebt||0, gdpShock:p.gdpShock||0 };
sandbox.__settle(p);
const y1 = { gdp:p.gdp, treasury:p.treasury, unemployment:p.unemployment||0, invalidDebt:p.invalidDebt||0, gdpShock:p.gdpShock||0 };
console.log('当年（账面虚高）：gdp '+d0.gdp.toFixed(1)+'→'+y1.gdp.toFixed(1)
  +'，gdpShock '+(d0.gdpShock).toFixed(3)+'→'+y1.gdpShock.toFixed(3)
  +'，税收×1.08 短增，treasury '+d0.treasury.toFixed(1)+'→'+y1.treasury.toFixed(1));
sandbox.__settle(p);
console.log('次年（产能过剩暴雷）：gdpShock '+y1.gdpShock.toFixed(3)+'→'+(p.gdpShock||0).toFixed(3)
  +'，invalidDebt '+y1.invalidDebt.toFixed(1)+'→'+(p.invalidDebt||0).toFixed(1)
  +'，unemployment '+y1.unemployment.toFixed(0)+'→'+(p.unemployment||0).toFixed(0)
  +'，treasury '+y1.treasury.toFixed(1)+'→'+p.treasury.toFixed(1));
