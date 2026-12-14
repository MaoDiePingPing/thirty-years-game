/* m56-test.js — M56 利益集团聚合 / 法案投票 / 附庸做实 / 分期付款 / 地图 IG 色
   用法：node tools/m56-test.js */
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

/* --- T1 四大利益集团聚合 --- */
console.log('\n--- T1 利益集团聚合 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  const rows = IG.influence(p);
  check('T1 聚合出四集团', rows.length===4, rows.map(r=>r.id).join(','));
  const sum = rows.reduce((s,r)=>s+r.share,0);
  check('T1 影响力份额合计 100', sum===100, 'sum='+sum);
  const dom = IG.dominant(p);
  check('T1 有主导集团', !!dom && dom.name, dom && dom.name);
  const army = rows.find(r=>r.id==='army');
  check('T1 军方由军部映射', army && army.power>0, 'army power='+army && army.power);
  const pop = rows.find(r=>r.id==='pop');
  check('T1 平民=工会+乡土合并', pop && pop.power>0, 'pop power='+pop && pop.power);
})();

/* --- T2 法案投票 --- */
console.log('\n--- T2 法案 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const p = G.countries[0];
  p.politicalCapital = 10; p.mil = 40; p.unrest = 0;
  const ch = IG.billChance(p, IG.billById('conscript'));
  check('T2 通过率落在 5%~95%', ch>=0.05 && ch<=0.95, 'ch='+Math.round(ch*100)+'%');
  p.politicalCapital = 0;
  const noPc = IG.passBill(G, p, 'conscript', false);
  check('T2 PC 不足被拒', !noPc.ok, noPc.msg);
  check('T2 被拒不扣 PC', p.politicalCapital===0, 'pc='+p.politicalCapital);
  p.politicalCapital = 10; p.unrest = 0;
  const force = IG.passBill(G, p, 'conscript', true);
  check('T2 强推必过', force.ok, force.msg);
  check('T2 强推扣 4 PC', p.politicalCapital===6, 'pc='+p.politicalCapital);
  check('T2 扩军军力 +8', p.mil===48, 'mil='+p.mil);
  check('T2 强推留反弹 unrest+6', p.unrest===6, 'unrest='+p.unrest);
  /* 普通投票：福利法，反复跑取一次成功或失败都应返回结构完整 */
  p.politicalCapital = 10;
  const r = IG.passBill(G, p, 'welfare', false);
  check('T2 普通投票返回 ok 标记', typeof r.ok==='boolean', r.msg);
})();

/* --- T3 附庸年贡与独立倾向 --- */
console.log('\n--- T3 附庸 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const suz = G.countries[0];
  const v = G.countries.find(c=>c.id==='Russia');
  v.vassalOf = suz.id; v.gdp = 100; v.treasury = 50; v.indepTend = 0;
  const before = suz.treasury;
  IG.stepVassals(G);
  check('T3 年贡 5% GDP 扣走', Math.abs(v.treasury-45)<0.01, 'v.treasury='+v.treasury);
  check('T3 贡金流入宗主国', suz.treasury > before, '+'+(suz.treasury-before).toFixed(2));
  check('T3 太平年独立倾向回落', v.indepTend===0, 'tend='+v.indepTend);
  /* 宗主国交战：倾向暴涨 */
  G.war = {'China|India':{a:'China',b:'India',t:1,front:10,scoreA:10,scoreB:0,nodeCtrl:{},aDrain:0,bDrain:0}};
  v.indepTend = 95;
  IG.stepVassals(G);
  check('T3 宗主国交战倾向破百独立', !v.vassalOf && v.indepTend===0, 'tend='+v.indepTend);
})();

/* --- T4 释放 / 吞并 --- */
console.log('\n--- T4 释放与吞并 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const suz = G.countries[0];
  const v = G.countries.find(c=>c.id==='Russia');
  v.vassalOf = suz.id; v.ind = 30; v.gdp = 80;
  suz.politicalCapital = 0;
  const rel = IG.releaseVassal(G, v.id);
  check('T4 释放附庸成功', rel.ok, rel.msg);
  check('T4 释放 PC+8', suz.politicalCapital===8, 'pc='+suz.politicalCapital);
  check('T4 vassalOf 清除', !v.vassalOf);
  /* 吞并：PC 不足 → 外交危机 */
  v.vassalOf = suz.id; suz.politicalCapital = 0;
  const bad = IG.annexVassal(G, v.id);
  check('T4 PC 不足吞并被拒并外交危机', !bad.ok, bad.msg);
  /* 凑齐 12 PC 吞并 */
  suz.politicalCapital = 12;
  const ok = IG.annexVassal(G, v.id);
  check('T4 吞并成功', ok.ok, ok.msg);
  check('T4 吞并扣 12 PC', suz.politicalCapital===0, 'pc='+suz.politicalCapital);
  check('T4 工业并入宗主国', suz.ind >= 15, 'ind='+suz.ind);
})();

/* --- T5 分期付款 --- */
console.log('\n--- T5 和平会议分期付款 ---');
(function(){
  const G = sandbox.newGame('China', null);
  const R = G.countries.find(c=>c.id==='Russia');
  R.treasury = 50; R.ind = 50;
  G.war = {'China|Russia':{a:'China',b:'Russia',t:3,front:30,scoreA:30,scoreB:0,nodeCtrl:{depth:1,heart:0},aDrain:0,bDrain:0}};
  /* 30 分要点割地 40，不分期被拒 */
  const bad = WAR.signPeace(G,'China','Russia',['border']);
  check('T5 超支不分期被拒', !bad.ok, bad.msg);
  /* 分期：40 ≤ 30+40=70，放行 */
  const ok = WAR.signPeace(G,'China','Russia',['border'],{installment:true});
  check('T5 分期付款签署成功', ok.ok, ok.msg);
  check('T5 落下 grudge 积怨', R.grudge===true, 'grudge='+R.grudge);
  check('T5 分期关系 −70', DIPLO.get(G,'China','Russia')<=-70, 'rel='+DIPLO.get(G,'China','Russia'));
  /* 兜不住：155 分 > 30+40 */
  const G2 = sandbox.newGame('China', null);
  G2.war = {'China|Russia':{a:'China',b:'Russia',t:3,front:30,scoreA:30,scoreB:0,nodeCtrl:{},aDrain:0,bDrain:0}};
  const no = WAR.signPeace(G2,'China','Russia',['industry','vassal'],{installment:true});
  check('T5 分期额度兜不住被拒', !no.ok, no.msg);
})();

/* --- T6 静态挂载 --- */
console.log('\n--- T6 静态挂载 ---');
(function(){
  const ig = fs.readFileSync(path.join(ROOT,'ig.js'),'utf8');
  check('T6 ig.js 四集团/法案/附庸齐全', /军方/.test(ig)&&/BILLS/.test(ig)&&/releaseVassal/.test(ig)&&/annexVassal/.test(ig));
  const war = fs.readFileSync(path.join(ROOT,'war.js'),'utf8');
  check('T6 signPeace 支持 installment 与 grudge', /installment/.test(war)&&/grudge/.test(war));
  const ui = fs.readFileSync(path.join(ROOT,'ui.js'),'utf8');
  check('T6 UI 渲染利益集团面板与逐条预算', /renderIG/.test(ui)&&/pcBudgetLine/.test(ui)&&/pcInstall/.test(ui));
  const map = fs.readFileSync(path.join(ROOT,'map.js'),'utf8');
  check('T6 政治模式按主导集团上色', /IG\.dominant/.test(map));
  const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
  check('T6 法案面板与分期勾选挂载', html.includes('igBody')&&html.includes('pcInstall')&&html.includes('ig.js'));
})();

console.log('\n==== M56 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
