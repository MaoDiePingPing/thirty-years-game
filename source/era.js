/* ============================================================
   M68 时代演进：1990s / 2000s / 2010s / 2020s
   进入新时代挂全局增益减益；落后于时代（科技没跟上）遭重创。
   ============================================================ */
const ERA = (function(){

  var CL = (typeof clamp === 'function') ? clamp
        : function(v,a,b){ a=(a==null?0:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };

  const NAMES = ['1990s 冷战尾声','2000s 互联网泡沫','2010s 移动与AI','2020s 老龄化与分裂'];

  function ofYear(y){ y = y||1990; return y<2000 ? 0 : (y<2010 ? 1 : (y<2020 ? 2 : 3)); }

  function step(G){
    const e = ofYear(G.year);
    if(G.era===undefined){ G.era = e; }
    /* 跨入新时代：一次性全局结算 */
    if(e > G.era){
      G.era = e;
      if(e===1){
        G.eraBuff = {tech:2, vol:true};
        if(typeof addLog==='function') addLog(G.year,'good','【时代】进入 2000s 互联网泡沫：全球科技 +2，经济波动加剧。');
      } else if(e===2){
        G.eraBuff = {tech:3};
        if(typeof addLog==='function') addLog(G.year,'good','【时代】进入 2010s 移动与AI：全球科技 +3。');
      } else if(e===3){
        G.eraBuff = {aging:true};
        if(typeof addLog==='function') addLog(G.year,'bad','【时代】进入 2020s 老龄化与分裂：人口自然增长减半。');
      }
    }
    /* 2000s 波动：每年小随机 gdpShock */
    if(G.eraBuff && G.eraBuff.vol){
      G.gdpShock = (G.gdpShock||0) + (Math.random()<0.5 ? -0.015 : 0.015);
    }
    /* 落后重创：科技时代 tier 低于当前时代，年损稳定/工业，动乱上升 */
    if(typeof TECH!=='undefined'){
      G.countries.forEach(function(c){
        if(!c.alive) return;
        if(TECH.eraTier(c) < e){
          c.stab = CL(c.stab-3);
          c.unrest = CL(c.unrest+2);
          c.ind = CL((c.ind||0)*0.98);
          if(typeof addLog==='function' && !c.ai) addLog(G.year,'bad','【时代】科技落后于时代：稳定 −3、动乱 +2、工业 ×0.98。');
        }
      });
    }
  }

  return { NAMES, ofYear, step };
})();
