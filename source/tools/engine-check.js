/* engine-check.js — 主引擎内 M20/M21/M22/M24/armyLoyal 定点验收
   用法：node tools/engine-check.js
   直接在 vm 里加载 engine.js，构造国家喂给 settle()，验证机制真的点火。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process, localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
const src = fs.readFileSync(path.join(ROOT,'engine.js'),'utf8');
vm.runInContext(src + `
;globalThis.__settle = settle; globalThis.__EVENTS = EVENTS; globalThis.__clamp = clamp;`, sandbox);

const settle = sandbox.__settle;
const EVENTS = sandbox.__EVENTS;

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
    gdpShock:0, alive:true, ai:false, pending:[], cause:null, hist:[]
  }, over||{});
}
// settle 内部读 G.turn / G.year，给个桩
global.G = { turn:0, year:1996, log:[], _seq:0 };

/* --- E1：M20 高压+没钱 → apathy 破60，compliance 腰斩 --- */
console.log('\n--- E1 M20 防御性官僚 ---');
(function(){
  var c = base({treasury:10, rigid:30, corr:70, purgeYears:1, bureaucraticApathy:0, compliance:100, gridlock:0});
  for(var y=1;y<=10;y++){
    c.treasury = 10;                 // 常年国库空虚
    c.purgeYears = 1;               // 年年整肃（settle 会做两年记忆衰减）
    settle(c);
    if(y===1||y===5||y===10) console.log('第'+y+'年：apathy='+c.bureaucraticApathy.toFixed(0)
      +'，compliance='+c.compliance.toFixed(1)+'，gridlock='+c.gridlock.toFixed(1));
  }
  check('E1 持续高压+没钱，apathy 破60', c.bureaucraticApathy>60, 'apathy='+c.bureaucraticApathy.toFixed(0));
  check('E1 破线后 compliance 下滑、gridlock 开始累积', c.compliance<100 && c.gridlock>=1,
    'compliance='+c.compliance.toFixed(1)+'，gridlock='+c.gridlock.toFixed(1));
})();

/* --- E2：M24 maskRate 只污染渲染层，结算读真值，不挡 M20 --- */
console.log('\n--- E2 M24 表里不一 ---');
(function(){
  var c = base({treasury:30, rigid:30, corr:70, purgeYears:1, infoAsym:80, gridlock:40});
  c.purgeYears = 1;
  settle(c);
  var view = c.treasury/(1-c.maskRate);
  console.log('底层 treasury='+c.treasury.toFixed(1)+'，maskRate='+c.maskRate.toFixed(3)
    +'，面板显示='+view.toFixed(1)+'，apathy='+c.bureaucraticApathy.toFixed(0));
  check('E2 maskRate>0 且面板虚胖', c.maskRate>0 && view > c.treasury);
  check('E2 结算读真值，apathy 照常触发（不被假面板挡住）', c.bureaucraticApathy>0);
})();

/* --- E3：armyLoyal 支付函数：连续两年欠饷>0.2 → privatized，国库空 → 哗变 --- */
console.log('\n--- E3 armyLoyal 支付能力链 ---');
(function(){
  var c = base({mil:60, legit:40, treasury:0, rigid:40, generalAsset:0});
  // 第1年欠饷（刚性支出压过收入，硬性赤字）
  settle(c);
  console.log('第1年：arrearsYears='+c.arrearsYears+'，privatized='+c.privatized
    +'，armyLoyal='+c.armyLoyal.toFixed(1));
  check('E3 第1年欠饷记录，未私有化', c.arrearsYears===1 && c.privatized===false);
  // 第2年继续欠饷
  c.treasury = 0; settle(c);
  console.log('第2年：arrearsYears='+c.arrearsYears+'，privatized='+c.privatized
    +'，armyLoyal='+c.armyLoyal.toFixed(1)+'，mil='+c.mil.toFixed(1)+'，unrest='+c.unrest.toFixed(1));
  check('E3 连续两年欠饷>0.2 → privatized=true', c.privatized===true);
  check('E3 私有化后 armyLoyal 挂将领资产、与 legit 脱钩',
    Math.abs(c.armyLoyal - c.generalAsset*0.6) < 0.01);
  check('E3 国库见底：armyLoyal=0、mil 掉约20、unrest 大涨（哗变投敌）',
    c.armyLoyal===0 && c.mil<45 && c.unrest>=20,
    'mil='+c.mil.toFixed(1)+'，unrest='+c.unrest.toFixed(1));
})();

/* --- E4：M22 监督套娃幂次（直接跑事件函数） --- */
console.log('\n--- E4 M22 监督套娃 ---');
(function(){
  var ev = EVENTS.find(e => (e.c||function(){return false;})({gridlock:40}));
  var c = base({treasury:100, oversightCost:0});
  var seq = [];
  for(var i=1;i<=6;i++){ ev.f(c); seq.push(c.oversightCost); }
  var linear = 10 + 5*10;
  console.log('序列：'+seq.map(v=>v.toFixed(2)).join(' → ')
    +'，国库='+c.treasury.toFixed(1));
  check('E4 幂次 > 线性反事实', c.oversightCost > linear,
    '幂次='+c.oversightCost.toFixed(2)+' > 线性='+linear);
  check('E4 国库被抽干', c.treasury===0);
  for(var j=0;j<8;j++) ev.f(c);
  check('E4 CL=100 上限夹住不溢出', c.oversightCost<=100, '='+c.oversightCost.toFixed(2));
})();

/* --- E5：M21 连续三次短任期 → 预期冰封，gdp 受拖 --- */
console.log('\n--- E5 M21 预期冰封 ---');
(function(){
  var c = base({expectationIce:true, gdp:100});
  var before = c.gdp;
  settle(c);
  console.log('ice=true，gdp '+before.toFixed(1)+' → '+c.gdp.toFixed(1));
  check('E5 冰封年 gdp 被拖低', c.gdp < before);
})();

/* --- E6：对照组 有钱发薪 → apathy 不触发，armyLoyal 挂 legit --- */
console.log('\n--- E6 健康对照组 ---');
(function(){
  var c = base({treasury:120, rigid:30, corr:70, purgeYears:1, bureaucraticApathy:0, compliance:100, legit:60, mil:20});
  settle(c);
  console.log('apathy='+c.bureaucraticApathy.toFixed(0)+'，compliance='+c.compliance.toFixed(1)
    +'，armyLoyal='+c.armyLoyal.toFixed(1)+'（应=40+60×0.5=70）');
  check('E6 有钱发薪 apathy 不触发', c.bureaucraticApathy===0 && c.compliance===100);
  check('E6 未私有化 armyLoyal 挂 legit', Math.abs(c.armyLoyal-70)<0.01);
})();

/* --- E7：M13 强征募捐实收递减；M15 破产→白骑士易主，不 Game Over --- */
console.log('\n--- E7 M13募捐 / M15白骑士 ---');
(function(){
  var c = base({treasury:2, eliteWealth:800, gdp:100, levyDone:false});
  settle(c);
  console.log('M13：treasury='+c.treasury.toFixed(1)+'，eliteDistrust='+(c.eliteDistrust||0).toFixed(1)
    +'，secedeRisk='+(c.secedeRisk||0).toFixed(3)+'，levyDone='+c.levyDone);
  check('E7 M13 强征实收低于目标(15%gdp=15)，离心上升', c.treasury < 15 && c.eliteDistrust > 0);

  var b = base({treasury:2, gdp:100, gridlock:92, unrest:85, legit:8, alive:true, takeoverDone:false});
  settle(b);
  console.log('M15：alive='+b.alive+'，regime='+b.regime+'，gridlock='+b.gridlock
    +'，unrest='+b.unrest+'，integrationYears='+b.integrationYears);
  check('E7 M15 破产触发白骑士，alive=true 而非 kill', b.alive === true && b.takeoverDone === true);
  check('E7 崩溃进度重置：gridlock=20、unrest≈30、integrationYears 进入40年交割（当年先扣1）',
    b.gridlock === 20 && Math.abs(b.unrest - 30) < 5 && b.integrationYears === 39);
})();

/* --- E8：换壳=输，三层结局永久挂标 + 年度放血 --- */
console.log('\n--- E8 换壳三层结局 ---');
(function(){
  // E8a 外部接管（M15 白骑士）→ 附庸：挂 suzerain 标，次年缴岁币、合法性封顶、行动锁
  var s = base({treasury:2, gdp:100, gridlock:92, unrest:85, legit:8, alive:true, takeoverDone:false});
  settle(s);
  console.log('附庸：takeover='+s.takeover+'，defeated='+s.defeated+'，regime='+s.regime
    +'，integrationYears='+s.integrationYears);
  check('E8a M15 破产挂 suzerain 永久标，defeated=true', s.takeover==='suzerain' && s.defeated===true);
  G.year = 1997;
  settle(s);
  console.log('次年：treasury='+s.treasury.toFixed(1)+'，legit='+s.legit.toFixed(1)
    +'，lockedActions='+JSON.stringify(s.lockedActions));
  check('E8a 附庸次年缴岁币（treasury 下降）', s.treasury < 30);
  check('E8a 附庸合法性封顶45、行动被锁', s.legit<=45 && Array.isArray(s.lockedActions) && s.lockedActions.indexOf('open')>=0);

  // E8b 军头割据：将领资产掏空、私兵无利可图，连续两年拒调 → 联合政府，岁入被截留
  var w = base({privatized:true, generalAsset:0, mil:45, armyLoyal:0, takeoverDone:false});
  settle(w);
  check('E8b 第一年只记哗变，不立即割据', w.takeover===undefined && w.warlordYears===1);
  G.year = 1997;
  settle(w);
  console.log('割据：takeover='+w.takeover+'，regime='+w.regime+'，secedeRisk='+w.secedeRisk.toFixed(2));
  check('E8b 第二年触发 warlord 割据，regime=联合政府', w.takeover==='warlord' && w.regime==='联合政府' && w.defeated===true);
  var wTreas = w.treasury;
  G.year = 1998;
  settle(w);
  console.log('次年：treasury='+w.treasury.toFixed(2)+'，compliance='+w.compliance.toFixed(1)
    +'，ind='+w.ind.toFixed(1));
  check('E8b 割据次年岁入被截留（treasury×0.62）、工业锈蚀', w.treasury < wTreas && w.ind < 45);

  // E8c 嘴炮上台：合法性个位数+腐败+有钱 → 傀儡，发钱维持，发不出二次崩盘
  var f = base({legit:10, corr:70, treasury:20, gdp:100, stab:60, takeoverDone:false});
  settle(f);
  console.log('傀儡：takeover='+f.takeover+'，regime='+f.regime+'，legit='+f.legit.toFixed(1)
    +'，treasury='+f.treasury.toFixed(1));
  check('E8c 触发 figurehead 傀儡政府，defeated=true', f.takeover==='figurehead' && f.regime==='傀儡政府' && f.defeated===true);
  G.year = 1997;
  settle(f);
  check('E8c 傀儡次年发钱买忠、legit 封顶25、挂标不褪', f.takeover==='figurehead' && f.legit<=25 && f.defeated===true);

  // 二次崩盘分支：挂标后国库掏空，发不出买路钱 → alive=false
  var f2 = base({legit:10, corr:70, treasury:20, gdp:100, stab:60, takeoverDone:false});
  settle(f2);
  G.year = 1997;
  f2.treasury = 0;
  settle(f2);
  console.log('破产傀儡：alive='+f2.alive+'，cause='+f2.cause);
  check('E8c 发不出钱 → 二次崩盘 alive=false', f2.alive===false);
})();

console.log('\n==== 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail>0?1:0);
