/* m55-test.js — M57 宣战理由/战争分数/和平会议 + M55 地图模式静态
   用法：node tools/m55-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','cabinet.js','war.js','graph.js','map.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.G=G; globalThis.WAR=WAR; globalThis.DIPLO=DIPLO; globalThis.newGame=newGame;`, sandbox);
const WAR = sandbox.WAR, DIPLO = sandbox.DIPLO;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 宣战理由库 --- */
console.log('\n--- T1 宣战理由 ---');
(function(){
  check('T1 CB 四条：要塞/工业/赔款/附庸', WAR.CB_LIST.length===4, WAR.CB_LIST.map(x=>x.id).join(','));
  const v = WAR.cbById('vassal');
  check('T1 附庸 CB 需求 100 分', v && v.cost===100, v && v.n);
  check('T1 cbById 兜底返回要塞', WAR.cbById('nope').id==='border');
})();

/* --- T2 战争分数与会议信息 --- */
console.log('\n--- T2 战争分数 ---');
(function(){
  const G = sandbox.newGame('China', null);
  G.war = {'China|Russia':{a:'China',b:'Russia',t:3,front:30,scoreA:60,scoreB:0,nodeCtrl:{depth:1,heart:0},aDrain:0,bDrain:0,casus:'索取边境要塞',casusType:'border'}};
  const info = WAR.conferenceInfo(G,'China','Russia');
  check('T2 会议信息读战绩 60', info.ok && info.score===60, 'score='+info.score);
  check('T2 会议信息带敌国名与理由', /Russia|俄罗斯/.test(info.enemy) && /要塞/.test(info.casus), info.enemy+' / '+info.casus);
})();

/* --- T3 条款按战绩分门控 --- */
console.log('\n--- T3 条款门控 ---');
(function(){
  const G = sandbox.newGame('China', null);
  G.war = {'China|Russia':{a:'China',b:'Russia',t:3,front:30,scoreA:0,scoreB:0,nodeCtrl:{},aDrain:0,bDrain:0}};
  let menu = WAR.conferenceDemands(G,'China','Russia');
  check('T3 0 分时只有白色和平可点', menu.filter(d=>d.on).map(d=>d.id).join(',')==='white', menu.filter(d=>d.on).map(d=>d.id).join(','));
  G.war['China|Russia'].scoreA = 100;
  menu = WAR.conferenceDemands(G,'China','Russia');
  check('T3 100 分时六条全亮', menu.every(d=>d.on), menu.map(d=>d.id+':'+d.on).join(','));
})();

/* --- T4 签署和约：赔款/解盟/附庸，超预算拒绝 --- */
console.log('\n--- T4 签署和约 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const R = G.countries.find(c=>c.id==='Russia');
  R.treasury = 50; R.ind = 50;
  G.alliance = {'China-Russia':true};
  G.war = {'China|Russia':{a:'China',b:'Russia',t:3,front:30,scoreA:60,scoreB:0,nodeCtrl:{depth:1,heart:0},aDrain:0,bDrain:0}};
  /* 超预算：60 分要点 industry(55)+vassal(100)=155，拒绝 */
  const bad = WAR.signPeace(G,'China','Russia',['industry','vassal']);
  check('T4 超预算被拒', !bad.ok && /战绩不够/.test(bad.msg), bad.msg);
  /* 合法：赔款30+解盟20=50 ≤60 */
  const ok = WAR.signPeace(G,'China','Russia',['repar','break']);
  check('T4 赔款+解盟签署成功', ok.ok, ok.msg);
  check('T4 敌方同盟被解除', !G.alliance['China-Russia']);
  check('T4 战争记录已清', !G.war['China|Russia']);
})();

/* --- T5 附庸条款 --- */
console.log('\n--- T5 附庸 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const R = G.countries.find(c=>c.id==='Russia');
  R.treasury = 50; R.ind = 50;
  G.war = {'China|Russia':{a:'China',b:'Russia',t:5,front:60,scoreA:100,scoreB:0,nodeCtrl:{depth:1,heart:1},aDrain:0,bDrain:0}};
  const ok = WAR.signPeace(G,'China','Russia',['vassal']);
  check('T5 满分附庸签署成功', ok.ok, ok.msg);
  check('T5 对方 vassalOf 指向本国', R.vassalOf==='China', 'vassalOf='+R.vassalOf);
})();

/* --- T6 地图模式静态 --- */
console.log('\n--- T6 地图模式 ---');
(function(){
  const map = fs.readFileSync(path.join(ROOT,'map.js'),'utf8');
  const ui = fs.readFileSync(path.join(ROOT,'ui.js'),'utf8');
  check('T6 政治/经济/战区三模式入 map.js', /political/.test(map)&&/economic/.test(map)&&/warzone/.test(map));
  check('T6 外交模式沿用关系配色', /diplo/.test(map));
  check('T6 UI 有和平会议与宣战理由入口', /openPeaceConf/.test(ui)&&/openCBPick/.test(ui));
  const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  check('T6 地图模式按钮与两个新弹窗挂载', html.includes('mapmode')&&html.includes('peaceModal')&&html.includes('cbModal'));
})();

console.log('\n==== M55/M57 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
