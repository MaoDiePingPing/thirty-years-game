/* m28-test.js — M28 情报与内廷：唐/明/清三模板定点验收
   用法：node tools/m28-test.js
   vm 里依次加载 engine.js / events-real.js / journal.js / leaders.js，
   验证事件把人挂进 court 计数、COURT.step 每年放血、三条升级线点火。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);

['engine.js','events-real.js','journal.js','leaders.js'].forEach(function(f){
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`
;globalThis.__JOURNAL = JOURNAL; globalThis.__LEADERS = LEADERS;
;globalThis.__setG = function(v){ G = v; };
`, sandbox);

const JOURNAL = sandbox.__JOURNAL;
const LEADERS = sandbox.__LEADERS;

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
    gridlock:0, compliance:100, apathy:0, armyLoyal:60, localFinance:0
  }, over||{});
}

function freshG(realistic){
  const c = base();
  const G = { year:1998, turn:0, log:[], _seq:0, realistic:!!realistic, countries:[c] };
  sandbox.__setG(G);
  return G;
}

/* --- T1：现实模式关着，M28 事件一律不进场 --- */
console.log('\n--- T1 realistic 关闭，事件闸门全关 ---');
(function(){
  const G = freshG(false);
  JOURNAL.init(G);
  const ids = ['m28_tang_gongshi','m28_ming_heiliao','m28_ming_qiongku',
               'm28_ming_zhengguo','m28_qing_hunbao'];
  let locked = true;
  ids.forEach(function(id){
    const j = G.journal.find(function(x){ return x.id === id; });
    if(!j){ locked = false; console.log('缺事件条目：'+id); return; }
    JOURNAL.step(G);
    if(j.state === 2) locked = false;   // ONGOING
  });
  check('T1 非现实模式下五条内廷事件都不触发', locked);
})();

/* --- T2：宫市之议采纳 → court.favoured 挂上，国库进钱、腐败动乱齐涨 --- */
console.log('\n--- T2 唐式宫市：宠臣进内廷 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  JOURNAL.init(G);
  const j = G.journal.find(function(x){ return x.id === 'm28_tang_gongshi'; });
  j.state = 2; j.year = G.year;
  const before = {treasury:c.treasury, corr:c.corr, unrest:c.unrest};
  const r = JOURNAL.choose(G, 'm28_tang_gongshi', 0);
  check('T2 宫市选项可执行', r.ok, r.msg);
  check('T2 court.favoured 挂上（抉择打 0.55 折，≥0.5）', c.court && c.court.favoured >= 0.5,
    'favoured=' + (c.court && c.court.favoured));
  check('T2 国库进钱、腐败与动乱上升',
    c.treasury > before.treasury && c.corr > before.corr && c.unrest > before.unrest,
    'treasury ' + before.treasury.toFixed(1) + '→' + c.treasury.toFixed(1)
    + '，corr ' + before.corr.toFixed(0) + '→' + c.corr.toFixed(0)
    + '，unrest ' + before.unrest.toFixed(0) + '→' + c.unrest.toFixed(0));
})();

/* --- T3：宠臣坐满三年 → 神策军专权，内廷掌兵、情报被挡 --- */
console.log('\n--- T3 宠臣坐大 → 神策军专权 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.court = {favoured:3, powerful:0, weather:0, loyal:0, slacker:0};
  for(var y=1;y<=3;y++){ G.year = 1998+y; LEADERS.COURT.step(G, c); }
  check('T3 三年后 debuff=shence', c.debuff === 'shence', 'debuff=' + c.debuff);
  check('T3 intelBlocked 屏蔽真实情报', c.intelBlocked === true);
  check('T3 armyLoyal 归零、mil 掉 8', c.armyLoyal === 0 && c.mil <= 37,
    'armyLoyal=' + c.armyLoyal + '，mil=' + c.mil.toFixed(0));
})();

/* --- T4：权臣坐满三年 → 藩镇割据，情报被挡、gridlock 累积 --- */
console.log('\n--- T4 权臣坐大 → 藩镇割据 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.court = {favoured:0, powerful:3, weather:0, loyal:0, slacker:0};
  for(var y=1;y<=3;y++){ G.year = 1998+y; LEADERS.COURT.step(G, c); }
  check('T4 三年后 debuff=fanzhen', c.debuff === 'fanzhen', 'debuff=' + c.debuff);
  check('T4 intelBlocked 屏蔽真实情报', c.intelBlocked === true);
  check('T4 gridlock 累积、corr 深腐', c.gridlock >= 1.5 && c.corr > 50,
    'gridlock=' + c.gridlock.toFixed(1) + '，corr=' + c.corr.toFixed(0));
})();

/* --- T5：直臣整顿三年 → 无人可用，财政被抽干 --- */
console.log('\n--- T5 直臣整顿 → 无人可用 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.court = {favoured:0, powerful:0, weather:0, loyal:3, slacker:0};
  const beforeT = c.treasury;
  for(var y=1;y<=3;y++){ G.year = 1998+y; LEADERS.COURT.step(G, c); }
  check('T5 三年后 apathy 破 15、compliance 掉 10',
    c.apathy >= 15 && c.compliance <= 90,
    'apathy=' + c.apathy.toFixed(0) + '，compliance=' + c.compliance.toFixed(1));
  check('T5 整顿抽干财政（treasury 净减）', c.treasury < beforeT,
    'treasury ' + beforeT.toFixed(1) + '→' + c.treasury.toFixed(1));
})();

/* --- T6：躺平吏员累积 → 财权下移，国库压到 gdp×0.04，等白骑士 --- */
console.log('\n--- T6 躺平糊弄 → 财权下移 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.court = {favoured:0, powerful:0, weather:0, loyal:0, slacker:2};
  for(var y=1;y<=4;y++){ G.year = 1998+y; LEADERS.COURT.step(G, c); }
  check('T6 localFinance 攒满 6 触发 debuff=local',
    c.debuff === 'local' && c.localFinance >= 6,
    'localFinance=' + c.localFinance + '，debuff=' + c.debuff);
  check('T6 gridlock+15、国库压到 gdp×0.04 以下',
    c.gridlock >= 15 && c.treasury <= c.gdp*0.04 + 0.001,
    'gridlock=' + c.gridlock.toFixed(0) + '，treasury=' + c.treasury.toFixed(2)
    + '，gdp×0.04=' + (c.gdp*0.04).toFixed(2));
})();

/* --- T7：墙头草年年哭穷 → 动乱涨、国库被搬空 --- */
console.log('\n--- T7 墙头草观望 ---');
(function(){
  const G = freshG(true);
  const c = G.countries[0];
  c.court = {favoured:0, powerful:0, weather:2, loyal:0, slacker:0};
  const before = {unrest:c.unrest, treasury:c.treasury};
  for(var y=1;y<=3;y++){ G.year = 1998+y; LEADERS.COURT.step(G, c); }
  check('T7 动乱上升、国库净减', c.unrest > before.unrest && c.treasury < before.treasury,
    'unrest ' + before.unrest.toFixed(0) + '→' + c.unrest.toFixed(0)
    + '，treasury ' + before.treasury.toFixed(1) + '→' + c.treasury.toFixed(1));
})();

console.log('\n==== M28 结果：' + pass + ' PASS / ' + fail + ' FAIL ====');
process.exit(fail ? 1 : 0);
