/* m82-test.js — M82 历史决议 / 多阶段事件链 / 年度史诗长卷
   用法：node tools/m82-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const store = {};
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:k=>(k in store?store[k]:null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];}} };
vm.createContext(sandbox);
['engine.js','spirits.js','decisions.js','m82chains.js','narrative.js','nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.DIPLO=DIPLO; globalThis.SPIRITS=SPIRITS; globalThis.DECISIONS=DECISIONS;
globalThis.M82CHAINS=M82CHAINS; globalThis.NARRATIVE=NARRATIVE;
globalThis.newGame=newGame; globalThis.player=player;`, sandbox);
const DECISIONS = sandbox.DECISIONS, M82CHAINS = sandbox.M82CHAINS, NARRATIVE = sandbox.NARRATIVE, SPIRITS = sandbox.SPIRITS;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

function fresh(){ const G = sandbox.newGame('China', null); const p = G.countries[0]; p.hist=[{g:100,s:50,l:50,t:30}]; return G; }

/* --- T1 历史决议：前置校验 / 投入兑现 / 断供惩罚 --- */
console.log('\n--- T1 历史决议 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  /* 条件不满足时拒绝 */
  G.year = 1998; p.gdp = 100;
  let r = DECISIONS.start(G,p,'reclaim');
  check('T1 条件不足拒绝启动', r.ok===false, r.msg);
  /* 凑齐条件：2024、GDP第一、科技领先、国库充足 */
  G.year = 2024;
  G.countries.forEach(c=>{ if(c.id!==p.id){ c.gdp=200; c.tech=20; } });
  p.gdp = 900; p.tech = 95; p.treasury = 1000;
  r = DECISIONS.start(G,p,'reclaim');
  check('T1 条件满足启动决议', r.ok===true, r.msg);
  /* 连续投入3年兑现 */
  for(let i=0;i<3;i++){ p.treasury=1000; r = DECISIONS.advance(G,p); }
  check('T1 决议投满兑现', r.done===true, 'r='+JSON.stringify(r));
  check('T1 获得万邦来朝精神', SPIRITS.has(p,'wanbang'), '');
  check('T1 声望+50', (p.globalPrestige||0)>=50, 'prestige='+p.globalPrestige);
  /* 断供惩罚：国库不足启动后投入失败 */
  p.decision = null; p.treasury = 10;
  r = DECISIONS.start(G,p,'currency');
  if(r.ok){ p.treasury=0; r = DECISIONS.advance(G,p); }
  check('T1 断供失败受罚', r.failed===true && p.legit<50, 'failed='+r.failed+' legit='+p.legit);
})();

/* --- T2 多阶段事件链跳转 --- */
console.log('\n--- T2 事件链 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  /* 罢工→镇压→流血冲突 */
  M82CHAINS.trigger(G,'strike');
  let r = M82CHAINS.choose(G,0);
  check('T2 镇压转入流血冲突', G.chain82 && G.chain82.key==='strikeBlood', 'key='+(G.chain82&&G.chain82.key));
  r = M82CHAINS.choose(G,0);
  check('T2 流血冲突终局清链', G.chain82===null, '');
  /* 罢工→放任→直接分裂 */
  M82CHAINS.trigger(G,'strike');
  M82CHAINS.choose(G,1);
  check('T2 放任导致分裂亡国', p.alive===false && p.split===true, 'alive='+p.alive);
  /* 地震→瞒报→切尔诺贝利 */
  const G2 = fresh(); const p2 = G2.countries[0];
  M82CHAINS.trigger(G2,'quake');
  M82CHAINS.choose(G2,1);
  check('T2 瞒报转入切尔诺贝利', G2.chain82 && G2.chain82.key==='quakeChern', '');
  M82CHAINS.choose(G2,0);
  check('T2 切尔诺贝利终局清链', G2.chain82===null, '');
  /* 边境→增兵→代理人热战 */
  const G3 = fresh(); const p3 = G3.countries[0];
  G3.tension = 0;
  M82CHAINS.trigger(G3,'border');
  M82CHAINS.choose(G3,1);
  check('T2 增兵转入代理人热战', G3.chain82 && G3.chain82.key==='borderHot', '');
  check('T2 增兵世界紧张+15', G3.tension>=15, 'tension='+G3.tension);
  M82CHAINS.choose(G3,0);
  check('T2 热战终局清链', G3.chain82===null, '');
})();

/* --- T3 年度史诗长卷定向 --- */
console.log('\n--- T3 史诗长卷 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  G.inflation = 45; p.unrest = 70; p.globalPrestige = 80;
  const txt = NARRATIVE.generateChronicle(G,p,2024,{gdp:100});
  check('T3 长卷非空且够长', txt && txt.length>=40, 'len='+(txt&&txt.length));
  check('T3 高通胀写纸币废纸', txt.indexOf('纸币')>=0, '');
  check('T3 高动乱写火光', txt.indexOf('火光')>=0, '');
  check('T3 高声望写万邦来朝', txt.indexOf('万邦来朝')>=0, '');
  check('T3 收尾历史将记住', txt.indexOf('历史将记住')>=0, '');
  /* 制裁定向 */
  G.sanctionedBy = ['USA'];
  const txt2 = NARRATIVE.generateChronicle(G,p,2024,{gdp:100});
  check('T3 被制裁写大使退场', txt2.indexOf('退场')>=0, '');
})();

console.log('\n==== m82-test: PASS='+pass+' FAIL='+fail+' ====');
process.exit(fail ? 1 : 0);
