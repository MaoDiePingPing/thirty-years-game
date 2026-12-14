/* ============================================================
   M82 大国历史决议：国策槽之外，苛刻条件 + 数年投入 + 断供惩罚
   ============================================================ */
const DECISIONS = (function(){
  const clamp = (v,a,b)=>{ a=(a==null?-100:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };

  /* gdp 全球第一 */
  function gdpTop(G, id){
    const me = G.countries.find(c=>c.id===id);
    if(!me) return false;
    return G.countries.every(c=>!c.alive || c.id===id || (c.gdp||0) <= (me.gdp||0));
  }
  function techLead(G, id){
    const me = G.countries.find(c=>c.id===id);
    return me && G.countries.every(c=>!c.alive || c.id===id || (c.tech||0) <= (me.tech||0)+5);
  }
  /* 掌控资源地数量：grid/nodes 兜底 gdp */
  function resourceCount(c){
    if(c.grid && c.grid.length) return c.grid.length;
    if(c.nodes && c.nodes.length) return c.nodes.length;
    return Math.round((c.gdp||0)/20);
  }
  function totalNukes(G){
    let n = 0;
    G.countries.forEach(c=>{ n += (c.nukes||0); });
    return n;
  }

  const LIST = [
    { id:'reclaim', name:'重返世界之巅', who:'China', years:3, cost:800,
      need:(G,c)=> G.year>=2020 && gdpTop(G,c.id) && techLead(G,c.id),
      reward:(G,c)=>{
        if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'wanbang');
        c.globalPrestige = (c.globalPrestige||0)+50;
        G.countries.forEach(o=>{ if(o.alive && o.id!==c.id && typeof DIPLO!=='undefined') DIPLO.add(G,o.id,c.id,20); });
      },
      desc:'2020s GDP 全球第一且科技领先，耗资巨万，换永久精神「万邦来朝」。' },
    { id:'manhattan2', name:'曼哈顿计划 2.0', who:'United States of America', years:4, cost:600,
      need:(G,c)=> G.year>=2020 && (c.tech||0)>=80,
      reward:(G,c)=>{ c.tech = clamp(c.tech+15); c.absoluteDefense = true; },
      desc:'2020s 解锁量子计算级科技，建成后解锁隐藏科技「绝对防御」。' },
    { id:'currency', name:'全球统一货币', who:null, years:5, cost:500,
      need:(G,c)=> resourceCount(c) >= Math.max(12, Math.round(G.countries.filter(x=>x.alive).length/2)),
      reward:(G,c)=>{ c.treasury += 300; if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'golden'); },
      desc:'掌控全球半数以上资源地，推行统一货币，五年投入。' },
    { id:'destiny', name:'人类命运共同体', who:null, years:5, cost:400,
      need:(G,c)=> (c.globalPrestige||0)>=80 && totalNukes(G)===0,
      reward:(G,c)=>{ c.legit=clamp(c.legit+20); c.globalPrestige=(c.globalPrestige||0)+30; if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'unity'); },
      desc:'声望极高且全球核武清零，五年投入，换合法性与声望。' }
  ];

  function available(G,c){
    return LIST.filter(d=>(!d.who || d.who===c.id) && d.need(G,c) && !(c.decision && c.decision.id===d.id));
  }

  function start(G,c,id){
    const d = LIST.find(x=>x.id===id);
    if(!d) return {ok:false,msg:'无此决议'};
    if(c.decision) return {ok:false,msg:'已有决议在推进'};
    if(!d.need(G,c)) return {ok:false,msg:'前置条件未满足'};
    c.decision = {id:d.id, left:d.years, spent:0};
    return {ok:true,msg:'决议启动：'+d.name};
  }

  /* 每年投入；国库不足断供 → 失败 + 惩罚；投满 → 兑现奖励 */
  function advance(G,c){
    if(!c.decision) return;
    const d = LIST.find(x=>x.id===c.decision.id);
    if(!d){ c.decision=null; return; }
    const yearly = Math.ceil(d.cost/d.years);
    if((c.treasury||0) < yearly){
      /* 断供失败：合法性重创、声望下跌 */
      c.legit = clamp(c.legit-15);
      c.globalPrestige = (c.globalPrestige||0)-10;
      c.decision = null;
      if(typeof addLog==='function') addLog(G.year,'bad','【决议断供】'+d.name+' 半途而废，朝野哗然。');
      return {failed:true};
    }
    c.treasury -= yearly;
    c.decision.spent += yearly;
    c.decision.left -= 1;
    if(c.decision.left<=0){
      d.reward(G,c);
      c.decision = null;
      if(typeof addLog==='function') addLog(G.year,'good','【决议完成】'+d.name+' 载入史册。');
      return {done:true};
    }
    return {working:true};
  }

  return { LIST, available, start, advance, resourceCount };
})();
if(typeof module!=='undefined' && module.exports) module.exports = DECISIONS;
