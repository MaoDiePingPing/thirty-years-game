/* m53-test.js — M53 事件按需隐藏 / 内阁大臣 / 国策卡片 / 阵营同盟 / 战争盟友 / 教程面板
   用法：node tools/m53-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','cabinet.js','war.js','graph.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext('globalThis.G=G; globalThis.WAR=WAR; globalThis.JOURNAL=JOURNAL; globalThis.DIPLO=DIPLO; globalThis.CABINET=CABINET; globalThis.newGame=newGame; globalThis.__FOCUS=FOCUS_TREE;', sandbox);
const WAR = sandbox.WAR, JOURNAL = sandbox.JOURNAL, DIPLO = sandbox.DIPLO, CABINET = sandbox.CABINET;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 内阁：开局四臣、召见涨忠心 --- */
console.log('\n--- T1 内阁大臣 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  check('T1 开局内阁 4 位重臣', p.cabinet && p.cabinet.length===4, 'n='+(p.cabinet&&p.cabinet.length));
  const posts = p.cabinet.map(m=>m.post).join(',');
  check('T1 财政/军务/内务/监察齐备（M54 官制本土化）', /财政大臣/.test(posts)&&/军务大臣/.test(posts)&&/内务大臣/.test(posts)&&/监察御史/.test(posts), posts);
  const m0 = p.cabinet[0], before = m0.loyalty, ap0 = G.ap, pc0 = p.politicalCapital||0;
  const r = CABINET.audience(G, p, 0);
  check('T1 召见成功、忠心+8、财政大臣 PC+3、耗 1 AP', r.ok && m0.loyalty>=before+7 && (p.politicalCapital||0)>=pc0+3 && G.ap===ap0-1,
    r.msg+' loyalty='+before+'→'+m0.loyalty+' ap='+G.ap);
  check('T1 忠奸读数：忠臣/持中/墙头草', ['忠臣','持中','墙头草'].indexOf(CABINET.traitOf(m0.loyalty))>=0, CABINET.traitOf(m0.loyalty));
})();

/* --- T2 阵营：欧共体盟内不得互宣，盟友清单 --- */
console.log('\n--- T2 阵营同盟 ---');
(function(){
  const G = sandbox.newGame('China', null);
  check('T2 德法同属欧共体', DIPLO.sameBloc(G,'Germany','France')===true);
  check('T2 中德不同阵营', DIPLO.sameBloc(G,'China','Germany')===false);
  const A = G.countries.find(c=>c.id==='Germany'), B = G.countries.find(c=>c.id==='France');
  DIPLO.set(G,A.id,B.id,-80);
  A.mil=60; A.stab=50; A.treasury=20; A.ai=false;
  const chk = WAR.canDeclare(G,A,B);
  check('T2 盟内宣战被拦', !chk.ok && /阵营/.test(chk.why), chk.why);
  const allies = DIPLO.alliesOf(G,'Germany').map(a=>a.id);
  check('T2 盟友清单含同阵营波兰', allies.indexOf('Poland')>=0, allies.join(','));
})();

/* --- T3 拉拢盟友：花 PC、拉关系、过线结盟 --- */
console.log('\n--- T3 拉拢盟友 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const t = G.countries.find(c=>c.id==='India');
  p.politicalCapital = 10; G.diploAp = 1;
  DIPLO.set(G,p.id,t.id,30);
  const r = DIPLO.exec(G,'court',t.id);
  check('T3 拉拢盟友执行', r.ok, r.msg);
  check('T3 关系+18、PC−3', DIPLO.get(G,p.id,t.id)===48 && p.politicalCapital===7, 'rel='+DIPLO.get(G,p.id,t.id)+' pc='+p.politicalCapital);
  DIPLO.set(G,p.id,t.id,40); p.politicalCapital=10; G.diploAp=1;
  const r2 = DIPLO.exec(G,'court',t.id);
  check('T3 关系过 55 自动结盟', r2.ok && !!G.alliance[[p.id,t.id].sort().join('-')], 'rel='+DIPLO.get(G,p.id,t.id));
})();

/* --- T4 国策卡片：四条都写清投入与回报 --- */
console.log('\n--- T4 国策说明卡 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const rows = sandbox.__FOCUS || null;
  check('T4 FOCUS_TREE 导出', Array.isArray(rows) && rows.length===4, 'n='+(rows&&rows.length));
  if(rows){
    const all = rows.every(f=>f.rewardTxt && /年/.test(f.rewardTxt) && /完工/.test(f.rewardTxt));
    check('T4 每条国策有投入/年数/完工收益文案', all, rows.map(f=>f.id).join(','));
  }
})();

/* --- T5 事件条：未触发隐藏，summary 不报酝酿中 --- */
console.log('\n--- T5 事件按需隐藏 ---');
(function(){
  const G = sandbox.newGame('China', null);
  JOURNAL.init(G);
  const sum = JOURNAL.summary(G);
  check('T5 无事待决时不报「酝酿中」', !/酝酿/.test(sum), sum);
  check('T5 pendingList 空', JOURNAL.pendingList(G).length===0);
})();

/* --- T6 战争参战方：状态带盟友名单 --- */
console.log('\n--- T6 战争盟友 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const A = G.countries.find(c=>c.id==='Germany'), B = G.countries.find(c=>c.id==='France');
  G.war = {[WAR ? 'Germany|France' : '']:{a:'Germany',b:'France',front:10,t:1,nodeCtrl:{}}};
  const s = WAR.status(G, A);
  check('T6 战局带 myAllies/foeAllies 字段', s.wars[0] && Array.isArray(s.wars[0].myAllies) && Array.isArray(s.wars[0].foeAllies),
    JSON.stringify(s.wars[0]&&{m:s.wars[0].myAllies,f:s.wars[0].foeAllies}));
})();

/* --- T7 教程面板真实存在 --- */
console.log('\n--- T7 教程锚点 ---');
(function(){
  const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  check('T7 内阁面板 #cabinetBody', html.includes('id="cabinetBody"'));
  check('T7 国策树 #focusBody', html.includes('id="focusBody"'));
  check('T7 外交行动 #dipActs', html.includes('id="dipActs"'));
  check('T7 cabinet.js 已挂载', html.includes('cabinet.js'));
})();

console.log('\n==== M53 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
