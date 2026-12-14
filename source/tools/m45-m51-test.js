/* m45-m51-test.js — M45 聚光灯 / M46 平衡 / M47 事件并发 / M48 战时指挥 / M49 卡片 / M51 节点图常驻
   用法：node tools/m45-m51-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','war.js','graph.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext('globalThis.G=G; globalThis.WAR=WAR; globalThis.JOURNAL=JOURNAL; globalThis.newGame=newGame;', sandbox);
const WAR = sandbox.WAR, JOURNAL = sandbox.JOURNAL;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 M46 平衡：行动点 3、初始国库翻倍 --- */
console.log('\n--- T1 开局平衡 ---');
(function(){
  const G = sandbox.newGame('China', null);
  check('T1 行动点=3', G.ap===3 && G.maxAp===3, 'ap='+G.ap+'/'+G.maxAp);
  const p = G.countries[0];
  check('T1 国库翻倍（基准30→60）', p.treasury>=58, 'treasury='+p.treasury);
})();

/* --- T2 M47 事件并发上限 --- */
console.log('\n--- T2 事件条 ---');
(function(){
  const G = sandbox.newGame('China', null);
  JOURNAL.init(G);
  check('T2 事件条已初始化', Array.isArray(G.journal) && G.journal.length>0, 'n='+G.journal.length);
  JOURNAL.step(G);
  check('T2 step 不崩', true);
})();

/* --- T3 M48 指挥：计划下达/借债/撤退 --- */
console.log('\n--- T3 战时指挥 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const A = G.countries[0];
  const B = G.countries.find(c=>c.id==='Japan');
  G.war = {'China|Japan':{a:'China',b:'Japan',front:0,t:1,nodeCtrl:{}}};
  const r1 = WAR.issuePlan(G,'China','assault');
  check('T3 强攻计划下达', r1.ok && G.war['China|Japan'].aPlan==='assault', r1.msg);
  const cash = A.treasury;
  const r2 = WAR.issuePlan(G,'China','borrow');
  check('T3 借债国库+25 债务+28', r2.ok && A.treasury===cash+25 && A.debt>=28, 'treasury='+A.treasury+' debt='+A.debt);
})();

/* --- T4 计划在 step 生效、越界战报 --- */
console.log('\n--- T4 计划生效 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const A = G.countries[0]; A.mil=70; A.stab=60; A.treasury=50;
  G.war = {'China|Japan':{a:'China',b:'Japan',front:0,t:1,nodeCtrl:{}}};
  WAR.issuePlan(G,'China','assault');
  WAR.step(G);
  const w = G.war['China|Japan'];
  check('T4 强攻后战线前推或计划已消费', !w || w.aPlan===null, 'front='+(w&&w.front));
})();

/* --- T5 静态：卡片流/遮罩/节点图面板入页面 --- */
console.log('\n--- T5 页面结构 ---');
const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
check('T5 外交卡片容器 #dipCards', html.includes('id="dipCards"'));
check('T5 聚光灯遮罩 #spotlight', html.includes('id="spotlight"'));
check('T5 战时指挥弹窗 #warCmd', html.includes('id="warCmd"'));
check('T5 外交卡片容器 #dipCards', html.includes('id="dipCards"'));

/* --- T6 M52 政治资本放水 --- */
console.log('\n--- T6 政治资本 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  check('T6 开局政治资本=15', (p.politicalCapital||0)===15, 'pc='+p.politicalCapital);
  const src = fs.readFileSync(path.join(ROOT,'engine.js'),'utf8');
  check('T6 基建 costPC=0', /id:'foundation'[^}]*costPC:0/.test(src));
  check('T6 年度无暴乱回补 PC', /unrest < 40\) c\.politicalCapital/.test(src));
})();

/* --- T7 M52 地图弃线改色块 --- */
console.log('\n--- T7 战区罗盘 ---');
(function(){
  const src = fs.readFileSync(path.join(ROOT,'map.js'),'utf8');
  /* M90 修订：己方战区允许空心虚线环（M45 后有意设计），只要求交战敌国用色块、不拉虚线连线 */
  const ow = src.split('overlayWar')[1].split('function overlayAnchors')[0];
  const foeSeg = ow.split('交战敌国')[1] || '';
  check('T7 交战敌国用色块不拉线', !foeSeg.includes('stroke-dasharray'), '');
  const ui = fs.readFileSync(path.join(ROOT,'ui.js'),'utf8');
  check('T7 拔河态势条入战况面板', ui.includes('我方腹地') && ui.includes('战区罗盘'));
  check('T7 旧节点图面板已撤', !fs.readFileSync(path.join(ROOT,'index.html'),'utf8').includes('graphSvg'));
})();

console.log('\n==== M45-M51 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
