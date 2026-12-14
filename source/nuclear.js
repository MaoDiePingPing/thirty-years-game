/* ============================================================
   M84 核冬天 / 地下掩体 / 核废土 / 沙盒后期压力
   任何国家扔核弹 → 全球核冬天；掩体豁免；未建则随机地块废土化；
   沙盒 31 年后 AI 不再克制，玩家版图超 60% 触发全球反抗军。
   ============================================================ */
const NW = (function(){

  function size(c){
    if(c.grid && c.grid.length) return c.grid.length;
    if(c.nodes && c.nodes.length) return c.nodes.length;
    return Math.max(1, Math.round(c.gdp||0));
  }
  function totalLand(G){
    let t = 0;
    G.countries.forEach(c=>{ if(c.alive) t += size(c); });
    return Math.max(1, t);
  }

  /* 建造地下掩体：巨量资金，建成后该国豁免核冬天经济惩罚 */
  function buildBunker(G, p){
    const cost = 80;
    if(p.bunker) return {ok:false, msg:'掩体已建成'};
    if((p.treasury||0) < cost) return {ok:false, msg:'国库不足（需 '+cost+'）'};
    p.treasury -= cost;
    p.bunker = true;
    if(typeof addLog==='function') addLog(G.year,'good','🏗 地下掩体竣工：本国免于核冬天经济惩罚。');
    return {ok:true, msg:'地下掩体建成'};
  }

  /* 年度结算：核冬天惩罚 + 废土化 + 沙盒压力 */
  function step(G){
    const p = player();

    /* 核冬天：全球 GDP 年 −5%、动乱 +10；有掩体的国家豁免 */
    if(G.nuclearWinter){
      G.countries.forEach(function(c){
        if(!c.alive) return;
        if(c.bunker) return;
        c.gdp = (c.gdp||0)*0.95;
        c.unrest = Math.min(100, (c.unrest||0)+10);
      });
      /* 无掩体的玩家：随机地块烂成核废土，产出永久归零 */
      if(p && p.alive && !p.bunker && Math.random()<0.5){
        p.wasteland = (p.wasteland||0)+1;
        if(typeof addLog==='function') addLog(G.year,'bad','☢ 一块国土沦为核废土，产出永久归零，无法修复。');
      }
    }

    /* 沙盒后期：31 年后 AI 大国不再克制，主动研发终极科技并使用核武 */
    if(G.sandbox && p && p.alive && G.year >= (G.START_YEAR||1996)+31 && !G.aiNukeDone){
      const ai = G.countries.find(c=>c.alive && c.ai && c.id!==p.id && (c.tech||0)>=70);
      if(ai){
        G.aiNukeDone = true;
        ai.nukesUsed = true;
        p.mil = Math.floor((p.mil||0)*0.5);
        p.gdp = (p.gdp||0)*0.7;
        p.globalPrestige = 0;
        G.worldTension = 100;
        G.nuclearWinter = true; /* 全球进入核冬天 */
        G.countries.forEach(function(c){ if(c.alive) c.unrest = Math.min(100,(c.unrest||0)+10); });
        if(typeof addLog==='function') addLog(G.year,'bad','☢ AI 大国按下核按钮：本国军力半残、GDP 跌三成，全球核冬天降临。');
      }
    }

    /* 全球反抗军：玩家版图超全球 60%，所有国家无条件结盟宣战 */
    if(p && p.alive && !G.rebellion && size(p)/totalLand(G) > 0.6){
      G.rebellion = true;
      G.coalition = [];
      G.countries.forEach(function(c){
        if(!c.alive || c.id===p.id) return;
        G.coalition.push(c.id);
        if(typeof DIPLO!=='undefined') DIPLO.add(G, c.id, p.id, -100);
      });
      if(typeof raiseAlert==='function') raiseAlert(G,'⚔ 全球反抗军','你的版图已超全球六成，全世界揭竿而起，无条件结盟向你宣战。');
      if(typeof addLog==='function') addLog(G.year,'bad','⚔ 全球反抗军成立：所有国家结盟对你宣战。');
    }
  }

  return { step, buildBunker, size };
})();
if(typeof module!=='undefined' && module.exports) module.exports = NW;
