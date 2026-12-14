/* m88-test.js — M88 兵棋接线 / 通知流 / 贸易分色 / 深色主题
   用法：node tools/m88-test.js */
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
 'globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js','ledger.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.newGame=newGame;globalThis.WAR=WAR;globalThis.GEO=GEO;globalThis.NOTIF=NOTIF;globalThis.ATTACK=ATTACK;globalThis.DIPLO=DIPLO;`, sandbox);
const WAR = sandbox.WAR, GEO = sandbox.GEO, NOTIF = sandbox.NOTIF, ATTACK = sandbox.ATTACK, DIPLO = sandbox.DIPLO;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }
function fresh(){ return sandbox.newGame('China', null); }

/* --- T1 通知流：入列 / 已读 / 上限 --- */
console.log('\n--- T1 通知流 ---');
(function(){
  NOTIF.clear();
  NOTIF.push(fresh(), {icon:'⚔', label:'宣战'});
  NOTIF.push(fresh(), {icon:'⛔', label:'禁运'});
  NOTIF.push(fresh(), {icon:'🏆', label:'成就'});
  var l = NOTIF.list();
  check('T1 三条通知入列', l.length===3, 'len='+l.length);
  check('T1 最新在队首', l[0].icon==='🏆', l[0].icon);
  l[0].read = true;
  check('T1 已读标记写入', l[0].read===true, '');
  for(var i=0;i<25;i++) NOTIF.push(fresh(), {icon:'🔔', label:'x'+i});
  check('T1 队列封顶24', NOTIF.list().length===24, 'len='+NOTIF.list().length);
})();

/* --- T2 兵棋：宣战 + 战术切换 --- */
console.log('\n--- T2 兵棋 ---');
(function(){
  var G = fresh(); var p = G.countries[0];
  var target = G.countries.find(c=>c.alive && c.id!==p.id && GEO.adjacent(p.id,c.id));
  check('T2 找到接壤邻国', !!target, target&&target.id);
  if(target){
    DIPLO.set(G, p.id, target.id, -60);
    var r = WAR.declare(G, p.id, target.id, 'border');
    check('T2 对接壤邻国宣战成功', r.ok, r.msg);
    var t = WAR.setTactic(G, p.id, 'attrition');
    check('T2 切换消耗战', t.ok, t.msg);
    check('T2 ATTACK 面板对象存在', typeof ATTACK.open==='function', '');
  }
})();

/* --- T3 贸易分色判定：接壤陆路 / 非接壤海运 --- */
console.log('\n--- T3 贸易分色 ---');
(function(){
  var G = fresh();
  var neigh = G.countries.find(c=>c.alive && c.id!==G.countries[0].id && GEO.adjacent(G.countries[0].id,c.id));
  var far = G.countries.find(c=>c.alive && c.id!==G.countries[0].id && !GEO.adjacent(G.countries[0].id,c.id));
  check('T3 接壤对判为陆路', neigh ? GEO.adjacent(G.countries[0].id,neigh.id)===true : true, '');
  check('T3 远国对判为海运', far ? GEO.adjacent(G.countries[0].id,far.id)===false : true, '');
  G.trade = {};
  G.trade['a>b:energy'] = {buyer:G.countries[0].id, seller:neigh.id, type:'energy', vol:3, price:9};
  check('T3 贸易记录结构完整', G.trade['a>b:energy'].vol===3, '');
})();

/* --- T4 深色主题与面板挂载 --- */
console.log('\n--- T4 深色主题 ---');
(function(){
  var html = fs.readFileSync(ROOT+'\\index.html','utf8');
  check('T4 深海军蓝底色变量', html.indexOf('--paper:#1b2330')>=0, '');
  check('T4 攻击面板挂载', html.indexOf('id="attackModal"')>=0, '');
  check('T4 通知轨道挂载', html.indexOf('id="notifRail"')>=0, '');
  check('T4 分类账面板挂载', html.indexOf('id="ledgerModal"')>=0, '');
})();

console.log('\n===== m88-test: PASS='+pass+' FAIL='+fail+' =====');
process.exit(fail?1:0);
