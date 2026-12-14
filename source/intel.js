/* ============================================================
   M63 情报机构与间谍颠覆系统
   —— 建机构 → 年产情报点；四行动：窃取科技/煽动罢工/
      破坏工业区(3年倒计时)/策动附庸独立；反间谍抓特务。
   依赖全局：G / clamp / addLog（均守卫）。
   ============================================================ */
const INTEL = (function(){

  var CL = (typeof clamp === 'function') ? clamp
        : function(v,a,b){ a=(a==null?0:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };
  function find(G,id){ return G.countries.find(function(c){ return c.id===id; }); }
  function say(G,txt){ if(typeof addLog==='function') addLog(G.year||0,'bad',txt); }

  function built(c){ return !!c.intelAgency; }

  /* ---------- 建机构：25 国库 + 5 PC ---------- */
  function build(G, c){
    if(built(c)) return {ok:false, msg:'情报机构已设立'};
    if((c.treasury||0) < 25) return {ok:false, msg:'国库不足（需25）'};
    if((c.politicalCapital||0) < 5) return {ok:false, msg:'政治资本不足（需5）'};
    c.treasury -= 25; c.politicalCapital -= 5;
    c.intelAgency = true; c.intel = 0;
    return {ok:true, msg:'情报机构挂牌：每年自动产出情报点'};
  }

  /* ---------- 年产情报点：3 + 科技反哺 ---------- */
  function annual(G, c){
    if(!built(c)) return;
    c.intel = CL((c.intel||0) + 3 + Math.floor((c.tech||0)/20), 0, 60);
  }


  /* M79 AI 反间谍：目标有机构且情报点≥4，35% 截下玩家渗透，自耗4情报点 */
  function aiGuard(G, target, actor){
    if(!target || !target.ai || !built(target)) return false;
    if((target.intel||0) < 4) return false;
    target.intel -= 4;
    if(Math.random() >= 0.35) return false;
    if(typeof DIPLO !== 'undefined' && actor) DIPLO.add(G, target.id, actor.id, -12);
    if(typeof addLog === 'function') addLog(G.year,'bad','【反间谍】'+target.name+' 的情报网截下了你的行动，特务落网，关系恶化。');
    return true;
  }

  /* ---------- 窃取科技：偷目标已研、我方未研的节点 ---------- */
  function stealTech(G, actor, target){
    if(!built(actor)) return {ok:false, msg:'先建情报机构'};
    if((actor.intel||0) < 8 || (actor.treasury||0) < 10) return {ok:false, msg:'需情报点8+国库10'};
    if(aiGuard(G, target, actor)) return {ok:false, msg:'被 '+target.name+' 反间谍截获，行动败露'};
    if(typeof TECH === 'undefined') return {ok:false, msg:'科技模块缺失'};
    const pool = TECH.NODES.filter(n => TECH.unlocked(target,n.id) && !TECH.unlocked(actor,n.id));
    if(!pool.length) return {ok:false, msg:'目标国没有可偷的科技'};
    const n = pool[Math.floor(Math.random()*pool.length)];
    actor.intel -= 8; actor.treasury -= 10;
    actor.techTree = actor.techTree || {};
    actor.techTree[n.id] = true;
    Object.keys(n.eff).forEach(function(k){
      if(k==='treasury') actor.treasury += n.eff[k];
      else actor[k] = CL((actor[k]||0) + n.eff[k]);
    });
    return {ok:true, msg:'窃取成功：获得「'+n.n+'」'};
  }

  /* ---------- 煽动罢工/叛乱：稳定 −8、动乱 +10 ---------- */
  function incite(G, actor, target){
    if(!built(actor)) return {ok:false, msg:'先建情报机构'};
    if((actor.intel||0) < 6 || (actor.treasury||0) < 8) return {ok:false, msg:'需情报点6+国库8'};
    if(aiGuard(G, target, actor)) return {ok:false, msg:'被 '+target.name+' 反间谍截获，煽动败露'};
    actor.intel -= 6; actor.treasury -= 8;
    target.stab = CL(target.stab-8); target.unrest = CL(target.unrest+10);
    return {ok:true, msg:'在 '+target.name+' 煽动罢工：稳定 −8、动乱 +10'};
  }

  /* ---------- 破坏工业区：产出 −2，持续 3 年 ---------- */
  function sabotage(G, actor, target, key){
    if(!built(actor)) return {ok:false, msg:'先建情报机构'};
    if((actor.intel||0) < 7 || (actor.treasury||0) < 8) return {ok:false, msg:'需情报点7+国库8'};
    if(typeof NODEGRAPH === 'undefined') return {ok:false, msg:'节点模块缺失'};
    NODEGRAPH.ensure(G, target);
    const n = target.nodes.find(x=>x.key===key) || target.nodes.find(x=>x.type==='industrial');
    if(!n) return {ok:false, msg:'目标没有可破坏的地块'};
    actor.intel -= 7; actor.treasury -= 8;
    n.y.ind = Math.max(0,(n.y.ind||0)-2);
    target.sabotage = {key:n.key, years:3};
    return {ok:true, msg:'炸毁 '+target.name+' 工业区：产出 −2，持续 3 年'};
  }

  /* ---------- 策动附庸独立：花巨资策反 ---------- */
  function bribeVassal(G, actor, vassalId){
    if(!built(actor)) return {ok:false, msg:'先建情报机构'};
    if((actor.intel||0) < 15 || (actor.treasury||0) < 30) return {ok:false, msg:'需情报点15+国库30'};
    const v = find(G, vassalId);
    if(!v || !v.vassalOf) return {ok:false, msg:'目标不是附庸国'};
    actor.intel -= 15; actor.treasury -= 30;
    const suz = find(G, v.vassalOf);
    delete v.vassalOf; v.indepTend = 100;
    if(suz) suz.unrest = CL((suz.unrest||0)+6);
    return {ok:true, msg:'策反成功：'+v.name+' 宣布独立，'+(suz?suz.name:'宗主国')+'颜面扫地'};
  }

  /* ---------- M66 颜色革命：异意识形态 + 高动乱，输出我方政体 ---------- */
  function colorRev(G, actor, target){
    if(!built(actor)) return {ok:false, msg:'先建情报机构'};
    if((actor.intel||0) < 12 || (actor.treasury||0) < 15) return {ok:false, msg:'需情报点12+国库15'};
    if(typeof IDEO === 'undefined') return {ok:false, msg:'意识形态模块缺失'};
    if(IDEO.of(actor) === IDEO.of(target)) return {ok:false, msg:'同意识形态，无需输出'};
    if((target.unrest||0) < 50) return {ok:false, msg:'对方动乱不足50，颜色革命没有土壤'};
    actor.intel -= 12; actor.treasury -= 15;
    const ideo = IDEO.of(actor);
    IDEO.flip(target, ideo);
    target.unrest = CL(target.unrest-20); target.stab = CL(target.stab-5);
    return {ok:true, msg:'颜色革命成功：'+target.name+' 倒向「'+IDEO.LIST[ideo].n+'」'};
  }

  /* ---------- 反间谍：付费抓敌特，抓获得赔偿/情报；扑空则关系恶化 ---------- */
  function counterSpy(G, actor){
    if(!built(actor)) return {ok:false, msg:'先建情报机构'};
    if((actor.intel||0) < 4) return {ok:false, msg:'需情报点4'};
    actor.intel -= 4;
    const spy = G.spyOnPlayer;
    if(spy){
      const f = find(G, spy.from);
      const caught = Math.random() < 0.65;
      delete G.spyOnPlayer;
      if(caught){
        actor.treasury += 15; actor.intel += 5;
        if(typeof DIPLO !== 'undefined' && f) DIPLO.add(G, actor.id, f.id, -10);
        return {ok:true, msg:'抓获 '+(f?f.name:spy.from)+' 派遣的间谍：没收资产15国库、情报+5'};
      }
      if(typeof DIPLO !== 'undefined' && f) DIPLO.add(G, actor.id, f.id, -15);
      actor.unrest = CL(actor.unrest+3);
      return {ok:false, msg:'反间谍扑空，'+(f?f.name:'对方')+'间谍逃脱，关系恶化、动乱+3'};
    }
    const caught = Math.random() < 0.6;
    if(caught){
      actor.treasury += 12; actor.intel += 5;
      return {ok:true, msg:'抓获敌方间谍：获赔偿 12 国库、情报点 +5'};
    }
    return {ok:false, msg:'扑空，对方间谍转移了线眼'};
  }

  /* ---------- 年度结算：年产情报、破坏倒计时、AI 派谍 ---------- */
  function step(G){
    G.countries.forEach(function(c){
      if(!c.alive) return;
      annual(G, c);
      if(c.sabotage){
        c.sabotage.years -= 1;
        if(c.sabotage.years <= 0){
          if(typeof NODEGRAPH !== 'undefined'){
            NODEGRAPH.ensure(G, c);
            const n = c.nodes.find(x=>x.key===c.sabotage.key);
            if(n) n.y.ind = (n.y.ind||0)+2;
          }
          delete c.sabotage;
        }
      }
    });
    /* M65 AI 主动派间谍潜入玩家：12%/年，反间谍网应对 */
    const p = G.countries[0];
    if(p && p.alive && built(p) && !G.spyOnPlayer && Math.random() < 0.12){
      const foes = G.countries.filter(c=>c.alive && c!==p);
      const f = foes[Math.floor(Math.random()*foes.length)];
      if(f) G.spyOnPlayer = {from:f.id, turns:2};
    }
  }

  return {built, build, stealTech, incite, sabotage, bribeVassal, colorRev, counterSpy, step};
})();
