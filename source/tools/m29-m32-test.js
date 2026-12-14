/* m29-m32-test.js — M29 内廷挂钩 / M30 战线占领 / M31 政治资本国策 / M32 地图底色
   用法：node tools/m29-m32-test.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);

['engine.js','events-real.js','journal.js','leaders.js','war.js'].forEach(function(f){
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`
;globalThis.__setG=function(v){G=v;};
;globalThis.__settle=settle; globalThis.__applyAction=applyAction;
;globalThis.__whiteKnight=whiteKnightTakeover; globalThis.__takeover=takeoverDefeat;
;globalThis.__WAR=WAR; globalThis.__LEADERS=LEADERS; globalThis.__JOURNAL=JOURNAL;
`, sandbox);

const settle = sandbox.__settle, applyAction = sandbox.__applyAction;
const whiteKnight = sandbox.__whiteKnight, takeover = sandbox.__takeover;
const WAR = sandbox.__WAR, LEADERS = sandbox.__LEADERS;

let pass = 0, fail = 0;
function check(name, cond, detail){
  if(cond){ pass++; console.log('[PASS] ' + name + (detail?'  '+detail:'')); }
  else { fail++; console.log('[FAIL] ' + name + (detail?'  '+detail:'')); }
}

function base(over){
  return Object.assign({
    id:'t', name:'测试国', regime:'unitary_syncretic', pop:40, gdp:100,
    ind:45, agr:50, tech:40, mil:45, corr:50, open:30, coh:60,
    legit:50, stab:60, unrest:10, treasury:30, debt:20, rigid:0,
    gdpShock:0, alive:true, ai:false, pending:[], cause:null, hist:[],
    gridlock:0, compliance:100, apathy:0, armyLoyal:60, localFinance:0,
    politicalCapital:0, fleeCapital:0, plan:null, secretPolice:false, occupiedNodes:[]
  }, over||{});
}
function freshG(realistic){
  const c = base();
  const G = { year:1998, turn:0, ap:2, log:[], picked:[], _seq:0, realistic:!!realistic, countries:[c] };
  sandbox.__setG(G);
  return G;
}

/* --- T1 M29 权臣黑材料：可反复提交，同年一次，攒政治资本 --- */
console.log('\n--- T1 M29 权臣黑材料反复提交 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.court = {favoured:0,powerful:1,weather:0,loyal:0,slacker:0};
  const r1 = LEADERS.COURT.submitDirt(G, c);
  check('T1 首次递黑材料成功', r1.ok, r1.msg);
  check('T1 腐败+3、政治资本+2、停转+0.5',
    c.corr===53 && c.politicalCapital===2 && Math.abs(c.gridlock-0.5)<0.01,
    'corr='+c.corr+' pc='+c.politicalCapital+' gridlock='+c.gridlock);
  const r2 = LEADERS.COURT.submitDirt(G, c);
  check('T1 同年重复提交被拦', !r2.ok, r2.msg);
  G.year = 1999;
  const r3 = LEADERS.COURT.submitDirt(G, c);
  check('T1 次年可再递', r3.ok, r3.msg);
})();

/* --- T2 M29 墙头草逃资累积，白骑士入场收编买家资本 --- */
console.log('\n--- T2 M29 逃资挂钩白骑士 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.court = {favoured:0,powerful:0,weather:2,loyal:0,slacker:0};
  for(let y=1;y<=3;y++){ G.year=1998+y; LEADERS.COURT.step(G,c); }
  check('T2 fleeCapital 逐年累积', c.fleeCapital > 0, 'fleeCapital='+c.fleeCapital.toFixed(2));
  whiteKnight(c);
  check('T2 买家资本=逃资', c.buyerCapital === Math.round(c.fleeCapital),
    'buyerCapital='+c.buyerCapital+' fleeCapital='+c.fleeCapital.toFixed(2));
})();

/* --- T3 M31 镇压/收买攒政治资本 --- */
console.log('\n--- T3 M31 政治资本获取 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.unrest = 40;
  const r1 = applyAction(c,'suppress',true);
  check('T3 镇压执行', r1.ok, r1.msg);
  check('T3 政治资本+2、动乱−8', c.politicalCapital===2 && c.unrest===32,
    'pc='+c.politicalCapital+' unrest='+c.unrest);
  const r2 = applyAction(c,'bribe',true);
  check('T3 收买执行', r2.ok, r2.msg);
  check('T3 政治资本再+2', c.politicalCapital===4, 'pc='+c.politicalCapital);
})();

/* --- T4 M31 五年计划：立项→年年供资→完工 / 断资烂尾 --- */
console.log('\n--- T4 M31 五年计划 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.politicalCapital = 20; c.treasury = 100;
  const r = sandbox.focusStart(G, c, 'foundation');
  check('T4 基建立项成功', r.ok && c.focus.active==='foundation', r.msg);
  // 供资八年，每年 settle 一次（国库与政治资本够）
  for(let y=1;y<=8;y++){ G.year=1998+y; settle(c); }
  check('T4 八年供资后基建完工入 done',
    c.focus.done.indexOf('foundation')>=0 && !c.focus.active,
    'done='+c.focus.done.join(','));
  // 立项重工业后断资：国库掏空、政治资本归零 → 烂尾
  sandbox.focusStart(G, c, 'heavy');
  c.treasury = 0; c.politicalCapital = 0;
  G.year = 2008; settle(c);
  check('T4 断资烂尾（active 清空、gdpShock 为负、动乱抬升）',
    !c.focus.active && c.gdpShock < 0 && c.unrest > 10,
    'active='+c.focus.active+' gdpShock='+c.gdpShock.toFixed(3)+' unrest='+c.unrest.toFixed(0));

  // 对照组：有钱有资本，基建应完工
  const c2 = base({politicalCapital:20, treasury:100});
  sandbox.focusStart(G, c2, 'foundation');
  for(let y=1;y<=8;y++) settle(c2);
  check('T4 供资充足基建完工（done 入列、gdpShock 转正）',
    c2.focus.done.indexOf('foundation')>=0 && c2.gdpShock >= 0.02,
    'gdpShock='+c2.gdpShock.toFixed(3)+' ind='+c2.ind.toFixed(0));
})();

/* --- T5 M31 特务机构：戳破假账，官僚记仇 --- */
console.log('\n--- T5 M31 特务机构 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.infoAsym = 60; c.bureaucraticApathy = 10;
  const r = applyAction(c,'secret',true);
  check('T5 设立成功', r.ok, r.msg);
  check('T5 infoAsym−15、apathy+8、flag 挂上',
    c.secretPolice && c.infoAsym===45 && c.bureaucraticApathy===18,
    'infoAsym='+c.infoAsym+' apathy='+c.bureaucraticApathy);
})();

/* --- T6 M30 战线节点：front>70 夺腹地，议和交割工业 --- */
console.log('\n--- T6 M30 战线节点与交割 ---');
(function(){
  const A = base({id:'A',name:'甲',ind:50,treasury:50,mil:60});
  const B = base({id:'B',name:'乙',ind:40,treasury:50,mil:30});
  const G = { year:2000, turn:0, ap:2, log:[], picked:[], _seq:0, countries:[A,B], war:{}, diplomatic:{} };
  sandbox.__setG(G);
  const w = {since:0, a:'A', b:'B', t:5, front:80, nodeCtrl:{frontier:0,depth:1,heart:1},
              aDrain:10, bDrain:20, casus:'边境争端'};
  G.war['A|B'] = w;
  const indB = B.ind, indA = A.ind;
  const r = WAR.peace(G,'A','B');
  check('T6 议和达成', r.ok, r.msg);
  check('T6 赢家拿到节点（occupiedNodes 非空）', A.occupiedNodes.length>0,
    'nodes='+JSON.stringify(A.occupiedNodes));
  check('T6 输家工业掉得比无节点时更多', B.ind < indB-5,
    'B.ind '+indB+'→'+B.ind.toFixed(0));
})();

/* --- T7 M30 断供溃败：国库见底战线被反推；私有化将领断供带兵割据 --- */
console.log('\n--- T7 M30 断供溃败与私兵割据 ---');
(function(){
  const A = base({id:'A',name:'甲',treasury:0,mil:60,privatized:false});
  const B = base({id:'B',name:'乙',treasury:50,mil:40});
  const G = { year:2000, turn:0, ap:2, log:[], picked:[], _seq:0, countries:[A,B], war:{} };
  sandbox.__setG(G);
  G.war['A|B'] = {since:0,a:'A',b:'B',t:1,front:10,nodeCtrl:{frontier:0,depth:0,heart:0},
                   aDrain:0,bDrain:0,casus:'边境争端'};
  WAR.step(G);
  const w = G.war['A|B'];
  check('T7 断供方战线被反推（front 下降）', w.front < 10, 'front='+w.front);

  // 私有化将领 + 断供 → warlord 换壳
  const A2 = base({id:'A',name:'甲',treasury:0,mil:60,privatized:true});
  const B2 = base({id:'B',name:'乙',treasury:50,mil:40});
  G.countries = [A2,B2];
  G.war = {};
  G.war['A|B'] = {since:0,a:'A',b:'B',t:1,front:10,nodeCtrl:{frontier:0,depth:0,heart:0},
                   aDrain:0,bDrain:0,casus:'边境争端'};
  WAR.step(G);
  check('T7 私有化将领断供 → warlord 换壳',
    A2.takeover==='warlord' && A2.defeated===true,
    'takeover='+A2.takeover+' defeated='+A2.defeated);
})();

console.log('\n==== M29-M32 结果：' + pass + ' PASS / ' + fail + ' FAIL ====');
process.exit(fail ? 1 : 0);
