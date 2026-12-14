/* ============================================================
   M74 联合国：安理会五常投票与一票否决 / 真断供 / 条约与退群
   依赖全局：DIPLO / ERA / addLog（均守卫）。
   ============================================================ */
const UN = (function(){

  /* 安理会五大常任理事国 */
  const P5 = ['United States of America','China','Russia','United Kingdom','France'];
  const TREATY_NAME = {nap:'互不侵犯条约', trade:'贸易互惠条约', npt:'核不扩散条约'};

  function find(G,id){ return G.countries.find(function(c){ return c.id===id; }); }
  function isP5(id){ return P5.indexOf(id) >= 0; }
  function treatyKey(a,b){ return [a,b].sort().join('-'); }

  function init(G){
    G.unMembers = G.countries.filter(function(c){ return c.alive; }).map(function(c){ return c.id; });
    G.treaties = G.treaties || {};
    G.unPending = null;
    G.unMember = true;
  }

  function getTreaty(G,a,b){ return G.treaties[treatyKey(a,b)] || null; }

  /* ---------- 提案投票：五常一票否决，全体活国简单多数 ---------- */
  function proposeSanction(G, targetId, proposerId, lobbyP5){
    const proposer = find(G,proposerId), target = find(G,targetId);
    if(!proposer || !target || !target.alive) return {ok:false, msg:'目标不在或已崩溃'};
    if(target.sanctioned) return {ok:false, msg:'目标已在制裁中'};
    if(G.unMember===false && proposerId===G.countries[0].id) return {ok:false, msg:'你已退出联合国，无法提案'};

    /* 五常逐一投票：任何常任理事国投反对即一票否决；已收买的票放行 */
    G.boughtVotes = G.boughtVotes || {};
    let vetoer = null;
    P5.forEach(function(pid){
      if(pid===proposerId) return;
      if(lobbyP5 && pid===lobbyP5) return;
      if(G.boughtVotes[pid]===proposerId) return; /* 20国库买通，投赞成 */
      const rel = (typeof DIPLO!=='undefined') ? DIPLO.get(G,pid,targetId) : 0;
      /* M79 AI 买选票：AI 五常作为提案方，花20国库拉拢一名摇摆（轻度敌对）五常放行 */
      if(proposer.ai && (proposer.treasury||0)>=20 && rel<0 && rel>-40 && Math.random()<0.35){
        proposer.treasury -= 20;
        G.boughtVotes[pid] = proposerId;
        if(typeof addLog==='function') addLog(G.year,'neutral','【选票交易】'+proposer.name+' 花20国库买通 '+pid+' 的赞成票。');
        return;
      }
      /* M79 AI 否决更果决：关系跌破 −10 即视为敌对，一票否决 */
      if(rel <= -10) vetoer = pid;
    });
    if(vetoer){
      const v = find(G,vetoer);
      return {ok:false, vetoed:true, msg:'安理会常任理事国 '+(v?v.name:vetoer)+' 一票否决，提案流产'};
    }

    /* 全体活国简单多数 */
    let yes = 0, total = 0;
    G.countries.forEach(function(o){
      if(!o.alive || o.id===targetId) return;
      total++;
      const rel = (typeof DIPLO!=='undefined') ? DIPLO.get(G,o.id,targetId) : 0;
      if(rel > -20) yes++;
    });
    if(yes <= total/2) return {ok:false, msg:'赞成票不足半数，提案未通过'};

    /* 通过：真断供。作废一切涉目标贸易协议，关系普降 */
    target.sanctioned = true;
    if(typeof chronicleInc==='function'){
      if(targetId===G.countries[0].id) chronicleInc(G,'sanctionsHit');
      if(proposerId===G.countries[0].id) chronicleInc(G,'sanctionsLed');
    }
    if(G.trade) Object.keys(G.trade).forEach(function(k){
      const r = G.trade[k];
      if(r.buyer===targetId || r.seller===targetId) delete G.trade[k];
    });
    G.countries.forEach(function(o){
      if(o.alive && o.id!==targetId && typeof DIPLO!=='undefined') DIPLO.add(G,o.id,targetId,-25);
    });
    proposer.globalPrestige = Math.min(100, (proposer.globalPrestige==null?50:proposer.globalPrestige)+4);
    if(typeof raiseAlert==='function') raiseAlert(G,'联合国决议通过',proposer.name+' 牵头制裁 '+target.name+'，全球断供，黑市三倍价硬买。');
    if(typeof addLog==='function') addLog(G.year,'good','【联合国】'+proposer.name+' 牵头制裁 '+target.name+'，全球断供！');
    return {ok:true, msg:'制裁通过：'+target.name+' 被全球断供，黑市三倍价硬买'};
  }

  /* ---------- AI 五常高声望主动提案针对玩家，挂待决给玩家否决窗口 ---------- */
  function aiPropose(G){
    if(G.unPending) return;
    const p = G.countries[0];
    if(!p || !p.alive || p.sanctioned) return;
    G.countries.forEach(function(a){
      if(!a.alive || !a.ai || a.id===p.id || !isP5(a.id)) return;
      const prest = a.globalPrestige==null ? 50 : a.globalPrestige;
      if(prest < 60) return;
      const rel = (typeof DIPLO!=='undefined') ? DIPLO.get(G,a.id,p.id) : 0;
      if(rel > -30) return;
      /* M75 利益评估：跟玩家有贸易往来的五常不陪绑，制裁会砸自己 GDP */
      let trades = false;
      if(G.trade) Object.keys(G.trade).forEach(function(k){
        const r = G.trade[k];
        if((r.buyer===a.id && r.seller===p.id) || (r.seller===a.id && r.buyer===p.id)) trades = true;
      });
      if(trades) return;
      if(Math.random() > 0.25) return;
      G.unPending = {proposer:a.id, target:p.id};
    });
  }

  /* 玩家行使否决权（仅五常），声望 −20 */
  function vetoPending(G){
    const p = G.countries[0];
    if(!G.unPending) return {ok:false, msg:'没有待决提案'};
    if(!isP5(p.id)) return {ok:false, msg:'你不是安理会常任理事国，没有否决权'};
    G.unPending = null;
    p.globalPrestige = Math.max(0, (p.globalPrestige==null?50:p.globalPrestige)-20);
    if(typeof chronicleInc==='function') chronicleInc(G,'vetoes');
    if(typeof addLog==='function') addLog(G.year,'bad','【一票否决】你行使否决权拦下提案，列国侧目，声望 −20。');
    return {ok:true, msg:'你行使一票否决权，提案流产（声望 −20）'};
  }

  /* 放弃否决窗口，交大会表决 */
  function dismissPending(G){
    const q = G.unPending;
    if(!q) return {ok:false, msg:'没有待决提案'};
    G.unPending = null;
    return proposeSanction(G, q.target, q.proposer);
  }

  /* ---------- 条约：互不侵犯 / 贸易互惠 / 核不扩散 ---------- */
  function signTreaty(G,aId,bId,type){
    const a = find(G,aId), b = find(G,bId);
    if(!a || !b || !b.alive) return {ok:false, msg:'对象不在或已崩溃'};
    if(type==='npt' && !(typeof ERA!=='undefined' && ERA.ofYear(G.year)>=3))
      return {ok:false, msg:'核不扩散条约要到 2020s 才谈得拢'};
    const k = treatyKey(aId,bId);
    G.treaties[k] = {type:type, a:aId, b:bId, since:G.year};
    if(typeof DIPLO!=='undefined') DIPLO.add(G,aId,bId,15);
    return {ok:true, msg:TREATY_NAME[type]+' 签订，关系 +15'};
  }

  /* 撕毁条约：声望 −20，紧张度 +15 */
  function breach(G,aId,bId){
    const k = treatyKey(aId,bId), t = G.treaties[k];
    if(!t) return;
    delete G.treaties[k];
    const a = find(G,aId);
    if(a) a.globalPrestige = Math.max(0, (a.globalPrestige==null?50:a.globalPrestige)-20);
    G.worldTension = Math.min(100, (G.worldTension||0)+15);
    if(typeof addLog==='function') addLog(G.year,'bad','【撕毁条约】'+(a?a.name:aId)+' 背信弃义，国际声誉大跌，世界紧张度 +15！');
  }

  /* 退群：不再受制裁约束，声望清零 */
  function leave(G){
    const p = G.countries[0];
    G.unMember = false;
    p.globalPrestige = 0;
    p.sanctioned = false;
    if(typeof chronicleInc==='function'){ G._chronicle = G._chronicle || {}; G._chronicle.leftUN = true; }
    if(typeof addLog==='function') addLog(G.year,'bad','你退出联合国：不再受制裁约束，但声望清零，列国侧目。');
    return {ok:true, msg:'退出联合国：豁免制裁，声望清零'};
  }

  /* ---------- M75 买选票：20 国库买通一名五常投赞成 ---------- */
  function buyVote(G, buyerId, p5Id){
    const buyer = find(G,buyerId), p5 = find(G,p5Id);
    if(!buyer || !p5) return {ok:false, msg:'国家不在'};
    if(!isP5(p5Id)) return {ok:false, msg:'只有五常的票可买'};
    if(p5Id===buyerId) return {ok:false, msg:'自己的票不用买'};
    if((buyer.treasury||0) < 20) return {ok:false, msg:'需 20 国库买通 '+p5.name};
    buyer.treasury -= 20;
    G.boughtVotes = G.boughtVotes || {};
    G.boughtVotes[p5Id] = buyerId;
    if(typeof addLog==='function') addLog(G.year,'neutral','【选票交易】'+buyer.name+' 花 20 国库买通 '+p5.name+' 的赞成票。');
    return {ok:true, msg:'买通 '+p5.name+' 的赞成票（国库−20）'};
  }

  /* ---------- M75 重返联合国：30PC+40国库，安理会多数放行 ---------- */
  function rejoin(G){
    const p = G.countries[0];
    if(G.unMember !== false) return {ok:false, msg:'你本就是联合国成员'};
    if((p.politicalCapital||0) < 30) return {ok:false, msg:'重返需 30 政治资本'};
    if((p.treasury||0) < 40) return {ok:false, msg:'重返需 40 国库'};
    let yes = 0;
    P5.forEach(function(pid){
      if(pid===p.id) return;
      const rel = (typeof DIPLO!=='undefined') ? DIPLO.get(G,pid,p.id) : 0;
      if(rel > -20) yes++;
    });
    if(yes < 3) return {ok:false, msg:'安理会多数常任理事国反对，重返申请被驳回'};
    p.politicalCapital -= 30; p.treasury -= 40;
    G.unMember = true;
    p.globalPrestige = 30;
    if(typeof addLog==='function') addLog(G.year,'good','你缴清会费重返联合国，声望回到 30。');
    return {ok:true, msg:'重返联合国（PC−30，国库−40，声望=30）'};
  }

  /* ---------- M75 核按钮：绝境扔核弹 ---------- */
  function nukeStrike(G, targetId){
    const p = G.countries[0], t = find(G,targetId);
    if(!t || !t.alive) return {ok:false, msg:'目标不在'};
    if(!(p.nukes > 0)) return {ok:false, msg:'你没有核弹库存'};
    if(!(G.war && (G.war[[p.id,t.id].sort().join('|')] || G.war[[p.id,t.id].sort().join('-')])))
      return {ok:false, msg:'核打击只能对准交战中的敌人'};
    p.nukes -= 1;
    p.nukesUsed = true;
    G.nuclearWinter = true;
    if(typeof chronicleInc==='function') chronicleInc(G,'nukeCount');
    t.mil = Math.floor(t.mil*0.5);
    t.gdp = t.gdp*0.7;
    p.globalPrestige = 0;
    G.worldTension = 100;
    G.countries.forEach(function(c){ if(c.alive) c.unrest = Math.min(100, (c.unrest||0)+10); });
    if(typeof raiseAlert==='function') raiseAlert(G,'☢ 核按钮按下','你对 '+t.name+' 扔下核弹：军力减半、GDP −30%，全球动乱飙升，声望归零，全人类进入倒计时。');
    if(typeof addLog==='function') addLog(G.year,'bad','☢ 你按下核按钮！'+t.name+' 军力减半、GDP −30%，全球动乱飙升，你的声望归零，全人类进入倒计时。');
    return {ok:true, msg:'核打击落地：'+t.name+' 军力 −50%、GDP −30%，声望归零，紧张度拉满'};
  }

  /* ---------- M75 被制裁反制：对外妥协 / 疯狂爆兵 ---------- */
  function compromise(G){
    const p = G.countries[0];
    if(!p.sanctioned) return {ok:false, msg:'你没被制裁'};
    if((p.treasury||0) < 25) return {ok:false, msg:'妥协需 25 国库赔款'};
    p.treasury -= 25;
    p.sanctioned = false;
    p.globalPrestige = Math.max(0, (p.globalPrestige==null?50:p.globalPrestige)-10);
    G.countries.forEach(function(o){ if(o.alive && o.id!==p.id && typeof DIPLO!=='undefined') DIPLO.add(G,o.id,p.id,10); });
    if(typeof addLog==='function') addLog(G.year,'neutral','【对外妥协】你割地赔款换解除制裁，声望 −10，列国关系回暖。');
    return {ok:true, msg:'对外妥协：赔款 25 库换解除制裁（声望−10）'};
  }
  function militarize(G){
    const p = G.countries[0];
    if(!p.sanctioned) return {ok:false, msg:'你没被制裁，无须战时体制'};
    p.mil = Math.min(100, (p.mil||0)+25);
    p.gdp = p.gdp*0.9;
    p.unrest = Math.min(100, (p.unrest||0)+10);
    p.legit = Math.max(0, (p.legit||0)-5);
    p.wartimeEconomy = true;
    if(typeof addLog==='function') addLog(G.year,'bad','【疯狂爆兵】全民配给制：军力 +25，GDP −10%，动乱 +10，合法性 −5。');
    return {ok:true, msg:'战时配给：军力 +25，GDP −10%，动乱 +10'};
  }

  /* ---------- M75 NPT 违约：无核签约国偷核，五常联合记恨 ---------- */
  function nptViolation(G, c){
    c.proliferator = true;
    P5.forEach(function(pid){
      if(pid===c.id) return;
      if(typeof DIPLO!=='undefined') DIPLO.add(G,pid,c.id,-80);
    });
    G.worldTension = Math.min(100, (G.worldTension||0)+20);
    if(typeof addLog==='function') addLog(G.year,'bad','【核扩散】'+c.name+' 违反 NPT 偷研核武，五常震怒，关系 −80，紧张度 +20！');
  }


  /* ---------- M79 AI 撤裁：跟玩家有贸易或关系转暖的五常，评估自损后牵头解除 ---------- */
  function aiLiftSanction(G){
    const p = G.countries[0];
    if(!p || !p.alive || !p.sanctioned) return;
    const backer = G.countries.find(function(a){
      return a.alive && a.ai && isP5(a.id) && a.id!==p.id;
    });
    if(!backer) return;
    let trades = false;
    if(G.trade) Object.keys(G.trade).forEach(function(k){
      const r = G.trade[k];
      if((r.buyer===backer.id && r.seller===p.id) || (r.seller===backer.id && r.buyer===p.id)) trades = true;
    });
    const rel = (typeof DIPLO!=='undefined') ? DIPLO.get(G,backer.id,p.id) : 0;
    if(!trades && rel <= -30) return;
    if(Math.random() > 0.15) return;
    p.sanctioned = false;
    if(typeof DIPLO!=='undefined') DIPLO.add(G,backer.id,p.id,15);
    if(typeof addLog==='function') addLog(G.year,'good','【制裁解除】'+backer.name+' 评估断供自损，牵头在安理会撤销对 '+p.name+' 的制裁。');
  }

  function step(G){
    aiPropose(G);
    aiLiftSanction(G);
    /* M75 贸易互惠条约：双方年 GDP +10% 增速 */
    if(G.treaties) Object.keys(G.treaties).forEach(function(k){
      const t = G.treaties[k];
      if(t.type!=='trade') return;
      const a = find(G,t.a), b = find(G,t.b);
      if(a && a.alive) a.gdp *= 1.1;
      if(b && b.alive) b.gdp *= 1.1;
    });
  }

  return { P5, init, isP5, getTreaty, proposeSanction, vetoPending, dismissPending, aiLiftSanction,
           signTreaty, breach, leave, buyVote, rejoin, nukeStrike, compromise,
           militarize, nptViolation, step, TREATY_NAME };
})();
