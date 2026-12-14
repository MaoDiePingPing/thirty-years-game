/* ============================================================
   M81 AI 野心算法 + 反玩家包围网
   美国科技霸权制裁、俄国缺钱挑代理人战争；
   玩家高声望+大版图时，异意识形态 AI 自动结包围网。
   ============================================================ */
const AMBITION = (function(){

  function territorySize(c){
    if(c.grid && c.grid.length) return c.grid.length;
    if(c.nodes && c.nodes.length) return c.nodes.length;
    return Math.round(c.gdp||0);
  }

  function step(G){
    const p = player();
    if(!p || !p.alive) return;
    G.coalition = G.coalition || [];

    G.countries.forEach(function(c){
      if(!c.alive || !c.ai || c.id===p.id) return;

      /* AI 美国：2010s 后科技领先玩家，用科技霸权制裁/断供 */
      if(c.id==='United States of America' && G.year>=2010 && (c.tech||0) > (p.tech||0)+8){
        try{
          if(typeof UN!=='undefined' && UN.proposeSanction) UN.proposeSanction(G, p.id, c.id);
        }catch(e){}
        if(typeof DIPLO!=='undefined') DIPLO.add(G, c.id, p.id, -12);
      }

      /* AI 俄国：国库紧张，在周边挑起代理人战争/煽动叛乱 */
      if(c.id==='Russia' && (c.treasury||0) < 20){
        const nb = G.countries.find(o=>o.alive && o.id!==c.id && o.id!==p.id);
        if(nb){
          if(typeof INTEL!=='undefined' && INTEL.incite){
            try{ INTEL.incite(G, c.id, nb.id); }catch(e){}
          }
          if(typeof DIPLO!=='undefined') DIPLO.add(G, c.id, nb.id, -10);
        }
      }
    });

    /* 反玩家包围网：声望≥70 且版图极大，异意识形态 AI 结盟反制 */
    if((p.globalPrestige||0) >= 70 && territorySize(p) >= 40){
      G.coalition = [];
      G.countries.forEach(function(c){
        if(!c.alive || !c.ai || c.id===p.id) return;
        if(typeof IDEO!=='undefined' && IDEO.of(c) === IDEO.of(p)) return;
        G.coalition.push(c.id);
        if(typeof DIPLO!=='undefined') DIPLO.add(G, c.id, p.id, -15);
      });
    }
  }

  return { step, territorySize };
})();
if(typeof module!=='undefined' && module.exports) module.exports = AMBITION;
