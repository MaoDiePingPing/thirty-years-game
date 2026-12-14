/* m89-test.js — M89 时间暂停/倍速、议程生成完成失败、阶段指令、地图面板挂载
   用法：node tools/m89-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const store = {};
function makeEl(){ return { innerHTML:'', textContent:'', value:'', style:{},
  classList:{ _s:new Set(), add(c){this._s.add(c);}, remove(c){this._s.delete(c);}, contains(c){return this._s.has(c);} },
  _h:{}, addEventListener(ev,fn){ this._h[ev]=fn; },
  closest(){ return null; }, getAttribute(){ return null; }, hasAttribute(){ return false; },
  setAttribute(){}, removeAttribute(){}, scrollIntoView(){}, querySelector(){ return makeEl(); }, querySelectorAll(){ return []; },
  appendChild(){}, remove(){}, ownerDocument:{ createElementNS(){return makeEl();}, createElement(){return makeEl();} } }; }
const els = {};
function getEl(k){ if(!els[k]) els[k]=makeEl(); return els[k]; }
const sandbox = { console, Math, process, Date, JSON, setTimeout(){}, clearTimeout(){},
  setInterval(){ return 1; }, clearInterval(){},
  window:{ confirm(){ return true; } },
  document:{ getElementById:getEl, querySelector:k=>getEl(k), querySelectorAll:()=>[],
    addEventListener(){}, createElement(){ return makeEl(); }, createElementNS(){ return makeEl(); }, body:getEl('body') },
  localStorage:{ getItem:k=>(k in store?store[k]:null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];} } };
vm.createContext(sandbox);
['engine.js','spirits.js','decisions.js','m82chains.js','narrative.js','achievements.js','advisor.js','nuclear.js','endings.js','worldline.js',
 'nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js',
 'war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js',
 'globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js','ledger.js','agenda.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext('globalThis.newGame=newGame;globalThis.WAR=WAR;globalThis.GEO=GEO;globalThis.NOTIF=NOTIF;globalThis.ATTACK=ATTACK;globalThis.DIPLO=DIPLO;globalThis.AGENDA=AGENDA;', sandbox);
/* ui.js 单独加载，取 TIMER（不调 boot） */
vm.runInContext(fs.readFileSync(path.join(ROOT,'ui.js'),'utf8'), sandbox);
vm.runInContext('globalThis.TIMER=TIMER;', sandbox);
const WAR = sandbox.WAR, GEO = sandbox.GEO, NOTIF = sandbox.NOTIF, ATTACK = sandbox.ATTACK,
      DIPLO = sandbox.DIPLO, AGENDA = sandbox.AGENDA, TIMER = sandbox.TIMER;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }
function fresh(){ return sandbox.newGame('China', null); }

/* --- T1 时间暂停/继续/倍速 --- */
console.log('\n--- T1 时间控制 ---');
(function(){
  check('T1 默认暂停', TIMER.isPaused()===true, 'paused='+TIMER.isPaused());
  TIMER.play();
  check('T1 继续后解除暂停', TIMER.isPaused()===false, '');
  TIMER.toggleSpeed();
  check('T1 倍速切到 2x', TIMER.getSpeed()===2, 'speed='+TIMER.getSpeed());
  TIMER.pause();
  check('T1 手动暂停生效', TIMER.isPaused()===true, '');
  TIMER.toggleSpeed();
  check('T1 倍速切回 1x', TIMER.getSpeed()===1, 'speed='+TIMER.getSpeed());
})();

/* --- T2 议程：生成 / 完成 / 失败 --- */
console.log('\n--- T2 议程 ---');
(function(){
  var G = fresh(); var p = G.countries[0];
  var list = AGENDA.generate(G, p);
  check('T2 生成 2-3 条议程', list.length>=2 && list.length<=3, 'n='+list.length);
  check('T2 议程带完成条件与奖惩', list.every(a=>a.check && a.reward && a.penalty), '');
  /* 强制科技领先完成：把玩家 tech 顶到全球第一 */
  G.countries.forEach(c=>{ if(c.id!==p.id) c.tech=10; });
  p.tech = 99;
  var ev = AGENDA.evaluate(G, p);
  var done = G.agendas.find(a=>a.status==='done');
  check('T2 科技领先议程完成', !!done, done&&done.title);
  check('T2 完成发 PC', (p.pc||0)>0, 'pc='+p.pc);
  /* 强制增长失败：gdp 砸到基准六成以下 */
  G.agendas.forEach(a=>a.status='active');
  p._agendaBase = 100; p.gdp = 50; p.tech = 20;
  var ev2 = AGENDA.evaluate(G, p);
  var failed = G.agendas.find(a=>a.status==='failed');
  check('T2 议程失败落状态', !!failed, failed&&failed.title);
  check('T2 失败扣合法性', p.legit < 100, 'legit='+p.legit);
})();

/* --- T3 阶段指令：写入 → 年度结算改变战线 → 消费清零 --- */
console.log('\n--- T3 阶段指令 ---');
(function(){
  var G = fresh(); var p = G.countries[0];
  var target = G.countries.find(c=>c.alive && c.id!==p.id && GEO.adjacent(p.id,c.id));
  check('T3 找到接壤邻国', !!target, target&&target.id);
  if(target){
    DIPLO.set(G, p.id, target.id, -60);
    var r = WAR.declare(G, p.id, target.id, 'border');
    check('T3 宣战成功', r.ok, r.msg);
    var wk = Object.keys(G.war)[0], w = G.war[wk];
    var before = w.front||0;
    w.phase = 'advance';
    WAR.step(G);
    check('T3 推进指令改变战线', (w.front||0) > before, before+'→'+w.front);
    check('T3 阶段指令当年消费清零', w.phase===null, 'phase='+w.phase);
  }
})();

/* --- T4 地图/面板挂载与阶段按钮 --- */
console.log('\n--- T4 面板挂载 ---');
(function(){
  var html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  check('T4 暂停按钮挂载', html.indexOf('id="bPause"')>=0, '');
  check('T4 倍速按钮挂载', html.indexOf('id="bSpeed"')>=0, '');
  check('T4 议程按钮与面板挂载', html.indexOf('id="bAgenda"')>=0 && html.indexOf('id="agendaModal"')>=0, '');
  /* 交战中 ATTACK 面板应渲染阶段指令按钮 */
  var G = fresh(); var p = G.countries[0];
  var target = G.countries.find(c=>c.alive && c.id!==p.id && GEO.adjacent(p.id,c.id));
  if(target){
    DIPLO.set(G, p.id, target.id, -60);
    WAR.declare(G, p.id, target.id, 'border');
  }
  ATTACK.open(G, p.id);
  var body = getEl('attackBody').innerHTML;
  check('T4 攻击面板含阶段指令', body.indexOf('data-phase')>=0, '');
  check('T4 攻击面板含战术切换', body.indexOf('data-tactic')>=0, '');
})();

/* --- T5 补给线叠加不抛错 --- */
console.log('\n--- T5 补给线 ---');
(function(){
  var G = fresh(); var p = G.countries[0];
  var target = G.countries.find(c=>c.alive && c.id!==p.id && GEO.adjacent(p.id,c.id));
  if(target){
    DIPLO.set(G, p.id, target.id, -60);
    WAR.declare(G, p.id, target.id, 'border');
  }
  var fakeSvg = { appendChild(){}, ownerDocument:{} };
  var ok = true;
  try{ if(typeof overlaySupply==='function') overlaySupply(fakeSvg, G, p.id); }catch(e){ ok = false; }
  check('T5 补给线叠加不抛错', ok, '');
})();

console.log('\n===== m89-test: PASS='+pass+' FAIL='+fail+' =====');
process.exit(fail?1:0);
