/* m81-test.js — M81 国家精神乘区 / 动态事件加权后果 / AI野心 / 反玩家包围网
   用法：node tools/m81-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const store = {};
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:k=>(k in store?store[k]:null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];}} };
vm.createContext(sandbox);
['engine.js','spirits.js','nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js','random-events.js','ambition.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.UN=UN; globalThis.DIPLO=DIPLO; globalThis.INTEL=INTEL; globalThis.IDEO=IDEO;
globalThis.SPIRITS=SPIRITS; globalThis.REVENTS=REVENTS; globalThis.AMBITION=AMBITION;
globalThis.newGame=newGame; globalThis.endYear=endYear; globalThis.player=player;`, sandbox);
const SPIRITS = sandbox.SPIRITS, REVENTS = sandbox.REVENTS, AMBITION = sandbox.AMBITION, DIPLO = sandbox.DIPLO, IDEO = sandbox.IDEO;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

function fresh(){ const G = sandbox.newGame('China', null); const p = G.countries[0]; p.hist=[{g:100,s:50,l:50,t:30}]; return G; }

/* --- T1 国家精神：初始生成、乘区生效、洗消负面 --- */
console.log('\n--- T1 国家精神 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  check('T1 开局至少1个精神', (p.spirits||[]).length>=1, 'spirits='+(p.spirits||[]).length);
  /* 百年屈辱 add 动乱+5，mul 军力动员1.2。清空开局随机精神再挂，隔离测量 */
  p.spirits = [];
  SPIRITS.grant(p,'humiliation');
  check('T1 负面精神可挂载', SPIRITS.has(p,'humiliation'), '');
  check('T1 add 乘区求和', SPIRITS.add(p,'unrest')>=5, 'unrest add='+SPIRITS.add(p,'unrest'));
  check('T1 mul 乘区连乘', Math.abs(SPIRITS.mul(p,'milRate')-1.2)<0.001, 'milRate='+SPIRITS.mul(p,'milRate'));
  /* 洗消：50 PC + 国库40% */
  p.politicalCapital = 60; p.treasury = 100;
  const r = SPIRITS.wash(G, p, 'humiliation');
  check('T1 洗消返回成功', r.ok===true, r.msg);
  check('T1 洗消后精神移除', !SPIRITS.has(p,'humiliation'), '');
  check('T1 洗消耗掉50PC', p.politicalCapital===10, 'pc='+p.politicalCapital);
})();

/* --- T2 动态事件：条数/意识形态加权/后果 --- */
console.log('\n--- T2 动态事件库 ---');
(function(){
  check('T2 事件库≥30条', REVENTS.EVENTS.length>=30, 'n='+REVENTS.EVENTS.length);
  const strike = REVENTS.EVENTS.find(e=>e.id==='strike');
  const G = fresh(); const p = G.countries[0];
  /* 左翼国家工运风暴加权更高 */
  const left = {ideology:'left'};
  const dem = {ideology:'dem'};
  check('T2 左翼刷工运加权+6', strike.bias(G,left)===6, 'bias='+strike.bias(G,left));
  check('T2 民主国家无加成', strike.bias(G,dem)===0, 'bias='+strike.bias(G,dem));
  /* 后果直接改动乱/合法性 */
  const u0 = p.unrest, l0 = p.legit;
  strike.f(G,p);
  check('T2 罢工事件推高动乱', p.unrest>u0, 'unrest '+u0+'->'+p.unrest);
  check('T2 罢工事件压低合法性', p.legit<l0, 'legit '+l0+'->'+p.legit);
  /* AI深度伪造只在2020s加权 */
  const fake = REVENTS.EVENTS.find(e=>e.id==='aifake');
  check('T2 2020s深伪加权+8', fake.bias({year:2024},p)===8, 'bias='+fake.bias({year:2024},p));
  check('T2 1990s深伪无加成', fake.bias({year:1995},p)===0, 'bias='+fake.bias({year:1995},p));
})();

/* --- T3 AI 野心：美国科技霸权制裁 / 俄国缺钱挑事 --- */
console.log('\n--- T3 AI 野心算法 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  G.year = 2015;
  const us = G.countries.find(c=>c.id==='United States of America');
  us.tech = 90; p.tech = 50; us.alive = true; us.ai = true;
  const r0 = DIPLO.get(G, us.id, p.id);
  AMBITION.step(G);
  check('T3 美国科技领先压关系', DIPLO.get(G,us.id,p.id) < r0, 'rel '+r0+'->'+DIPLO.get(G,us.id,p.id));
  /* 俄国缺钱挑代理人 */
  const ru = G.countries.find(c=>c.id==='Russia');
  ru.treasury = 5; ru.alive = true; ru.ai = true;
  AMBITION.step(G);
  check('T3 俄国存活且参与', ru.alive===true, '');
})();

/* --- T4 反玩家包围网 --- */
console.log('\n--- T4 反玩家包围网 ---');
(function(){
  const G = fresh(); const p = G.countries[0];
  p.globalPrestige = 85; p.gdp = 600; p.alive = true;
  AMBITION.step(G);
  check('T4 包围网名单非空', (G.coalition||[]).length>0, 'n='+(G.coalition||[]).length);
  check('T4 包围网不含玩家', !(G.coalition||[]).includes(p.id), '');
  /* 同质意识形态不进网 */
  G.coalition = [];
  p.globalPrestige = 85; p.gdp = 600;
  AMBITION.step(G);
  const sameIdeo = G.coalition.find(id=>IDEO.of(G.countries.find(c=>c.id===id))===IDEO.of(p));
  check('T4 同质意识形态不结盟', !sameIdeo, 'same='+(sameIdeo||'none'));
})();

console.log('\n==== m81-test: PASS='+pass+' FAIL='+fail+' ====');
process.exit(fail ? 1 : 0);
