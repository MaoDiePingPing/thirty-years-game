/* ============================================================
   M67 全球危机链：海峡能源危机 / 全面战争警告 / 强制站队
   ============================================================ */
const GLOBAL = (function(){

  var CL = (typeof clamp === 'function') ? clamp
        : function(v,a,b){ a=(a==null?0:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };

  function find(G,id){ return G.countries.find(function(c){ return c.id===id; }); }

  /* 强制站队：choice = 'join'（选边，向我方阵营靠拢）/ 'neutral'（中立） */
  function stance(G, choice){
    const p = G.countries[0];
    if(!G.globalAlert) return {ok:false, msg:'当前没有全球危机需要站队'};
    if(choice === 'join'){
      const myBloc = G.bloc && G.bloc[p.id];
      G.countries.forEach(function(o){
        if(!o.alive || o.id===p.id) return;
        if(G.bloc && G.bloc[o.id]===myBloc && typeof DIPLO!=='undefined') DIPLO.add(G,p.id,o.id,15);
      });
      G.stance = 'join';
      delete G.globalAlert;
      return {ok:true, msg:'宣布选边站队：同阵营国家好感 +15，危机缓和'};
    }
    /* 中立：两边都不落好，关系小降 */
    G.countries.forEach(function(o){
      if(!o.alive || o.id===p.id) return;
      if(typeof DIPLO!=='undefined') DIPLO.add(G,p.id,o.id,-5);
    });
    G.stance = 'neutral';
    delete G.globalAlert;
    return {ok:true, msg:'宣布中立：各方关系 −5，危机勉强压住'};
  }

  function step(G){
    /* 海峡危机：任一海上封锁存在，全球能源库存 −3，只触发一次 */
    if(G.blockade && Object.keys(G.blockade).length && !G._straitFired){
      G._straitFired = true;
      G.countries.forEach(function(c){
        if(c.alive && typeof RES !== 'undefined') RES.stock(c).energy = Math.max(0, RES.stock(c).energy - 3);
      });
      if(typeof addLog === 'function') addLog(G.year,'bad','【海峡危机】关键航道被封锁，全球能源供应骤然收紧，各国库存下调。');
    }

    /* 全面战争警告：异阵营两国交战且战线深入 60+，拉响警报，10 回合内必须站队 */
    if(!G.globalAlert && G.war){
      Object.keys(G.war).forEach(function(k){
        const w = G.war[k];
        const ba = G.bloc && G.bloc[w.a], bb = G.bloc && G.bloc[w.b];
        if(ba && bb && ba!==bb && Math.abs(w.front||0) > 60){
          G.globalAlert = {turns:10};
          if(typeof raiseAlert==='function') raiseAlert(G,'🚨 世界大战逼近','两大阵营血战到底，全球滑向世界大战，10 年内必须站队，选错引爆全球战火。');
          if(typeof addLog === 'function') addLog(G.year,'bad','【全面战争警告】两大阵营在' + (find(G,w.b)||{name:'某国'}).name + ' 血战到底，全球滑向世界大战！必须在 10 年内站队。');
        }
      });
    }
    if(G.globalAlert && G.globalAlert.turns < 10) G.globalAlert.turns -= 1;
    /* M68 达摩克利斯之剑：倒计时归零不选边 → 国内反战叛变 + 全球孤立 */
    if(G.globalAlert && G.globalAlert.turns <= 0){
      const p = G.countries[0];
      delete G.globalAlert;
      if(p && p.alive){
        p.unrest = CL((p.unrest||0)+50);
        p.stab = CL((p.stab||0)-20);
        p.legit = CL((p.legit||0)-15);
        G.countries.forEach(function(o){
          if(o.id!==p.id && o.alive && typeof DIPLO!=='undefined') DIPLO.add(G,p.id,o.id,-30);
        });
        if(typeof addLog==='function') addLog(G.year,'bad','【全面战争警告】拒绝选边：国内反战大爆发，动乱 +50、稳定 −20，全球各国关系 −30！');
      }
    }
  }

  return { stance, step };
})();
