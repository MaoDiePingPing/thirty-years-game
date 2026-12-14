/* ============================================================
   M20 防御性官僚与看守策略 / M21 重复博弈破裂（预期冰封）
   M22 监督套娃与内耗指数 / M23 合成谬误与虚假产能
   M24 信息黑箱与报表失真
   参考实现（对标用，零依赖，纯函数；不进游戏主链路）
   常数均为提案值，落地时按平衡回归调。
   三个工程补丁已内置：
   1. M22 oversightCost 设数值上限 CL，防 ×1.5 幂次撑爆安全整数；
   2. M24 底层 treasury 保真，maskRate 只加在 UI 渲染层 viewTreasury；
   3. M20 必须「高压追责 且 财政激励缺失」双条件同时成立才触发，
      健康国家反腐不会被误伤。
   ============================================================ */

var GOV = (function(){

  var OVERSIGHT_CAP = 100;      // M22 内耗成本上限（提案值）
  var APATHY_TRIGGER = 60;      // M20 不作为度阈值
  var ICE_TENURE = 3;          // M21 短任期线（年）
  var ICE_COUNT = 3;           // M21 连续短任次数

  function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

  /* ---------- M20 防御性官僚与看守策略（逆向选择） ----------
     高压追责（频繁 purge）且财政激励缺失（国库发不出刚性支出）时，
     官员最优解是不碰钱、不拍板、等政策。
     双条件缺一不触发：有钱发薪的健康国家反腐，不会把官僚吓躺平。 */
  function doPurge(state){
    state.purgeYears = (state.purgeYears||0) + 1;
    state.corr = clamp((state.corr||50) - 6, 0, 100);   // 短期贪腐下降
  }
  function tickM20(state){
    var highPressure = (state.purgeYears||0) >= 1;
    var noMaterialIncentive = state.treasury < (state.rigid||0) * 1.5;
    if(highPressure && noMaterialIncentive){
      state.bureaucraticApathy = clamp((state.bureaucraticApathy||0) + 22, 0, 100);
    } else {
      state.bureaucraticApathy = clamp((state.bureaucraticApathy||0) - 6, 0, 100);
    }
    if(state.bureaucraticApathy > APATHY_TRIGGER){
      state.compliance = (state.compliance||100) * 0.5;   // 新投资新担保一律等政策
      state.gridlock = (state.gridlock||0) + 5;           // 体制停转加速累积
    }
  }

  /* ---------- M21 重复博弈破裂（产权预期冰封） ----------
     主官频繁轮换、新官不认旧账，民间投资瞬间冰封。
     记录每次主官任期；连续 3 次任期 <3 年触发 expectationIce。 */
  function recordTenure(state, years){
    state.tenureHistory = state.tenureHistory||[];
    state.tenureHistory.push(years);
    var last = state.tenureHistory.slice(-ICE_COUNT);
    state.expectationIce = last.length === ICE_COUNT &&
      last.every(function(t){ return t < ICE_TENURE; });
    if(state.expectationIce){
      state.privateInvest = -60;            // 民间投资意愿归零转负
      state.capitalFlight = (state.capitalFlight||0) + 8;  // 资金外逃
    }
  }
  function growthIcePenalty(state){ return state.expectationIce ? 0.5 : 1; }

  /* ---------- M22 监督套娃与内耗指数 ----------
     每派一层监督者，oversightCost ×1.5（幂次，非线性），
     夹在 CL 上限内；直接从国库抽走，挤占生产性投资与转移支付。 */
  function triggerSupervision(state){
    var prev = state.oversightCost||0;
    state.oversightCost = Math.min(OVERSIGHT_CAP, prev === 0 ? 10 : prev * 1.5);
    state.treasury = Math.max(0, state.treasury - state.oversightCost * 2);
    state.prodInvest = (state.prodInvest||100) - state.oversightCost * 0.3;
  }

  /* ---------- M23 合成谬误与虚假产能 ----------
     运动式增长政策下，各地无视禀赋一窝蜂上同一项目。
     短期账面 gdp 虚假繁荣，次年效率打折 + 巨额无效债务。 */
  function campaignPolicy(state){
    state.overcapacity = true;
    state.overcapacityYears = 1;
    state.gdpBook = (state.gdpBook||state.gdp) * 1.06;   // 账面繁荣
  }
  function tickM23(state){
    if(state.overcapacity){
      state.gdpEff = (state.gdpEff||1) * 0.7;           // 工业生产效率打折
      state.invalidDebt = (state.invalidDebt||0) + state.gdp * 0.08;
      state.overcapacityYears -= 1;
      if(state.overcapacityYears <= 0) state.overcapacity = false;
    }
  }

  /* ---------- M24 信息黑箱与报表失真（下骗上） ----------
     底层 treasury 保真，maskRate 只加在渲染层 viewTreasury；
     真结算 payRigid 按底层真钱走，发不出刚性工资才突然爆雷。 */
  function setMask(state){
    state.maskRate = clamp((state.infoAsym||0)/100 * 0.6, 0, 0.85);
  }
  function viewTreasury(state){ return state.treasury / (1 - state.maskRate); }
  function payRigid(state){
    if(state.treasury < (state.rigid||0)){
      state.rigidShort = true;
      state.unrest = clamp((state.unrest||0) + 30, 0, 100);
      state.legit = clamp((state.legit||50) - 25, 0, 100);
      return false;
    }
    state.treasury -= state.rigid;
    state.rigidShort = false;
    return true;
  }

  /* ---------- 年度总 tick（参考用，单线程结算） ---------- */
  function tick(state){
    tickM20(state);
    tickM23(state);
    var growth = 0.03 * growthIcePenalty(state) * (state.gdpEff||1);
    if(state.bureaucraticApathy > APATHY_TRIGGER) growth -= 0.02;  // 投资停滞
    state.gdp = Math.max(15, state.gdp * (1 + growth));
  }

  return {
    clamp: clamp,
    OVERSIGHT_CAP: OVERSIGHT_CAP,
    APATHY_TRIGGER: APATHY_TRIGGER,
    doPurge: doPurge,
    tickM20: tickM20,
    recordTenure: recordTenure,
    growthIcePenalty: growthIcePenalty,
    triggerSupervision: triggerSupervision,
    campaignPolicy: campaignPolicy,
    tickM23: tickM23,
    setMask: setMask,
    viewTreasury: viewTreasury,
    payRigid: payRigid,
    tick: tick
  };
})();

if(typeof module !== 'undefined') module.exports = GOV;
