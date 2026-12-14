/* ============================================================
   M89 国家中长期议程 AGENDA：开局 2-3 条主线，完成给 PC，失败扣合法性/声望。
   只做引导与奖惩，不新增隐藏数值；判定全部读取已有字段（gdp/tech/unrest/prestige/war）。
   依赖全局：G / DIPLO（可选）/ NOTIF（可选）/ chronicleInc（可选）。
   ============================================================ */
const AGENDA = (function(){

  function find(G,id){ return G.countries.find(function(c){ return c.id===id; }); }
  function alive(c){ return !!(c && c.alive); }

  /* 议程池：check 返回 {done,fail}；reward.pc 政治资本；penalty.legit/prestige 年终扣 */
  var POOL = [
    { id:'grow', title:'保持增长', desc:'十年内 GDP 较开局增长三成，不许中途腰斩',
      ideo:{dem:1,auth:1,uni:1,comm:1}, trait:{},
      check:function(G,p){
        var base = p._agendaBase || p.gdp || 100;
        var done = (p.gdp||0) >= base*1.3;
        var fail = (p.gdp||0) < base*0.6;
        return {done:done, fail:fail};
      },
      reward:{pc:12}, penalty:{legit:-6, prestige:-10} },
    { id:'peace', title:'避免内战', desc:'整个任期不打内战，国体不裂',
      ideo:{dem:1,auth:2,uni:1}, trait:{},
      check:function(G,p){
        var civil = G.civilWar || p.civil || p.civilWar || G.civil;
        return {done:false, fail: !!civil};
      },
      reward:{pc:10}, penalty:{legit:-12, prestige:-8} },
    { id:'techlead', title:'科技领先', desc:'科技实力挤进全球前三',
      ideo:{dem:1,uni:2,comm:1}, trait:{},
      check:function(G,p){
        var top = G.countries.filter(alive).sort(function(a,b){ return (b.tech||0)-(a.tech||0); }).slice(0,3);
        return {done: top.some(function(c){ return c.id===p.id; }), fail:false};
      },
      reward:{pc:14}, penalty:{legit:-4, prestige:-12} },
    { id:'influence', title:'扩张影响力', desc:'全球声望爬到 60 以上，让世界听见你的声音',
      ideo:{dem:2,uni:2,auth:1}, trait:{finance:2},
      check:function(G,p){
        var pre = p.globalPrestige || p.prestige || 0;
        return {done: pre>=60, fail:false};
      },
      reward:{pc:10}, penalty:{prestige:-15} },
    { id:'nosanction', title:'摆脱制裁', desc:'不被联合国制裁，或先被制裁再翻盘解除',
      ideo:{auth:1,comm:1,uni:1}, trait:{oil:2},
      check:function(G,p){
        var sanctioned = G.embargo && (G.embargo[p.id] || (G.embargo[p.id] && G.embargo[p.id].members && G.embargo[p.id].members.length));
        if(!G._agendaWasSanctioned && sanctioned) G._agendaWasSanctioned = true;
        var cleared = G._agendaWasSanctioned && !sanctioned;
        return {done: cleared, fail: !!sanctioned && G.turn>5};
      },
      reward:{pc:10}, penalty:{prestige:-10, legit:-4} },
    { id:'greatpower', title:'跻身大国', desc:'GDP 总量进入全球前三',
      ideo:{auth:2,uni:1,comm:2}, trait:{guochao:2,finance:2},
      check:function(G,p){
        var top = G.countries.filter(alive).sort(function(a,b){ return (b.gdp||0)-(a.gdp||0); }).slice(0,3);
        return {done: top.some(function(c){ return c.id===p.id; }), fail:false};
      },
      reward:{pc:16}, penalty:{legit:-6, prestige:-12} }
  ];

  function weight(a, G, p){
    var w = 1;
    if(a.ideo && a.ideo[p.ideology]) w += a.ideo[p.ideology];
    if(a.trait && a.trait[p.trait]) w += a.trait[p.trait];
    /* 晚期时代偏大国议程，早期偏增长 */
    var yr = G.year||1996;
    if(yr >= 2025 && (a.id==='greatpower'||a.id==='techlead')) w += 1;
    if(yr < 2005 && a.id==='grow') w += 1;
    return w;
  }

  /* 开局生成 2-3 条；p._agendaBase 记 GDP 基准 */
  function generate(G, p){
    p._agendaBase = p.gdp || 100;
    var scored = POOL.map(function(a){ return {a:a, w:weight(a,G,p)}; })
      .sort(function(x,y){ return y.w-x.w; });
    var n = 2 + (Math.random()<0.5?1:0);
    var picked = scored.slice(0,n).map(function(s){
      return { id:s.a.id, title:s.a.title, desc:s.a.desc, status:'active',
               reward:s.a.reward, penalty:s.a.penalty, check:s.a.check };
    });
    G.agendas = picked;
    return picked;
  }

  /* 年度评估：完成/失败落状态，奖惩一次结清；返回本季变化列表供 UI/通知 */
  function evaluate(G, p){
    if(!G.agendas || !G.agendas.length) return [];
    var events = [];
    G.agendas.forEach(function(ag){
      if(ag.status !== 'active') return;
      var r;
      try{ r = ag.check(G,p); }catch(e){ r = {done:false,fail:false}; }
      if(r.done){
        ag.status = 'done';
        if(ag.reward && ag.reward.pc){ p.pc = (p.pc||0) + ag.reward.pc; }
        events.push({agenda:ag, type:'done'});
        if(typeof NOTIF !== 'undefined') NOTIF.push(G, {icon:'🏁', label:'议程完成：'+ag.title, action:function(){}});
        if(typeof chronicleInc === 'function') chronicleInc(G,'agendasDone');
      } else if(r.fail){
        ag.status = 'failed';
        if(ag.penalty){
          if(ag.penalty.legit) p.legit = Math.max(0,(p.legit||0)+ag.penalty.legit);
          if(ag.penalty.prestige) p.globalPrestige = Math.max(0,(p.globalPrestige||0)+ag.penalty.prestige);
        }
        events.push({agenda:ag, type:'failed'});
        if(typeof NOTIF !== 'undefined') NOTIF.push(G, {icon:'✖', label:'议程失败：'+ag.title, action:function(){}});
      }
    });
    return events;
  }

  /* 进度描述（0-100 粗估），供面板显示 */
  function progress(G, p, ag){
    try{
      var r = ag.check(G,p);
      if(r.done) return 100;
      if(ag.id==='grow'){
        var base = p._agendaBase||p.gdp||100;
        return Math.max(0,Math.min(100, Math.round(((p.gdp||0)/base-1)/0.3*100)));
      }
      if(ag.id==='techlead'||ag.id==='greatpower'){
        var key = ag.id==='techlead'?'tech':'gdp';
        var rank = G.countries.filter(alive).sort(function(a,b){ return (b[key]||0)-(a[key]||0); }).findIndex(function(c){ return c.id===p.id; });
        return rank>=0 && rank<3 ? 100 : Math.max(0, 100-(rank+1)*18);
      }
      if(ag.id==='influence') return Math.max(0,Math.min(100, Math.round((p.globalPrestige||0)/60*100)));
      return ag.status==='done'?100:0;
    }catch(e){ return 0; }
  }

  return { generate:generate, evaluate:evaluate, progress:progress, POOL:POOL };
})();
if(typeof window !== 'undefined') window.AGENDA = AGENDA;
