/* hostile-test.js — M13/M14/M15 + collectionCost 四条测试
   用法：node tools/hostile-test.js
   确定性：无随机数，全部公式直算。[PASS]/[FAIL] 风格对齐 fiscal-test.js。 */

var H = require('./hostile-ref.js');
var pass = 0, fail = 0;

function check(name, cond, detail){
  if(cond){ pass++; console.log('[PASS] ' + name + (detail ? '  ' + detail : '')); }
  else { fail++; console.log('[FAIL] ' + name + (detail ? '  ' + detail : '')); }
}

/* ---------- 测试 1：强制募捐，目标资产越高，实收成功率越低 ---------- */
(function(){
  console.log('\n--- T1 逆向选择募捐：资产越高，实收越低 ---');
  var ask = 100;
  var targets = [
    { name: '小户', wealth: 100 },
    { name: '中产', wealth: 300 },
    { name: '权贵', wealth: 800 }
  ];
  var receipts = targets.map(function(t){
    var r = H.askDonation(t, ask);
    console.log(t.name + '（财富' + t.wealth + '）：意愿 ' + r.willingness.toFixed(3)
      + '，实收 ' + r.receipt.toFixed(1) + '，离心 +' + r.eliteDistrust.toFixed(1)
      + '，倒戈风险 ' + r.secedeRisk.toFixed(3));
    return r.receipt;
  });
  check('T1 实收随资产单调递减',
    receipts[0] > receipts[1] && receipts[1] > receipts[2],
    '实收 ' + receipts.map(function(x){return x.toFixed(1);}).join(' > '));
  check('T1 权贵实收极低（不足目标 15%）', receipts[2] < ask * 0.15,
    '权贵实收 ' + receipts[2].toFixed(1) + ' / 目标 ' + ask);
})();

/* ---------- 测试 2：连续三年高欠账，私有化标志位置 true ---------- */
(function(){
  console.log('\n--- T2 军队白条私有化：连续高欠账 → privatized=true ---');
  var state = {
    treasury: 60, gdp: 1000, debt: 300,
    arrearsRatio: 0.25, legit: 30, control: 80,
    privatized: false, armyLoyal: 0, generalAsset: 55,
    unrest: 40, gridlock: 30, regime: '旧朝', alive: true
  };
  for(var y = 1; y <= 3; y++){
    H.tickArmy(state);
    console.log('第' + y + '年：arrearsYears=' + state.arrearsYears
      + '，control=' + state.control.toFixed(0)
      + '，armyLoyal=' + state.armyLoyal.toFixed(1)
      + '，privatized=' + state.privatized);
  }
  check('T2 连续三年高欠账后 privatized=true', state.privatized === true);
  check('T2 私有化后 armyLoyal 与 legit 脱钩（挂将领资产）',
    Math.abs(state.armyLoyal - state.generalAsset * 0.6) < 0.01,
    'armyLoyal=' + state.armyLoyal.toFixed(1) + '，将领资产×0.6=' + (state.generalAsset*0.6).toFixed(1));
})();

/* ---------- 测试 3：白骑士入场，崩溃进度被减税+留用重置，成功易主而非 Game Over ---------- */
(function(){
  console.log('\n--- T3 白骑士：破产 → 减税+留用 → 易主存活 ---');
  var state = {
    treasury: 8, gdp: 1000, debt: 2600,
    arrearsRatio: 0.25, legit: 8, control: 20,
    privatized: true, armyLoyal: 33, generalAsset: 55,
    unrest: 85, gridlock: 92, regime: '旧朝', alive: true
  };
  var wasBankrupt = H.bankrupt(state);
  console.log('入场前：gridlock=' + state.gridlock + '，unrest=' + state.unrest
    + '，treasuryRatio=' + (state.treasury/state.gdp).toFixed(3)
    + '，bankrupt=' + wasBankrupt);
  var buyer = { name: '白骑士', taxCut: true, retainBureaucracy: true, futureRevenue: '归附地税源' };
  var r = H.takeover(state, buyer);
  console.log('交割后：regime=' + state.regime + '，gridlock=' + state.gridlock
    + '，unrest=' + state.unrest + '，alive=' + state.alive
    + '，integrationYears=' + state.integrationYears);
  check('T3 入场条件判定 bankrupt=true', wasBankrupt === true);
  check('T3 成功易主：regime 变为买家且 alive=true', r.ok && state.regime === '白骑士' && state.alive === true);
  check('T3 崩溃进度被重置：gridlock/unrest 回落', state.gridlock === 20 && state.unrest === 30);
  check('T3 长期交割期写入（非当场 Game Over）', state.integrationYears === 40);
})();

/* ---------- 测试 4：欠饷 → armyLoyal 掉 → 哗变投敌，三步数值可见 ---------- */
(function(){
  console.log('\n--- T4 欠饷 → 忠诚掉 → 抽兵权即哗变投敌 ---');
  var state = {
    treasury: 60, gdp: 1000, debt: 300,
    arrearsRatio: 0.25, legit: 30, control: 80,
    privatized: false, armyLoyal: 0, generalAsset: 55,
    unrest: 40, gridlock: 30, regime: '旧朝', alive: true
  };
  H.tickArmy(state);
  var loyalPre = state.armyLoyal;
  console.log('第1年欠饷：control=' + state.control.toFixed(0) + '，armyLoyal=' + state.armyLoyal.toFixed(1)
    + '（私有化前，挂 legit：40+legit×0.5）');
  H.tickArmy(state);
  console.log('第2年欠饷：control=' + state.control.toFixed(0) + '，armyLoyal=' + state.armyLoyal.toFixed(1)
    + '，privatized=' + state.privatized);
  var pull = H.orderPull(state, 'seize');
  console.log('中央抽兵权：armyLoyal=' + pull.armyLoyal
    + '，forceLeaves=' + pull.forceLeaves + '，turnsRebel=' + pull.turnsRebel);
  check('T4 私有化前 armyLoyal 随 legit 计算（40+30×0.5=55）', Math.abs(loyalPre - 55) < 0.01);
  check('T4 抽兵权后 armyLoyal=0 且 turnRebel', pull.armyLoyal === 0 && pull.turnsRebel === true);
})();

/* ---------- 附：M1 征收成本倒挂打印（不单独计 PASS） ---------- */
console.log('\n--- 附：collectionCost 随摊派率倒挂 ---');
[0.10, 0.15, 0.20, 0.25, 0.30].forEach(function(ov){
  var cost = H.collectionCost(ov);
  console.log('摊派率 ' + ov.toFixed(2) + '：cost=' + cost.toFixed(2)
    + '，毛额100 净得=' + H.netProceeds(100, ov).toFixed(1));
});

console.log('\n==== 结果：' + pass + ' PASS / ' + fail + ' FAIL ====');
process.exit(fail > 0 ? 1 : 0);
