/* governance-test.js — M20/M21/M22/M23/M24 四条验收测试
   用法：node tools/governance-test.js
   确定性：无随机数，全部公式直算。[PASS]/[FAIL] 风格对齐 hostile-test.js。 */

var G = require('./governance-ref.js');
var pass = 0, fail = 0;

function check(name, cond, detail){
  if(cond){ pass++; console.log('[PASS] ' + name + (detail ? '  ' + detail : '')); }
  else { fail++; console.log('[FAIL] ' + name + (detail ? '  ' + detail : '')); }
}

/* ---------- T1：高压反腐 → 短期贪腐降，3年内 apathy 破60 → 投资停滞 ---------- */
(function(){
  console.log('\n--- T1 防御性官僚：高压追责+财政空虚 → 不作为飙升 ---');
  var trapped = { treasury: 10, rigid: 30, corr: 70, purgeYears: 0,
    bureaucraticApathy: 0, compliance: 100, gridlock: 0 };
  for(var y = 1; y <= 4; y++){
    G.doPurge(trapped);
    G.tickM20(trapped);
    console.log('第' + y + '年：purgeYears=' + trapped.purgeYears
      + '，corr=' + trapped.corr.toFixed(0) + '（短期贪腐降）'
      + '，apathy=' + trapped.bureaucraticApathy.toFixed(0)
      + '，compliance=' + trapped.compliance.toFixed(1)
      + '，gridlock=' + trapped.gridlock.toFixed(0));
  }
  check('T1 三年内 bureaucraticApathy 破60', trapped.bureaucraticApathy > 60,
    'apathy=' + trapped.bureaucraticApathy.toFixed(0));
  check('T1 破线后 compliance 腰斩、gridlock 逐年累积（投资停滞）',
    trapped.compliance <= 50 && trapped.gridlock >= 10,
    'compliance=' + trapped.compliance.toFixed(1) + '，gridlock=' + trapped.gridlock.toFixed(0));

  // 对照组：同样 purge，但国库有钱发薪，双条件不成立，不被误伤
  var healthy = { treasury: 120, rigid: 30, corr: 70, purgeYears: 0,
    bureaucraticApathy: 0, compliance: 100, gridlock: 0 };
  for(var k = 1; k <= 3; k++){ G.doPurge(healthy); G.tickM20(healthy); }
  console.log('对照组（有钱发薪）：corr=' + healthy.corr.toFixed(0)
    + '，apathy=' + healthy.bureaucraticApathy.toFixed(0)
    + '，compliance=' + healthy.compliance.toFixed(1));
  check('T1 对照组：反腐但有物质激励，apathy 不触发',
    healthy.bureaucraticApathy < 30 && healthy.compliance === 100,
    'apathy=' + healthy.bureaucraticApathy.toFixed(0));
})();

/* ---------- T2：连续三次短任期(<3年) → expectationIce，民间投资转负 ---------- */
(function(){
  console.log('\n--- T2 重复博弈破裂：高频换人 → 预期冰封 ---');
  var s = { tenureHistory: [], privateInvest: 0, capitalFlight: 0 };
  [2, 2, 2].forEach(function(t, i){
    G.recordTenure(s, t);
    console.log('第' + (i+1) + '次主官任期=' + t + '年，expectationIce=' + s.expectationIce
      + '，privateInvest=' + s.privateInvest + '，capitalFlight=' + s.capitalFlight);
  });
  check('T2 连续三次短任期触发 expectationIce', s.expectationIce === true);
  check('T2 民间投资转负、资金外逃', s.privateInvest < 0 && s.capitalFlight > 0,
    'privateInvest=' + s.privateInvest + '，capitalFlight=' + s.capitalFlight);

  // 反例：一长两短不触发
  var s2 = { tenureHistory: [] };
  G.recordTenure(s2, 5); G.recordTenure(s2, 2); G.recordTenure(s2, 2);
  check('T2 反例：长短混合不触发冰封', s2.expectationIce === false);
})();

/* ---------- T3：监督套娃 ×1.5 幂次增长（非线线），拖垮国库，上限夹住 ---------- */
(function(){
  console.log('\n--- T3 监督套娃：oversightCost 幂次上升、抽干国库 ---');
  var s = { treasury: 100, prodInvest: 100, oversightCost: 0 };
  var seq = [];
  for(var i = 1; i <= 6; i++){
    G.triggerSupervision(s);
    seq.push(s.oversightCost);
    console.log('第' + i + '次监督：oversightCost=' + s.oversightCost.toFixed(2)
      + '，treasury=' + s.treasury.toFixed(1) + '，prodInvest=' + s.prodInvest.toFixed(1));
  }
  var linear = 10 + 5 * 10;   // 线性反事实：每次加固定10
  check('T3 幂次增长而非线性（末值 > 线性反事实）',
    s.oversightCost > linear,
    '幂次末值=' + s.oversightCost.toFixed(2) + ' > 线性=' + linear);
  check('T3 内耗硬生生拖垮国库（treasury 归零）', s.treasury === 0,
    'treasury=' + s.treasury.toFixed(1));
  // 继续加派，验证 CL 上限夹住，不撑爆
  for(var j = 0; j < 6; j++) G.triggerSupervision(s);
  check('T3 数值上限 CL 夹住（不溢出）',
    s.oversightCost <= G.OVERSIGHT_CAP,
    'oversightCost=' + s.oversightCost.toFixed(2) + ' ≤ CL=' + G.OVERSIGHT_CAP);
})();

/* ---------- T4：30年全量模拟：健康国家增长，锁死组合停滞 ---------- */
(function(){
  console.log('\n--- T4 30年模拟：健康增长 vs 越管越死锁死 ---');
  // 健康国：不 purge、国库发薪、主官长任、无运动政策
  var A = { gdp: 100, treasury: 80, rigid: 20, corr: 50, purgeYears: 0,
    bureaucraticApathy: 0, compliance: 100, gridlock: 0,
    tenureHistory: [], expectationIce: false, privateInvest: 0, capitalFlight: 0,
    oversightCost: 0, prodInvest: 100, overcapacity: false, overcapacityYears: 0,
    gdpEff: 1, invalidDebt: 0, gdpBook: 100, infoAsym: 0, maskRate: 0,
    unrest: 20, legit: 50, rigidShort: false };
  [5, 5, 5].forEach(function(t){ G.recordTenure(A, t); });
  for(var y = 1; y <= 30; y++){ G.tick(A); }

  // 锁死国：年年 purge、国库空虚、两年一换、每3年加派监督、第5年运动政策
  var B = { gdp: 100, treasury: 10, rigid: 30, corr: 70, purgeYears: 0,
    bureaucraticApathy: 0, compliance: 100, gridlock: 0,
    tenureHistory: [], expectationIce: false, privateInvest: 0, capitalFlight: 0,
    oversightCost: 0, prodInvest: 100, overcapacity: false, overcapacityYears: 0,
    gdpEff: 1, invalidDebt: 0, gdpBook: 100, infoAsym: 80, maskRate: 0,
    unrest: 20, legit: 50, rigidShort: false };
  G.setMask(B);
  var tenureSeq = [2, 2, 2];
  for(var n = 1; n <= 30; n++){
    G.doPurge(B);
    B.treasury = 10;                 // 常年国库空虚，发不出刚性支出
    if(n === 1 || n === 3 || n === 6) G.recordTenure(B, 2);
    if(n % 3 === 0) G.triggerSupervision(B);
    if(n === 5) G.campaignPolicy(B);
    G.tick(B);
  }
  console.log('健康国：gdp ' + 100 + ' → ' + A.gdp.toFixed(1)
    + '，apathy=' + A.bureaucraticApathy.toFixed(0) + '，ice=' + A.expectationIce);
  console.log('锁死国：gdp ' + 100 + ' → ' + B.gdp.toFixed(1)
    + '，apathy=' + B.bureaucraticApathy.toFixed(0)
    + '，ice=' + B.expectationIce
    + '，oversightCost=' + B.oversightCost.toFixed(1)
    + '，invalidDebt=' + B.invalidDebt.toFixed(1));
  check('T4 健康国30年正常增长（gdp 显著高于起点）', A.gdp > 100 * 1.5,
    'gdp=' + A.gdp.toFixed(1));
  check('T4 锁死组合：apathy 破线 + 预期冰封，gdp 停滞不增',
    B.bureaucraticApathy > 60 && B.expectationIce === true && B.gdp <= 105,
    'gdp=' + B.gdp.toFixed(1) + '，apathy=' + B.bureaucraticApathy.toFixed(0));
})();

/* ---------- 附：M24 报表失真演示（底层保真，只改渲染层，不单独计 PASS） ---------- */
console.log('\n--- 附：M24 信息黑箱：面板虚胖，底层真钱，发薪爆雷 ---');
(function(){
  var s = { treasury: 12, rigid: 40, infoAsym: 80, unrest: 20, legit: 50 };
  G.setMask(s);
  console.log('底层 treasury=' + s.treasury + '，maskRate=' + s.maskRate.toFixed(3)
    + '，面板显示=' + G.viewTreasury(s).toFixed(1) + '（虚胖）');
  var ok = G.payRigid(s);
  console.log('刚性工资发放：ok=' + ok + '，rigidShort=' + s.rigidShort
    + '，unrest=' + s.unrest.toFixed(0) + '，legit=' + s.legit.toFixed(0) + '（突然爆雷）');
})();

console.log('\n==== 结果：' + pass + ' PASS / ' + fail + ' FAIL ====');
process.exit(fail > 0 ? 1 : 0);
