/* m85-test.js — M85 真实断供统计 / 沙盒AI核打击全结算 / 多结局 / 随机世界线 / 铁人锁档
   用法：node tools/m85-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const store = {};
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:k=>(k in store?store[k]:null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];}} };
vm.createContext(sandbox);
['engine.js','spirits.js','decisions.js','m82chains.js','narrative.js','achievements.js','advisor.js','nuclear.js','endings.js','worldline.js',
 'nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js',
 'war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js',
 'globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.ACH=ACH; globalThis.NW=NW; globalThis.ENDINGS=ENDINGS; globalThis.WORLDLINE=WORLDLINE; globalThis.RES=RES;
globalThis.newGame=newGame; globalThis.player=player; globalThis.loadGame=loadGame; globalThis.SAVE_KEY=SAVE_KEY;`, sandbox);
const ACH = sandbox.ACH, NW = sandbox.NW, ENDINGS = sandbox.ENDINGS, WORLDLINE = sandbox.WORLDLINE, RRES = sandbox.RES;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }
function fresh(){ const G = sandbox.newGame('China', null); const p = G.countries[0]; p.hist=[{g:100,s:50,l:50,t:30}]; return G; }

/* --- T1 真实断供统计 --- */
console.log('\n--- T1 断供统计 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.id = 'Russia'; p.alive = true;
  for(let i=0;i<5;i++) ACH.recordCutOff(G, 'c'+i);
  ACH.recordCutOff(G, 'c0'); /* 重复不计 */
  check('T1 断供计数满5', (p.cutOffCount||0)===5, 'cutOff='+p.cutOffCount);
  const f = ACH.check(G,p);
  check('T1 凛冬将至解锁', f.some(a=>a.id==='winter'), f.map(a=>a.id).join(','));
  check('T1 入库持久化', ACH.unlocked().indexOf('winter')>=0, '');
})();

/* --- T1b 真实禁运钩子：出口管制计入断供 --- */
console.log('\n--- T1b 禁运钩子 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.id='Russia'; p.laws = {exportCtrl:true};
  const t1 = G.countries.find(c=>c.id!==p.id);
  const r1 = RRES.embargo(G, t1.id, p.id);
  check('T1b 禁运成功', r1.ok, r1.msg);
  check('T1b 首次禁运计入断供', (p.cutOffCount||0)===1, 'cut='+p.cutOffCount);
  RRES.embargo(G, t1.id, p.id);
  check('T1b 同国重复禁运不重复计数', (p.cutOffCount||0)===1, 'cut='+p.cutOffCount);
  const t2 = G.countries.find(c=>c.id!==p.id && c.id!==t1.id);
  RRES.embargo(G, t2.id, p.id);
  check('T1b 第二个国家计入', (p.cutOffCount||0)===2, 'cut='+p.cutOffCount);
})();

/* --- T1c 第三世界之光：初始终局名次 --- */
console.log('\n--- T1c 第三世界之光 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.startBottom5 = true; p.finalRank = 2;
  const f = ACH.check(G,p);
  check('T1c 第三世界之光解锁', f.some(a=>a.id==='third_light'), f.map(a=>a.id).join(','));
})();

/* --- T2 沙盒 AI 核打击完整结算 --- */
console.log('\n--- T2 AI核打击 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  G.sandbox = true; G.year = 2028; G.START_YEAR = 1996; G.aiNukeDone = false;
  p.mil = 100; p.gdp = 200; p.globalPrestige = 60;
  const ai = G.countries.find(c=>c.id!==p.id);
  ai.ai = true; ai.tech = 90;
  const unrestBefore = ai.unrest||0;
  NW.step(G);
  check('T2 玩家军力-50%', p.mil===50, 'mil='+p.mil);
  check('T2 玩家GDP-30%', Math.abs(p.gdp-140)<0.01, 'gdp='+p.gdp);
  check('T2 声望归零', p.globalPrestige===0, '');
  check('T2 紧张度100', G.worldTension===100, 'tension='+G.worldTension);
  check('T2 全球进核冬天', G.nuclearWinter===true, '');
  check('T2 AI按下核按钮', ai.nukesUsed===true, '');
})();

/* --- T3 多结局判定 --- */
console.log('\n--- T3 多结局 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  /* 历史终结：全部同意识形态 */
  G.countries.forEach(c=>{ if(c.alive) c.ideology='dem'; });
  let r = ENDINGS.evaluate(G);
  check('T3 历史终结触发', r && r.id==='history_end', r&&r.id);
  /* 世界经济皇帝：GDP50% + 芯片/能源80% */
  G.countries.forEach(c=>{ if(c.alive && c.id!==p.id){ c.ideology='uni'; c.vassal=false; c.gdp=1; } });
  p.gdp = 1000; p.chipShare = 90; p.energyShare = 85;
  r = ENDINGS.evaluate(G);
  check('T3 世界经济皇帝触发', r && r.id==='econ_emperor', r&&r.id);
  const vassaled = G.countries.filter(c=>c.alive && c.id!==p.id && c.vassal);
  check('T3 诸国自动附庸', vassaled.length>=1, 'vassal='+vassaled.length);
})();

/* --- T4 随机世界线洗牌与种子保持 --- */
console.log('\n--- T4 世界线 ---');
(function(){
  const G = fresh();
  const seed = 123456789;
  WORLDLINE.shuffle(G, seed);
  check('T4 种子入档', G.worldSeed===seed, 'seed='+G.worldSeed);
  const snap1 = G.countries.map(c=>c.ideology+':'+c.wlSpirit).join('|');
  /* 同种子复现 */
  const G2 = fresh();
  WORLDLINE.shuffle(G2, seed);
  const snap2 = G2.countries.map(c=>c.ideology+':'+c.wlSpirit).join('|');
  check('T4 同种子同世界线', snap1===snap2, '');
  /* 不同种子不同 */
  const G3 = fresh();
  WORLDLINE.shuffle(G3, 987654321);
  check('T4 异种子可区分', G3.worldSeed!==seed, '');
  /* 开局同步：regime 跟随 ideology，叙述不与数值错配 */
  WORLDLINE.applyStart(G, G.countries[0]);
  check('T4 叙述同步本国', G.countries[0].regime===G.countries[0].ideology, '');
  check('T4 精神落位', G.countries[0].spirit===G.countries[0].wlSpirit, '');
})();

/* --- T5 铁人模式锁档 --- */
console.log('\n--- T5 铁人锁档 ---');
(function(){
  store[sandbox.SAVE_KEY] = JSON.stringify({v:2,data:{ironman:true,countries:[{alive:true}]}});
  /* loadGame 对铁人档返回 false，拒绝读档 */
  let ok = true;
  try{ ok = sandbox.loadGame(); }catch(e){ ok = 'err:'+e.message; }
  check('T5 铁人档拒绝读档', ok===false, 'ret='+ok);
})();

console.log('\n===== m85-test: PASS='+pass+' FAIL='+fail+' =====');
process.exit(fail?1:0);
