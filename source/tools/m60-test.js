/* m60-test.js — M58 科技树/代差 / 人口战损与厌战 / 四新法案 / UI 静态
   用法：node tools/m60-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','journal.js','factions.js','cabinet.js','war.js','graph.js','map.js','ig.js','tech.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`globalThis.G=G; globalThis.WAR=WAR; globalThis.DIPLO=DIPLO; globalThis.IG=IG; globalThis.TECH=TECH; globalThis.newGame=newGame;`, sandbox);
const WAR = sandbox.WAR, DIPLO = sandbox.DIPLO, IG = sandbox.IG, TECH = sandbox.TECH;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 科技树研发/前置/偷师/购买 --- */
console.log('\n--- T1 科技树 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.treasury = 100; p.politicalCapital = 20;
  check('T1 七节点三时代', TECH.NODES.length===7, TECH.NODES.map(n=>n.era).join(','));
  /* 前置未点拒研 */
  const noPre = TECH.research(G, p, 't_egov');
  check('T1 前置未点被拒', !noPre.ok && /前置/.test(noPre.msg), noPre.msg);
  const ok = TECH.research(G, p, 't_internet');
  check('T1 信息高速研成', ok.ok && TECH.unlocked(p,'t_internet'), ok.msg);
  check('T1 研发扣国库20/PC3', p.treasury===80 && p.politicalCapital===17, 'trea='+p.treasury+' pc='+p.politicalCapital);
  check('T1 研发加科技', p.tech>=10, 'tech='+p.tech);
  /* 偷师：PC6 半价逆 cheapest 可研发 */
  p.politicalCapital = 10;
  const st = TECH.steal(G, p);
  check('T1 偷师逆成节点', st.ok, st.msg);
  check('T1 偷师扣 6 PC', p.politicalCapital===4, 'pc='+p.politicalCapital);
  /* 购买：国库40+PC2 买量子（前置未点也行） */
  p.treasury = 100; p.politicalCapital = 10;
  const buy = TECH.buy(G, p, 't_quantum');
  check('T1 外购量子落户', buy.ok && TECH.unlocked(p,'t_quantum'), buy.msg);
  check('T1 外购扣40库/2PC', p.treasury===60 && p.politicalCapital===8, 'trea='+p.treasury+' pc='+p.politicalCapital);
})();

/* --- T2 时代层级与代差 --- */
console.log('\n--- T2 代差 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const a = G.countries[0], b = G.countries.find(c=>c.id==='Russia');
  check('T2 未入门 tier=-1', TECH.eraTier(a)===-1, 'tier='+TECH.eraTier(a));
  a.techTree = {t_internet:true, t_egov:true, t_ai:true};
  check('T2 点亮AI入2010s tier=1', TECH.eraTier(a)===1, 'tier='+TECH.eraTier(a));
  check('T2 领先一代 gap≥1', TECH.gap(a,b)>=1, 'gap='+TECH.gap(a,b));
  check('T2 currentEra 按年推进', TECH.currentEra({year:2025})===2 && TECH.currentEra({year:2005})===0, '');
  /* 落后倒逼 */
  G.year = 2025;
  const stab0 = b.stab, gdp0 = b.gdp;
  TECH.annualBackward(G, b);
  check('T2 落后扣稳定与增速', b.stab < stab0 && b.gdp < gdp0, 'stab '+stab0+'→'+b.stab+' gdp '+gdp0.toFixed(1)+'→'+b.gdp.toFixed(1));
})();

/* --- T3 人口战损与厌战 --- */
console.log('\n--- T3 战损厌战 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const R = G.countries.find(c=>c.id==='Russia');
  R.alive = true; R.mil = 40; R.stab = 50; R.treasury = 20; R.ind = 40; R.gdp = 60;
  p.mil = 40; p.stab = 50; p.treasury = 20; p.gdp = 100;
  const pop0 = p.pop;
  G.war = {'China|Russia':{a:'China',b:'Russia',t:1,front:0,scoreA:0,scoreB:0,nodeCtrl:{},aDrain:0,bDrain:0}};
  G.warExhaustion = 0;
  WAR.step(G);
  const w = G.war['China|Russia'];
  check('T3 每年记战损万人', w && (w.casA>0 && w.casB>0), 'casA='+w.casA+' casB='+w.casB);
  check('T3 人口被战损削减', p.pop < pop0, 'pop '+pop0+'→'+p.pop);
  check('T3 厌战度年增', G.warExhaustion>=4, 'exh='+G.warExhaustion);
})();

/* --- T4 四条新法案 --- */
console.log('\n--- T4 新法案 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.politicalCapital = 30;
  const ids = IG.availableBills(G,p).map(b=>b.id);
  check('T4 四新法案入池', ['education','antitrust','privatize','environment'].every(id=>ids.indexOf(id)>=0), ids.join(','));
  /* 反垄断：工业−4、资本暴降 */
  const anti = IG.passBill(G, p, 'antitrust', true);
  check('T4 反垄断通过', anti.ok, anti.msg);
  /* 私有化：国库+35、工业−6、动乱+8 */
  p.politicalCapital = 30;
  const pri = IG.passBill(G, p, 'privatize', true);
  check('T4 私有化通过', pri.ok, pri.msg);
  check('T4 私有化国库+35', p.treasury>=35, 'trea='+p.treasury);
  /* 环保：工业−8、官僚支持 */
  p.politicalCapital = 30;
  const env = IG.passBill(G, p, 'environment', true);
  check('T4 环保法通过', env.ok, env.msg);
  /* 义务教育：席位平民≥30，压平民政权后应被席挡住 */
  p.factions.labor.power = 1; p.factions.rural.power = 1; p.factions.army.power = 90;
  const edu = IG.passBill(G, p, 'education', false);
  check('T4 教育法席位不足被拒', !edu.ok && /席位/.test(edu.msg), edu.msg);
})();

/* --- T5 静态挂载 --- */
console.log('\n--- T5 静态 ---');
(function(){
  const tech = fs.readFileSync(path.join(ROOT,'tech.js'),'utf8');
  check('T5 科技树模块齐全', /t_quantum/.test(tech)&&/steal/.test(tech)&&/annualBackward/.test(tech)&&/gap/.test(tech));
  const war = fs.readFileSync(path.join(ROOT,'war.js'),'utf8');
  check('T5 战损/厌战/代差入 war.js', /casA/.test(war)&&/warExhaustion/.test(war)&&/TECH\.gap/.test(war));
  const ui = fs.readFileSync(path.join(ROOT,'ui.js'),'utf8');
  check('T5 科技树面板与代差伤亡行', /renderTech/.test(ui)&&/warGapLine/.test(ui));
  const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  check('T5 科技树面板与脚本挂载', html.includes('techBody')&&html.includes('tech.js'));
})();

console.log('\n==== M60 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
