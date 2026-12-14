/* m33-m36-test.js — M33 节点图 / M34 图论战争 / M35 国策DAG / M36 锁定与终结画面
   用法：node tools/m33-m36-test.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);

['engine.js','events-real.js','journal.js','leaders.js','war.js','graph.js'].forEach(function(f){
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`
;globalThis.__setG=function(v){G=v;};
;globalThis.__settle=settle; globalThis.__focusStart=focusStart; globalThis.__focusAvail=focusAvailable;
;globalThis.__takeover=takeoverDefeat; globalThis.__report=finalReport;
;globalThis.__NODE=NODEGRAPH; globalThis.__WAR=WAR;
`, sandbox);

const settle = sandbox.__settle, focusStart = sandbox.__focusStart;
const NODE = sandbox.__NODE, takeover = sandbox.__takeover;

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
    politicalCapital:0, fleeCapital:0, secretPolice:false,
    focus:{done:[],active:null,progress:0}, supply:1, nodes:null, links:null,
    occupiedNodes:[]
  }, over||{});
}
function freshG(realistic){
  const c = base();
  const G = { year:1998, turn:0, ap:2, log:[], picked:[], _seq:0,
    realistic:!!realistic, countries:[c], war:{}, diplomatic:{} };
  sandbox.__setG(G);
  return G;
}

/* --- T1 M33 建图：3-5 节点，内部连线含首都-要塞 --- */
console.log('\n--- T1 M33 战略节点图 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  NODE.ensure(G, c);
  check('T1 节点数 3-5', c.nodes.length>=3 && c.nodes.length<=5, 'nodes='+c.nodes.length);
  const keys = c.nodes.map(n=>n.key);
  check('T1 必含首都与要塞', keys.indexOf('capital')>=0 && keys.indexOf('fort')>=0, keys.join(','));
  const hasCapFort = c.links.some(l=>{
    const a=c.nodes[l[0]], b=c.nodes[l[1]];
    return (a.key==='capital'&&b.key==='fort')||(a.key==='fort'&&b.key==='capital');
  });
  check('T1 首都-要塞内部边存在', hasCapFort);
})();

/* --- T2 M34 相邻攻击：要塞可打，腹地不相邻被拦，打赢易主 --- */
console.log('\n--- T2 M34 相邻攻击 ---');
(function(){
  const A = base({id:'A',name:'甲',mil:120,treasury:50,ind:45,agr:50});
  const B = base({id:'B',name:'乙',mil:10,treasury:50,ind:40,agr:45});
  const G = { year:2000, turn:0, ap:2, log:[], picked:[], _seq:0,
    countries:[A,B], war:{}, diplomatic:{} };
  sandbox.__setG(G);
  NODE.ensure(G,A); NODE.ensure(G,B);
  NODE.linkFrontier(G,'A','B');
  // 不相邻的工业区直接打 → 拒
  const rFar = NODE.attackNode(G,'A','industrial');
  check('T2 不相邻节点被拒', !rFar.ok, rFar.msg);
  // 打要塞 → 打赢
  const r = NODE.attackNode(G,'A','fort');
  check('T2 要塞攻占成功', r.ok, r.msg);
  const fort = B.nodes.find(n=>n.key==='fort');
  check('T2 要塞易主给甲', fort.owner==='A', 'owner='+fort.owner);
})();

/* --- T3 M34 补给：断供攻势停滞，stepSupply 逐年掉 --- */
console.log('\n--- T3 M34 补给度 ---');
(function(){
  const A = base({id:'A',name:'甲',mil:120,treasury:0,supply:1});
  const B = base({id:'B',name:'乙',mil:10,treasury:50});
  const G = { year:2000, turn:0, log:[], picked:[], _seq:0,
    countries:[A,B], war:{}, diplomatic:{} };
  sandbox.__setG(G);
  NODE.ensure(G,A); NODE.ensure(G,B);
  NODE.linkFrontier(G,'A','B');
  NODE.stepSupply(G,A);
  check('T3 国库空 → 补给跌破1', A.supply < 1, 'supply='+A.supply.toFixed(2));
  A.supply = 0;
  const r = NODE.attackNode(G,'A','fort');
  check('T3 补给断绝攻势被拦', !r.ok && /补给断绝/.test(r.msg), r.msg);
  // 有钱则回满
  A.treasury = 50; NODE.stepSupply(G,A);
  check('T3 国库回补 → 补给回满', A.supply===1, 'supply='+A.supply);
})();

/* --- T4 M34 包围投降 --- */
console.log('\n--- T4 M34 包围 ---');
(function(){
  const A = base({id:'A',name:'甲',mil:120,treasury:50});
  const B = base({id:'B',name:'乙',mil:10,treasury:50});
  const G = { year:2000, turn:0, log:[], picked:[], _seq:0,
    countries:[A,B], war:{}, diplomatic:{} };
  sandbox.__setG(G);
  NODE.ensure(G,A); NODE.ensure(G,B);
  NODE.linkFrontier(G,'A','B');
  // 手动拿下要塞、首都、农业区，只剩工业节点被围
  B.nodes.find(n=>n.key==='fort').owner='A';
  B.nodes.find(n=>n.key==='capital').owner='A';
  B.nodes.find(n=>n.key==='agrarian').owner='A';
  NODE.encircle(G,'A',B);
  const ind = B.nodes.find(n=>n.key==='industrial');
  check('T4 被围工业节点守军投降', ind.owner==='A', 'owner='+ind.owner);
})();

/* --- T5 M35 国策DAG：前置锁、供资完工、断资烂尾 --- */
console.log('\n--- T5 M35 国策树 DAG ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.treasury = 60; c.politicalCapital = 5;
  // 重工业前置未完成 → 锁
  const rLock = focusStart(G,c,'heavy');
  check('T5 重工业被前置锁住', !rLock.ok, rLock.msg);
  // 立项基建
  const r0 = focusStart(G,c,'foundation');
  check('T5 基建立项成功', r0.ok, r0.msg);
  for(let y=1;y<=8;y++){ G.year=1998+y; settle(c); }
  check('T5 基建完工入 done', c.focus.done.indexOf('foundation')>=0 && !c.focus.active,
    'done='+c.focus.done.join(','));
  // 前置通了，重工业可立
  const r1 = focusStart(G,c,'heavy');
  check('T5 前置通后重工业可立项', r1.ok, r1.msg);
  // 断资：国库与资本抽空 → 烂尾
  c.treasury = 0; c.politicalCapital = 0;
  G.year = 2006; settle(c);
  check('T5 断资烂尾（active 清空、gdpShock 负、动乱+10）',
    !c.focus.active && c.gdpShock<0 && c.unrest>10,
    'active='+c.focus.active+' gdpShock='+c.gdpShock.toFixed(3)+' unrest='+c.unrest.toFixed(0));
})();

/* --- T6 M36 换壳锁定 + 终结报告分支 --- */
console.log('\n--- T6 M36 锁定与终结 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  takeover(c,'suzerain','外部资本集团');
  check('T6 附庸挂 defeated + takeover', c.defeated===true && c.takeover==='suzerain');
  check('T6 行动被锁（open/mil/dip）',
    (c.lockedActions||[]).indexOf('open')>=0 && c.lockedActions.indexOf('mil')>=0 && c.lockedActions.indexOf('dip')>=0,
    JSON.stringify(c.lockedActions));
  c.hist = [{g:100}];
  const r = sandbox.__report();
  check('T6 终结报告标题=附庸政权', r.title==='附庸政权', r.title);
})();

console.log('\n==== M33-M36 结果：' + pass + ' PASS / ' + fail + ' FAIL ====');
process.exit(fail ? 1 : 0);
