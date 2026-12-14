/* ============================================================
   M13 逆向选择募捐 / M14 军队白条私有化 / M15 杠杆收购白骑士
   + M1 补丁：征收成本系数 collectionCost
   参考实现（对标用，零依赖，纯函数；不进游戏主链路）
   常数均为提案值，落地时按平衡回归调，不是史实数字。
   ============================================================ */

var HOSTILE = (function(){

  /* ---------- M1 补丁：征收成本倒挂 ----------
     摊派率 overload 超过税基承受线后，每征一两要花超过一两。
     cost > 1：净所得小于毛额；cost > 2：净所得 ≤ 0，再收财务上不成立。 */
  function collectionCost(overload){
    var BASE = 1.0;
    var LINE = 0.15;          // 税基承受线，提案值
    if(overload <= LINE) return BASE;
    return BASE + (overload - LINE) * 10;
  }
  function netProceeds(gross, overload){
    var cost = collectionCost(overload);
    return gross / cost;       // cost>2 时净所得不足毛额一半，cost 越大净得越少
  }

  /* ---------- M13 逆向选择募捐 ----------
     死亡螺旋里出钱=露富=下一个被清算，所以越有钱越装穷。
     target = { name, wealth }，ask = 目标募捐额。
     返回实收与离心变化；募捐对象是权贵，和 M9 收割顺序（中产→官僚→农民）两条线。 */
  function askDonation(target, ask){
    var SCALE = 800;          // 财富参照，提案值
    var willingness = clamp(0.95 - 0.80 * (target.wealth / SCALE), 0, 0.95);
    var receipt = ask * willingness;
    return {
      receipt: receipt,
      willingness: willingness,
      eliteDistrust: 10 + target.wealth / SCALE * 25,   // 被点名者警惕度上升
      secedeRisk: 0.05 + target.wealth / SCALE * 0.35   // 倒向叛军概率上升
    };
  }

  /* ---------- M14 军队白条私有化 ----------
     连续两年 arrearsRatio>0.2，中央 Control 跌破线，置私有化标志位。
     私有化后 armyLoyal 不再挂钩中央 legit，改挂将领独立资产；
     此时中央强抽兵权或停饷，军队立刻脱离或变叛军。 */
  function tickArmy(state){
    state.arrearsYears = state.arrearsYears || 0;
    if(state.arrearsRatio > 0.2){
      state.arrearsYears += 1;
      state.control -= 14;
    } else {
      state.arrearsYears = 0;
      state.control = Math.min(100, state.control + 6);
    }
    if(!state.privatized && state.arrearsYears >= 2 && state.control < 55){
      state.privatized = true;
    }
    if(state.privatized){
      // 忠诚改挂将领资产，与中央 legitimacy 脱钩
      state.armyLoyal = clamp(state.generalAsset * 0.6, 0, 100);
    } else {
      state.armyLoyal = clamp(40 + state.legit * 0.5, 0, 100);
    }
    return state;
  }

  /* 中央对私有化军队下狠手：抽兵权 / 停饷。军队从资产变负债。 */
  function orderPull(state, order){
    if(!state.privatized) return { effect: 'normal', armyLoyal: state.armyLoyal };
    if(order === 'paycut' || order === 'seize'){
      state.armyLoyal = 0;
      state.forceLeaves = true;      // 脱离
      state.turnsRebel = (order === 'seize');   // 抽兵权→变叛军
      return { effect: 'desert', armyLoyal: 0, forceLeaves: true, turnsRebel: state.turnsRebel };
    }
    return { effect: 'normal', armyLoyal: state.armyLoyal };
  }

  /* ---------- M15 杠杆收购与白骑士 ----------
     入场条件：中央破产（国库见底 + 停转过极值）。
     买家竞争力不是兵多，是支付能力 + 稳定预期。
     buyer = { name, taxCut, retainBureaucracy, futureRevenue } */
  function bankrupt(state){
    var treasuryRatio = state.treasury / Math.max(30, state.gdp);
    return treasuryRatio < 0.05 && state.gridlock > 80;
  }
  function takeover(state, buyer){
    if(!bankrupt(state)) return { ok: false, reason: '未破产，买家不进场' };
    // 多尔衮三件套：废三饷减税（稳定预期）+ 留用旧官（降阻力）+ 未来税源内偿
    state.gridlock = 20;
    state.unrest = 30;
    state.regime = buyer.name;
    state.buyer = buyer;
    state.alive = true;
    state.integrationYears = 40;    // 长期交割期：签约后几十年逐节点消化
    // 归顺者留用，抗拒者强制；不是全员洗掉
    state.purgeResisters = true;
    return { ok: true, regime: buyer.name, reset: ['gridlock', 'unrest'], alive: true };
  }

  function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

  return {
    collectionCost: collectionCost,
    netProceeds: netProceeds,
    askDonation: askDonation,
    tickArmy: tickArmy,
    orderPull: orderPull,
    bankrupt: bankrupt,
    takeover: takeover,
    clamp: clamp
  };
})();

if(typeof module !== 'undefined') module.exports = HOSTILE;
