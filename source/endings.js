/* ============================================================
   M85 多结局判定
   历史终结：全球存活国家同一意识形态；
   世界经济皇帝：玩家GDP≥全球50% 且芯片/能源各掌控80%+，诸国自动附庸。
   ============================================================ */
const ENDINGS = (function(){

  /* 历史终结：所有存活国家同一种意识形态 */
  function historyEnd(G){
    const alive = G.countries.filter(c=>c.alive);
    if(alive.length < 2) return false;
    const first = typeof IDEO!=='undefined' ? IDEO.of(alive[0]) : alive[0].ideology;
    return alive.every(c=> (typeof IDEO!=='undefined' ? IDEO.of(c) : c.ideology) === first);
  }

  /* 世界经济皇帝：GDP 50% + 芯片/能源 80% */
  function econEmperor(G, p){
    if(!p || !p.alive) return false;
    let world = 0;
    G.countries.forEach(c=>{ if(c.alive) world += (c.gdp||0); });
    if(world<=0) return false;
    return (p.gdp||0)/world >= 0.5
      && (p.chipShare||0) >= 80
      && (p.energyShare||0) >= 80;
  }

  /* 结算判定，返回 {id,title,desc} 或 null */
  function evaluate(G){
    const p = player();
    if(historyEnd(G)){
      return { id:'history_end', title:'历史终结', desc:'全球所有国家归于同一意识形态，战争作为政治工具就此消亡。' };
    }
    if(econEmperor(G,p)){
      /* 非玩家国全部自动附庸/顺从，免宣战 */
      G.countries.forEach(c=>{
        if(!c.alive || c.id===p.id) return;
        c.vassal = true;
        if(typeof DIPLO!=='undefined') DIPLO.add(G, c.id, p.id, 100);
      });
      return { id:'econ_emperor', title:'世界经济皇帝', desc:'你掌控了全球一半产出与芯片能源命脉，诸国俯首称臣。' };
    }
    return null;
  }

  return { evaluate, historyEnd, econEmperor };
})();
if(typeof module!=='undefined' && module.exports) module.exports = ENDINGS;
