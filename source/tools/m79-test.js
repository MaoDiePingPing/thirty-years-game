/* m79-test.js — M79 存档版本号/坏档清洗 + AI 买选票/撤裁/国策/反间谍
   用法：node tools/m79-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const store = {};
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:k=>(k in store?store[k]:null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.UN=UN; globalThis.DIPLO=DIPLO; globalThis.INTEL=INTEL; globalThis.newGame=newGame;
globalThis.endYear=endYear; globalThis.saveGame=saveGame; globalThis.loadGame=loadGame; globalThis.focusStart=focusStart;`, sandbox);
const UN = sandbox.UN, DIPLO = sandbox.DIPLO, INTEL = sandbox.INTEL;
Math.random = ()=>0; /* M85审计：全文件钉死随机，禁止靠重跑过关 */

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

function fresh(){ const G = sandbox.newGame('China', null); const p = G.countries[0]; p.hist=[{g:100,s:50,l:50,t:30}]; return G; }

/* --- T1 存档版本号包裹 + 旧档平包兼容 + 版本不符拒收 --- */
console.log('\n--- T1 存档版本号 ---');
(function(){
  const G = fresh();
  G.inflation = 12;
  sandbox.saveGame();
  const raw = JSON.parse(store['thirty_years_save_v1']);
  check('T1 存档带版本号 v=2', raw.v===2 && raw.data, 'v='+raw.v);
  check('T1 数据在 data 字段', raw.data && raw.data.countries.length>0, 'countries='+(raw.data&&raw.data.countries.length));
  /* 版本不符拒收 */
  store['thirty_years_save_v1'] = JSON.stringify({v:99,data:G});
  check('T1 高版本号拒收', sandbox.loadGame()===false, 'load=false');
  /* 旧平包档兼容迁移 */
  store['thirty_years_save_v1'] = JSON.stringify(G);
  check('T1 旧平包档可读', sandbox.loadGame()===true, 'load=true');
})();

/* --- T2 存读档全字段恢复：通胀/关系/国策进度/延迟队列/附庸倾向，无 NaN --- */
console.log('\n--- T2 存读档恢复 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  G.inflation = 18;
  DIPLO.add(G, p.id, 'Russia', -35);
  /* 推一项国策，留半程进度 */
  p.focus = p.focus || {done:[],active:null,progress:0,branchActive:null};
  p.focus.active = 'foundation'; p.focus.progress = 4;
  /* 挂一条延迟账单 */
  if(typeof sandbox.scheduleMod==='function') sandbox.scheduleMod(G, 4, {gdpPct:-45,mark:'互联网泡沫破裂'});
  else G.pendingModifiers = [{triggerYear:G.year+4,target:null,effect:{gdpPct:-45,mark:'互联网泡沫破裂'}}];
  /* 附庸倾向 */
  const v = G.countries.find(c=>c.id!==p.id);
  if(v){ v.vassalOf = p.id; v.indepTend = 60; }
  sandbox.saveGame();
  const ok = sandbox.loadGame();
  vm.runInContext('globalThis.G=G', sandbox);
  check('T2 读档成功', ok===true, 'ok='+ok);
  check('T2 通胀恢复', Math.abs(sandbox.G.inflation-18)<0.001, 'inflation='+sandbox.G.inflation);
  check('T2 仇恨关系恢复', DIPLO.get(sandbox.G, p.id, 'Russia')<0, 'rel='+DIPLO.get(sandbox.G, p.id,'Russia'));
  check('T2 国策半程进度恢复', sandbox.G.countries[0].focus.active==='foundation' && sandbox.G.countries[0].focus.progress===4,
    'active='+sandbox.G.countries[0].focus.active+' prog='+sandbox.G.countries[0].focus.progress);
  check('T2 延迟队列保留', sandbox.G.pendingModifiers && sandbox.G.pendingModifiers.length>=1, 'q='+(sandbox.G.pendingModifiers||[]).length);
  const v2 = sandbox.G.countries.find(c=>c.id!==p.id);
  check('T2 附庸倾向恢复', v2 && v2.indepTend===60, 'indepTend='+(v2&&v2.indepTend));
  /* 全表无 NaN/undefined */
  let nan = 0;
  (sandbox.G.countries||[]).forEach(function(c){ JSON.stringify(c, function(k,val){ if(typeof val==='number'&&isNaN(val)) nan++; return val; }); });
  check('T2 读档无 NaN', nan===0, 'nan='+nan);
})();

/* --- T3 AI 五常买选票 --- */
console.log('\n--- T3 AI 买选票 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  const us = G.countries.find(c=>c.id==='United States of America');
  us.ai = true; us.treasury = 40;
  G.rel['Russia'][p.id]=50; G.rel['United Kingdom'][p.id]=50; G.rel['France'][p.id]=-20; /* 只留法国敌对，其余亲善 */
  Math.random = ()=>0;
  const r = UN.proposeSanction(G, p.id, 'United States of America');
  check('T3 AI 买通法国票', G.boughtVotes && G.boughtVotes['France']==='United States of America',
    'bought='+JSON.stringify(G.boughtVotes||{}));
})();

/* --- T4 AI 评估自损后牵头撤裁 --- */
console.log('\n--- T4 AI 撤裁 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.sanctioned = true;
  const us = G.countries.find(c=>c.id==='United States of America');
  us.ai = true;
  G.trade = { t1:{buyer:us.id, seller:p.id, res:'oil', vol:5} };
  DIPLO.add(G, us.id, p.id, 20);
  Math.random = ()=>0;
  UN.aiLiftSanction(G);
  check('T4 制裁被解除', p.sanctioned===false, 'sanctioned='+p.sanctioned);
})();

/* --- T5 AI 自主立国策并推进 --- */
console.log('\n--- T5 AI 国策 ---');
(function(){
  Math.random = ()=>0; /* M85审计：钉死随机，T5 必绿不赌重跑 */
  Math.random = ()=>0; /* M85审计：钉死随机，T5 必绿不赌重跑 */
  const G = fresh();
  const us = G.countries.find(c=>c.id==='United States of America');
  us.ai = true; us.treasury = 50; us.politicalCapital = 5;
  const r = sandbox.focusStart(G, us, 'foundation');
  check('T5 AI 立基建国策', r.ok && us.focus.active==='foundation', r.msg);
})();

/* --- T6 AI 反间谍截获玩家渗透 --- */
console.log('\n--- T6 AI 反间谍 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.intelAgency = true; p.intel = 10; p.treasury = 20;
  const us = G.countries.find(c=>c.id==='United States of America');
  us.ai = true; us.intelAgency = true; us.intel = 6;
  Math.random = ()=>0;
  const r = INTEL.stealTech(G, p, us);
  check('T6 渗透被截获', r.ok===false, r.msg);
  check('T6 目标自耗情报点', us.intel===2, 'intel='+us.intel);
})();

console.log('\n==== '+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
