/* ============================================================
   M84 国务顾问（Tutorial 2.0）：常驻文字提示条，非强弹窗。
   按当前国家最危险的状态给一句去哪点按钮救命的建议。
   ============================================================ */
const ADVISE = (function(){

  /* 返回一条建议字符串；平安时返回 ''。按危险优先级取第一条 */
  function tip(G, p){
    if(!p || !p.alive) return '';

    if(G.nuclearWinter && !p.bunker)
      return '☢ 核冬天笼罩全球，每年 GDP −5%、动乱 +10。尽快在工业区砸钱建地下掩体，不然随机地块会烂成核废土。';

    if((G.inflation||0) > 50)
      return '📉 通胀已经把纸币洗成废纸（'+Math.round(G.inflation)+'%）。去国策/财政面板花 10 PC 强行压物价，否则国库购买力逐年垮掉。';

    if((p.unrest||0) > 70)
      return '🔥 街头火光冲天，动乱 '+Math.round(p.unrest)+'。要么调镇压方案，要么赶紧让步发面包，再拖就是暴动和内战。';

    if((p.legit||0) < 25)
      return '⚑ 合法性只剩 '+Math.round(p.legit)+'，政权正统性见底。打一场胜仗、发一笔福利，或者去内阁稳住重臣。';

    if((p.treasury||0) < 0 || (p.debt||0) > (p.gdp||1)*1.5)
      return '💰 国库见底、债务压过 GDP 1.5 倍。立刻加税/砍福利或找盟友贷款，别等主权信用崩盘。';

    if(p.sanctioned)
      return '🚫 国家正被制裁封锁。找未参与制裁的国家签贸易协定，或者用外交手腕破局，硬扛会持续失血。';

    if((p.globalPrestige||50) < 20)
      return '🌐 国际声望跌到 '+Math.round(p.globalPrestige)+'，外交上孤立无援。打代理人胜仗或捐援助把声望拉回来。';

    return '';
  }

  return { tip };
})();
if(typeof module!=='undefined' && module.exports) module.exports = ADVISE;
