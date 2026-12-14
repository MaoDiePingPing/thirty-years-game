/* ============================================================
   三十年 · M77 内战与分裂系统
   —— 政变成功或动乱爆表：国家一分为二，玩家守残部，叛军割据。
   —— 打赢内战合法性暴增；打输彻底 Game Over（alive=false）。
   依赖全局：G / clamp / addLog；WAR（可选，借盟友军力）。
   ============================================================ */
const CIVIL = (function(){

  var CL = (typeof clamp === 'function') ? clamp
         : function(v,a,b){ a=(a===undefined?0:a); b=(b===undefined?100:b);
                            return Math.max(a, Math.min(b, v)); };

  function player(G){ return G.countries[0]; }

  /* ---------- 发动内战：玩家保留首都残部，叛军拿另一半 ---------- */
  function start(G, cause){
    var p = player(G);
    if(G.civilWar && G.civilWar.active) return {ok:false, msg:'内战已经在打'};
    if(!p || !p.alive) return {ok:false, msg:'玩家已不存在'};
    G.civilWar = {
      active:true, year:G.year, years:0, winStreak:0, loseStreak:0,
      cause: cause || '政变',
      rebel:{ name:'叛乱军',
               mil: Math.max(10, p.mil*0.6),
               gdp: Math.max(10, p.gdp*0.4),
               ind: Math.max(5, p.ind*0.4),
               ext:0 }
    };
    /* 分裂：玩家只留下六成军力、六成经济盘子 */
    p.mil  = CL(p.mil*0.6, 0, 100);
    p.gdp *= 0.6;
    p.ind  = CL(p.ind*0.6, 0, 100);
    p.unrest = CL(p.unrest - 20);
    p.legit  = CL(p.legit + 5);
    if(typeof addLog === 'function') addLog(G.year,'bad',
      '【内战】'+(cause||'政变')+'引爆分裂！叛军割据半壁江山，你只守住首都与几个工业区。内战爆发！');
    return {ok:true, msg:'国家分裂，内战开始：你守残部，叛军割据半壁'};
  }

  /* ---------- 玩家花钱拉盟友镇压：20 库换军力 +8、叛军士气受挫 ---------- */
  function support(G){
    var cw = G.civilWar;
    if(!cw || !cw.active) return {ok:false, msg:'当前没有内战'};
    var p = player(G);
    if((p.treasury||0) < 20) return {ok:false, msg:'镇压外援需 20 国库'};
    p.treasury -= 20;
    p.mil = CL(p.mil + 8, 0, 100);
    cw.rebel.mil = Math.max(5, cw.rebel.mil - 4);
    if(typeof addLog === 'function') addLog(G.year,'good',
      '【内战外交】你砸 20 国库拉来盟国志愿军，我方军力 +8，叛军攻势受挫。');
    return {ok:true, msg:'盟国志愿军入场：军力 +8，叛军 −4'};
  }

  /* ---------- 年度结算：双方算账，连胜两回合定胜负 ---------- */
  function step(G){
    var p = player(G);
    if(!p || !p.alive) return;

    /* 未开打：动乱爆表且合法性见底，自发引爆内战 */
    if(!G.civilWar || !G.civilWar.active){
      if(!p.ai && p.unrest >= 90 && p.legit <= 15) start(G,'内乱失控');
      return;
    }

    var cw = G.civilWar, r = cw.rebel;
    cw.years++;

    /* 双方战力：军力为主，经济盘子折算 */
    var ally = (typeof WAR!=='undefined' && WAR.allyMil) ? WAR.allyMil(G, p.id) : 0;
    var fp = p.mil + p.gdp*0.2 + ally*0.5;
    /* 叛军外部干涉：每年有概率被敌对大国撑腰，军力 +5 */
    if(Math.random() < 0.3){
      r.mil += 5; r.ext += 5;
      if(typeof addLog === 'function') addLog(G.year,'bad','【内战】外部势力向叛军输送军火，叛军 +5 军力。');
    }
    var fr = r.mil + r.gdp*0.2;

    var ratio = fp / Math.max(1, fr);
    if(ratio > 1.6){ cw.winStreak++; cw.loseStreak = 0; }
    else if(ratio < 1/1.6){ cw.loseStreak++; cw.winStreak = 0; }
    else { cw.winStreak = 0; cw.loseStreak = 0; }

    /* 内战消耗：双方年年放血 */
    p.mil = CL(p.mil - 2, 0, 100);
    p.unrest = CL(p.unrest + 2);
    r.mil = Math.max(3, r.mil - 1);

    if(cw.winStreak >= 2 || fr < 5){
      /* 打赢：合法性暴增，叛军放下武器 */
      p.legit = CL(70);
      p.marksLog = p.marksLog || [];
      p.marksLog.push(G.year + ' 平定内战，合法性重建');
      G.civilWar = null;
      if(typeof addLog === 'function') addLog(G.year,'good',
        '【内战结束】你击溃叛军，山河一统！合法性暴增，举国归附。');
      return {ok:true, result:'win'};
    }
    if(cw.loseStreak >= 2){
      /* 打输：彻底 Game Over */
      p.alive = false;
      p.defeated = true;
      p.cause = '内战失败';
      G.civilWar = null;
      if(typeof addLog === 'function') addLog(G.year,'bad',
        '【内战结束】叛军攻破首都，政权覆亡。你输掉了这场内战。');
      return {ok:false, result:'lose'};
    }
    return {ok:true, result:'ongoing', ratio:Math.round(ratio*100)/100};
  }

  function info(G){
    if(!G.civilWar || !G.civilWar.active) return null;
    var p = player(G), r = G.civilWar.rebel;
    var ally = (typeof WAR!=='undefined' && WAR.allyMil) ? WAR.allyMil(G, p.id) : 0;
    return {active:true, years:G.civilWar.years, cause:G.civilWar.cause,
      playerMil:Math.round(p.mil), playerGdp:Math.round(p.gdp),
      rebelMil:Math.round(r.mil), rebelGdp:Math.round(r.gdp), rebelExt:r.ext,
      ally:Math.round(ally)};
  }

  return {start:start, step:step, support:support, info:info};
})();
