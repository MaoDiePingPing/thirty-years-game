/* m59-test.js — M59 复仇CB闭环 / 战争狂热 / 动态法案池+席位+互斥 / 悬停静态
   用法：node tools/m59-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','factions.js','cabinet.js','war.js','graph.js','map.js','ig.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.G=G; globalThis.WAR=WAR; globalThis.DIPLO=DIPLO; globalThis.IG=IG; globalThis.newGame=newGame;`, sandbox);
const WAR = sandbox.WAR, DIPLO = sandbox.DIPLO, IG = sandbox.IG;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 玩家复仇 CB --- */
console.log('\n--- T1 复仇 CB ---');
(function(){
  check('T1 REVENGE_CB 常量存在', WAR.REVENGE_CB && WAR.REVENGE_CB.id==='revenge', WAR.REVENGE_CB && WAR.REVENGE_CB.n);
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const R = G.countries.find(c=>c.id==='Russia');
  p.grudge = true; p.grudgeVs = R.id; p.grudgeStr = 80; p.unrest = 30;
  DIPLO.set(G, p.id, R.id, -70);
  check('T1 hasGrudge 识别旧怨', WAR.hasGrudge(G, p.id, R.id)===true);
  const r = WAR.declare(G, p.id, R.id, WAR.REVENGE_CB);
  check('T1 复仇宣战成功', r.ok, r.msg);
  const w = G.war[Object.keys(G.war)[0]];
  check('T1 开战进入战争狂热', w && w.frenzy===true, 'frenzy='+w && w.frenzy);
  check('T1 旧怨清除', !p.grudgeVs && !p.grudge, 'grudgeVs='+p.grudgeVs);
  check('T1 同仇敌忾动乱 −6', p.unrest===24, 'unrest='+p.unrest);
})();

/* --- T2 AI 复仇宣战 --- */
console.log('\n--- T2 AI 复仇 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const ai = G.countries.find(c=>c.ai && c.id!==p.id);
  ai.alive = true; ai.mil = 50; ai.stab = 60; ai.treasury = 20; ai.legit = 60;
  ai.grudge = true; ai.grudgeVs = p.id; ai.grudgeStr = 60;
  DIPLO.set(G, ai.id, p.id, -70);
  WAR.step(G);
  const key = [ai.id,p.id].sort().join('|');
  check('T2 AI 积怨满值向玩家复仇宣战', !!G.war[key], 'war='+!!G.war[key]);
  if(G.war[key]) check('T2 AI 复仇战带狂热', G.war[key].frenzy===true, 'frenzy='+G.war[key].frenzy);
})();

/* --- T3 战争狂热拒白色和平 --- */
console.log('\n--- T3 狂热议和 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const R = G.countries.find(c=>c.id==='Russia');
  R.treasury = 50; R.ind = 50;
  G.war = {'China|Russia':{a:'China',b:'Russia',t:3,front:30,scoreA:60,scoreB:0,nodeCtrl:{depth:1,heart:0},aDrain:0,bDrain:0,frenzy:true}};
  const bad = WAR.signPeace(G,'China','Russia',['white']);
  check('T3 狂热下白色和平被拒', !bad.ok && /狂热/.test(bad.msg), bad.msg);
  /* 非狂热白色和平放行 */
  G.war['China|Russia'].frenzy = false;
  const ok = WAR.signPeace(G,'China','Russia',['white']);
  check('T3 普通白色和平放行', ok.ok, ok.msg);
})();

/* --- T4 动态法案 / 席位 / 互斥 --- */
console.log('\n--- T4 法案深化 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  /* 动态解锁：国库空虚 → 战时特别税法 */
  p.treasury = 5; p.politicalCapital = 20;
  let avail = IG.availableBills(G, p).map(b=>b.id);
  check('T4 国库空虚解锁战时特别税法', avail.indexOf('wartax')>=0, avail.join(','));
  /* 高动乱 → 戒严法 */
  p.unrest = 60;
  avail = IG.availableBills(G, p).map(b=>b.id);
  check('T4 高动乱解锁戒严法', avail.indexOf('martial')>=0, avail.join(','));
  /* 席位门槛：把平民压到 1%，福利法无资格 */
  p.factions.labor.power = 1; p.factions.rural.power = 1; p.factions.army.power = 90;
  const seat = IG.passBill(G, p, 'welfare', false);
  check('T4 席位不足福利法被拒', !seat.ok && /席位/.test(seat.msg), seat.msg);
  /* 互斥：先强推扩军兵役法，再把平民席位抬够，福利法仍被互斥挡住 */
  p.politicalCapital = 20;
  const c1 = IG.passBill(G, p, 'conscript', true);
  check('T4 扩军兵役法通过并立法', c1.ok && p.laws && p.laws.conscript, c1.msg);
  p.factions.labor.power = 80; p.factions.rural.power = 40;
  ['army','biz','old','intel','tech'].forEach(k=>{ if(p.factions[k]) p.factions[k].power = 1; });
  const mutex = IG.passBill(G, p, 'welfare', false);
  check('T4 与扩军法互斥福利法被挡', !mutex.ok && /互斥/.test(mutex.msg), mutex.msg);
  /* 重复立法被拒 */
  const again = IG.passBill(G, p, 'conscript', true);
  check('T4 重复立法被拒', !again.ok, again.msg);
})();

/* --- T5 静态挂载 --- */
console.log('\n--- T5 静态挂载 ---');
(function(){
  const war = fs.readFileSync(path.join(ROOT,'war.js'),'utf8');
  check('T5 复仇CB/狂热/积怨记账入 war.js', /REVENGE_CB/.test(war)&&/frenzy/.test(war)&&/grudgeVs/.test(war)&&/revengeStrikes/.test(war));
  const ig = fs.readFileSync(path.join(ROOT,'ig.js'),'utf8');
  check('T5 动态池/席位/互斥入 ig.js', /availableBills/.test(ig)&&/seat/.test(ig)&&/mutex/.test(ig)&&/wartax/.test(ig)&&/martial/.test(ig));
  const ui = fs.readFileSync(path.join(ROOT,'ui.js'),'utf8');
  check('T5 UI 复仇入口与狂热提示', /REVENGE_CB/.test(ui)&&/战争狂热/.test(ui)&&/availableBills/.test(ui));
  const map = fs.readFileSync(path.join(ROOT,'map.js'),'utf8');
  check('T5 悬停 Tooltip 含主导/立法/积怨/倾向', /hoverText/.test(map)&&/主导/.test(map)&&/积怨/.test(map)&&/独立倾向/.test(map));
})();

console.log('\n==== M59 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
