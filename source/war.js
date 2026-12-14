/* ============================================================
   三十年 · 战争系统（数据层与核心逻辑）
   —— 复用 DIPLO 的关系/战争状态与 FACTIONS 的派系对象，不另起炉灶。
   —— 战争是持续 2~5 年的状态，不是一次掷骰子。
   依赖全局：G / clamp / addLog（必有）；DIPLO / FACTIONS（可选守卫）。
   ============================================================ */
const WAR = (function(){

  /* 本地安全别名：clamp 未加载时也能跑（不改变其语义） */
  var CL = (typeof clamp === 'function') ? clamp
         : function(v,a,b){ a=(a===undefined?0:a); b=(b===undefined?100:b);
                            return Math.max(a, Math.min(b, v)); };
  var R  = function(a,b){ return a + Math.random()*(b-a); };
  var RN = function(v){ return Math.round(v); };

  function key(a,b){ return [a,b].sort().join('|'); }
  function find(G,id){ return G.countries.find(function(c){ return c.id===id; }); }
  function alive(c){ return !!(c && c.alive); }
  function dpl(){ return (typeof DIPLO !== 'undefined') ? DIPLO : null; }

  /* ---------- 1. 练兵行动：供 UI 直接渲染按钮（格式同 ACTIONS） ---------- */
  var DRILL_ACTIONS = [
    {id:'drill',  n:'常规练兵', cost:8,  ap:1, ef:'军力+5，稳定−1'},
    {id:'equip',  n:'提质换装', cost:15, ap:1, ef:'军力+7，科技+2，债务+4'},
    {id:'mobil',  n:'军工动员', cost:12, ap:1, ef:'军力+6，工业+3，动乱+3，合法性−1'},
    {id:'logist', n:'后勤建设', cost:10, ap:1, ef:'军力+3，稳定+1，战时国库消耗降低'},
    {id:'intel',  n:'情报渗透', cost:9,  ap:1, ef:'军力+2，战况判定加成，外交关系略降'}
  ];

  /* ---------- 派系微调：直接改对象（FACTIONS 的 REACT 表无 drill 项） ---------- */
  function bump(c, id, dp, dm){
    if(!c || !c.factions || !c.factions[id]) return;
    var f = c.factions[id], p = dp;
    if(p>0)      p *= (1 - f.power/120);        // 越强越难再涨
    else if(p<0) p *= (0.3 + f.power/140);      // 越弱越难再跌
    f.power = CL(f.power + p, 0, 100);
    f.mood  = CL(f.mood + dm, -100, 100);
  }

  /* ---------- 练兵执行（玩家与 AI 共用；c 省略时取玩家） ---------- */
  function applyDrill(G, id, c){
    c = c || G.countries[0];
    var d = DRILL_ACTIONS.find(function(x){ return x.id===id; });
    if(!d) return {ok:false, msg:'未知练兵行动'};
    if(!alive(c)) return {ok:false, msg:'国家已崩溃'};

    var scale = Math.max(0.6, c.gdp/80);        // 与 engine.applyAction 同尺度
    var need  = Math.round(d.cost*scale);
    if(need > c.treasury) return {ok:false, msg:'国库不足（需 '+need+'）'};

    var isPlayer = (c === G.countries[0] && !c.ai);
    if(isPlayer){
      if(G.ap <= 0) return {ok:false, msg:'本年行动点已用完'};
      G.ap--;
      G.picked.push(d.n);
    }
    c.treasury -= need;

    switch(id){
      case 'drill':
        c.mil = CL(c.mil + 5*(1-c.mil/100)); c.stab = CL(c.stab-1); break;
      case 'equip':
        c.mil = CL(c.mil + 7*(1-c.mil/100)); c.tech = CL(c.tech+2); c.debt += 4; break;
      case 'mobil':
        c.mil = CL(c.mil + 6*(1-c.mil/100)); c.ind = CL(c.ind+3);
        c.unrest = CL(c.unrest+3); c.legit = CL(c.legit-1); break;
      case 'logist':
        c.mil = CL(c.mil+3); c.stab = CL(c.stab+1);
        c.warLog = (c.warLog||0)+1;             // 减少战时国库消耗
        break;
      case 'intel':
        c.mil = CL(c.mil+2); c.warIntel = (c.warIntel||0)+1;  // 增强战况判定
        if(dpl()) G.countries.forEach(function(o){
          if(o!==c && o.alive) DIPLO.add(G, c.id, o.id, -1);
        });
        break;
    }

    // 军部坐大、旧官僚随势，知识界与乡土不安
    bump(c,'army',6,8); bump(c,'old',2,2);
    bump(c,'intel',-1,-3); bump(c,'labor',-1,-2); bump(c,'rural',-1,-2);
    return {ok:true, msg:d.n+'：'+d.ef};
  }

  /* ---------- M57 宣战理由（CB）库：开战前先选目标，分数需求不同 ---------- */
  var CB_LIST = [
    {id:'border',   n:'索取边境要塞', cost:40, desc:'割让纵深节点与要塞，战绩要求不高'},
    {id:'industry', n:'掠夺工业',     cost:55, desc:'割让工业产能，顺带一笔赔款'},
    {id:'repar',    n:'索取赔款',     cost:30, desc:'只要现金赔款，不动领土'},
    {id:'vassal',   n:'附庸敌国',     cost:100, desc:'把对方变成附庸，需要满分战绩'}
  ];
  function cbById(id){ return CB_LIST.find(function(x){ return x.id===id; }) || CB_LIST[0]; }

  /* M59 复仇 CB：旧怨在身才能用，不计 PC、国内动乱 −6，开战进入战争狂热 */
  var REVENGE_CB = {id:'revenge', n:'雪耻复仇', cost:0, desc:'讨还旧债：同仇敌忾，动乱 −6，不占战绩分'};
  function hasGrudge(G, aId, bId){
    var a = find(G,aId);
    return !!(a && a.grudgeVs === bId);
  }

  /* ---------- 2. 开战条件检查 ---------- */
  function canDeclare(G, a, b, opts){
    opts = opts || {};
    var A = (typeof a==='string') ? find(G,a) : a;
    var B = (typeof b==='string') ? find(G,b) : b;
    if(!alive(A) || !alive(B)) return {ok:false, why:'对象不存在或已崩溃'};
    if(A.id === B.id)          return {ok:false, why:'不能对自己宣战'};

    G.war = G.war || {};
    var d = dpl();
    if((d && d.atWar(G,A.id,B.id)) || G.war[key(A.id,B.id)])
      return {ok:false, why:'双方已在交战'};

    /* M53 阵营铁律：同属一个同盟（欧共体式），盟内不得相向用兵；
       M59 复仇 CB 例外：旧怨当前，阵营约束压不住血仇。 */
    if(!opts.skipBloc && d && typeof d.sameBloc === 'function' && d.sameBloc(G, A.id, B.id))
      return {ok:false, why:'同属一个阵营，盟内不得相向用兵'};

    /* M74 互不侵犯条约：签约国不得开战，强行撕毁另走 breaching 路径 */
    if(typeof UN!=='undefined' && UN.getTreaty(G,A.id,B.id) && UN.getTreaty(G,A.id,B.id).type==='nap')
      return {ok:false, why:'双方签有《互不侵犯条约》，不得开战（撕毁将招致国际声誉重罚）'};

    /* M75 核威慑：无核国对拥核国开战，蘑菇云等着，直接劝退 */
    if((B.nukes||0) > 0 && !(A.nukes||0) > 0)
      return {ok:false, why:'对方拥核而你无核，核威慑下不敢妄动'};

    /* M75 核威慑：无核国对拥核国开战，蘑菇云等着，直接劝退 */
    if((B.nukes||0) > 0 && !(A.nukes||0) > 0)
      return {ok:false, why:'对方拥核而你无核，核威慑下不敢妄动'};

    var r = d ? d.get(G,A.id,B.id) : 0;
    if(r > -40)           return {ok:false, why:'关系不够敌对（需 ≤ −40，当前 '+RN(r)+'）'};
    if(A.mil < 35)        return {ok:false, why:'军力不足（需 ≥ 35）'};
    if(A.stab < 25)       return {ok:false, why:'国内局势不稳，无力对外用兵'};
    if(A.treasury < 8)    return {ok:false, why:'国库空虚，无战争经费'};

    /* M42 跨海远征：不接壤时，己方须有港口，或盟友与目标接壤作跳板 */
    if(typeof GEO !== 'undefined' &&
       !GEO.adjacent(A.id, B.id) && !GEO.portBridge(G, A.id, B.id))
      return {ok:false, why:'跨海远征：己方无港口、盟友无接壤跳板，打不过去'};

    var mine = Object.keys(G.war).filter(function(k){
      var w = G.war[k]; return w.a===A.id || w.b===A.id;
    });
    if(mine.length >= 2)  return {ok:false, why:'已在两线作战，不宜再开战端'};
    return {ok:true, why:'可宣战'};
  }

  /* ---------- 3. 宣战：设置状态（复用 DIPLO）+ 派系反应 ---------- */
  function declare(G, aId, bId, casus){
    var cb = (casus && casus.id) ? casus : cbById((typeof casus==='string' ? casus : 'border'));
    var chk = canDeclare(G,aId,bId, {skipBloc: cb.id==='revenge'});
    if(!chk.ok) return {ok:false, msg:chk.why};

    var A = find(G,aId), B = find(G,bId), d = dpl();
    if(d && typeof d.declareWar==='function'){
      if(!d.declareWar(G,aId,bId)) return {ok:false, msg:'无法进入战争状态'};
    } else {
      G.war[key(aId,bId)] = {since:G.turn, a:aId, b:bId, years:0};
    }

    // 在 DIPLO 的战争记录上补充 WAR 字段（同一份状态，不另建对象）
    var w = G.war[key(aId,bId)];
    w.system='WAR'; w.t=0; w.front=0;
    /* M57 宣战理由：casus 可为字符串或 CB 对象；存类型供和平会议选条款 */
    w.casus = cb.n;
    w.casusType = cb.id;
    w.scoreA = 0; w.scoreB = 0;
    w.aDrain=0; w.bDrain=0; w.startYear=G.year;
    /* M59 战争狂热：带旧怨或雪耻复仇开战，双方战力 ×1.2，不得白色和平 */
    w.frenzy = (A.grudgeVs===B.id || B.grudgeVs===A.id || cb.id==='revenge');
    var revengeMine = (cb.id==='revenge' && A.grudgeVs===B.id);
    if(revengeMine){
      delete A.grudge; delete A.grudgeVs; delete A.grudgeStr;
      if(typeof addLog === 'function') addLog(G.year,'good','【复仇】'+A.name+' 举国同仇敌忾，向 '+B.name+' 讨还旧债！');
    }
    /* M30 战线节点：front>40 控纵深，>70 控腹地；+1=A 控，-1=B 控，0=拉锯 */
    w.nodeCtrl = {frontier:0, depth:0, heart:0};
    /* M33 拓扑图：开战时要塞对要塞拉一条前线边，节点战争只打接壤 */
    if(typeof NODEGRAPH !== 'undefined') NODEGRAPH.linkFrontier(G, aId, bId);

    /* M74 撕毁条约：贸易互惠/核不扩散条约被武力撕毁，声望 −20、紧张 +15 */
    if(typeof UN!=='undefined' && UN.getTreaty(G,aId,bId)) UN.breach(G,aId,bId);

    // 国内反应：军部坐大、反战派不满；被入侵方同仇敌忾
    bump(A,'army',6,9); bump(A,'intel',-2,-4); bump(A,'labor',-1,-4); bump(A,'rural',-1,-3);
    bump(B,'army',7,11); bump(B,'labor',-1,-3); bump(B,'rural',-1,-3);
    A.legit=CL(A.legit-1);  B.legit=CL(B.legit+2);
    A.unrest=CL(A.unrest+1); B.unrest=CL(B.unrest+1);
    if(revengeMine) A.unrest = CL(A.unrest - 7);   /* 同仇敌忾盖过开战动荡，净 −6 */

    addLog(G.year,'bad', A.name+' 以「'+w.casus+'」为由向 '+B.name+' 宣战。');
    /* M73 玩家主动宣战：声望 −8，世界紧张度 +8 */
    if(A.id===G.countries[0].id && typeof d!=='undefined' && d && d.prestigeBump) d.prestigeBump(G,'declare');
    if(A.id===G.countries[0].id && typeof chronicleInc==='function') chronicleInc(G,'warsDeclared');
    return {ok:true, msg:A.name+' 对 '+B.name+' 宣战（'+w.casus+'）'};
  }

  /* ---------- 4. 年度推进 ---------- */
  function score(c){
    return c.mil*0.5 + c.gdp*0.2 + c.tech*0.2 + c.stab*0.1
         + (c.warIntel||0)*2 + R(-12,12);     // 综合国力 + 随机扰动
  }

  /* M53 盟友参战：军事同盟 + 同阵营按三成军力入伙，敌人有盟友就会飙升 */
  function allyMil(G, sideId){
    var d = dpl();
    if(!d || typeof d.alliesOf !== 'function') return 0;
    return d.alliesOf(G, sideId).reduce(function(s,o){
      return s + (o.mil||0)*0.35;
    }, 0);
  }
  function allyNames(G, sideId){
    var d = dpl();
    if(!d || typeof d.alliesOf !== 'function') return [];
    return d.alliesOf(G, sideId).map(function(o){ return o.name; });
  }

  function applyCost(G, c, losing){
    var dr = (5 + c.mil*0.06) * Math.max(0.7, c.gdp/90); // 军费随体量放大
    dr *= (1 - Math.min(0.45, (c.warLog||0)*0.12));        // 后勤建设减耗
    if(losing) dr *= 1.15;
    c.treasury -= dr;
    if(c.treasury < 0){ c.debt += (-c.treasury)*1.1; c.treasury = 0; }
    c.gdp *= 0.984;
    c.stab   = CL(c.stab   - (losing ? 2.2 : 1.2));
    c.legit  = CL(c.legit  - (losing ? 1.4 : 0.4));
    c.unrest = CL(c.unrest + 1.2 + (losing ? 0.8 : 0));
    c.mil    = CL(c.mil - 1.6);               // 战斗损耗
    bump(c,'army',1.5,2); bump(c,'labor',-1.5,-1.5);
    return dr;
  }

  function spillover(G, aggressor, defender){
    if(!dpl()) return;
    // 与防守方亲近的第三国对侵略者不满（外交外溢）
    G.countries.filter(function(o){
      return o.alive && o.id!==aggressor.id && o.id!==defender.id &&
             DIPLO.get(G, o.id, defender.id) >= 30;
    }).slice(0,3).forEach(function(o){ DIPLO.add(G, aggressor.id, o.id, -2); });
  }

  function frontText(f){
    if(f >  30) return 'A 方深入';
    if(f < -30) return 'B 方深入';
    return '胶着';
  }

  /* AI 之间偶尔开战：世界不该只有玩家能动手。
     每年最多一起，且挑关系已经恶化的双方——不是随机开战。 */
  function maybeAIWar(G){
    if(Math.random() > 0.32) return;
    if(Object.keys(G.war||{}).length >= 2) return;
    var cands = G.countries.filter(function(c){
      return c && c.alive && c.ai && c.mil >= 38 && c.treasury >= 12;
    });
    if(!cands.length) return;
    var a = cands[Math.floor(Math.random()*cands.length)];
    var opts = G.countries.filter(function(b){
      if(!b.alive || b.id===a.id || b.ai===false) return false;
      var d = dpl();
      var rel = d ? d.get(G,a.id,b.id) : 0;
      return rel <= -18 && b.mil >= 25;
    });
    if(!opts.length) return;
    opts.sort(function(x,y){
      var d = dpl();
      return (d?d.get(G,a.id,x.id):0) - (d?d.get(G,a.id,y.id):0);
    });
    var b = opts[0];
    // 打玩家要给个预警，不能背后捅刀
    if(!b.ai && Math.random() > 0.35) return;
    declare(G, a.id, b.id, '边境摩擦升级');
  }

  /* M59 复仇火药桶：带 grudge 的国家每年积怨 +6，AI 积满 60 即向旧主宣战；
     玩家的怨由玩家自己讨，不替玩家动手。蓄怨过 100 仍打不动则怨结消散。 */
  function revengeStrikes(G){
    if(!G.countries) return;
    G.countries.forEach(function(en){
      if(!en || !en.alive || !en.grudgeVs) return;
      en.grudgeStr = (en.grudgeStr||0) + 6;
      if(!en.ai) return;
      var victim = find(G, en.grudgeVs);
      if(!victim || !victim.alive){ delete en.grudge; delete en.grudgeVs; delete en.grudgeStr; return; }
      if(G.war && G.war[key(en.id, victim.id)]) return;
      if(en.grudgeStr < 60) return;
      var r = declare(G, en.id, victim.id, REVENGE_CB);
      if(!r.ok && en.grudgeStr >= 100){ delete en.grudge; delete en.grudgeVs; delete en.grudgeStr; }
    });
  }

  function step(G){
    revengeStrikes(G);
    /* M61 厌战衰减：无战事之年每年 −8，不让全国永远在造反 */
    if(G.warExhaustion > 0 && !Object.keys(G.war||{}).length){
      G.warExhaustion = CL(G.warExhaustion - 8);
    }
    if(!G.war) return;
    maybeAIWar(G);
    Object.keys(G.war).forEach(function(k){
      var w = G.war[k];
      var A = find(G,w.a), B = find(G,w.b);
      if(!alive(A) || !alive(B)){ delete G.war[k]; return; }

      w.t = (w.t||0) + 1;
      w.years = w.t;                            // 与 DIPLO 记录保持同步

      // 战线推移：综合国力比值 + 随机扰动，bandwagon 但封顶 ±100
      /* M59 战争狂热：带怨开战双方战力 ×1.2，战至最后一人 */
      var fr = w.frenzy ? 1.2 : 1;
      var sA = (score(A) + allyMil(G, A.id)) * fr, sB = (score(B) + allyMil(G, B.id)) * fr;
      /* M58 科技代差：高一代 ×1.5 碾压，按 gap 线性叠加（gap2=×2.25），落后方挨打 */
      if(typeof TECH !== 'undefined'){
        var gapAB = TECH.gap(A, B);
        if(gapAB > 0) sA *= Math.pow(1.5, gapAB);
        else if(gapAB < 0) sB *= Math.pow(1.5, -gapAB);
      }
      /* M76 战术选择：玩家侧每年可切换一次，改写当年战力 */
      var pIsA = !A.ai;
      var P = pIsA ? A : B, E = pIsA ? B : A;
      if(w.tactic){
        var ps = pIsA ? sA : sB, pe = pIsA ? sB : sA;
        if(w.tactic === 'blitz'){ ps *= 1.5; }
        else if(w.tactic === 'attrition'){ ps *= 0.5; pe *= 0.5; }
        else if(w.tactic === 'guerrilla'){ ps *= 0.3; }
        sA = pIsA ? ps : pe; sB = pIsA ? pe : ps;
      }
      var adv = (sA - sB) / Math.max(1, sA, sB); // -1 ~ +1
      var prevFront = w.front || 0;
      w.front = CL((w.front||0) + adv*15 + R(-5,5), -100, 100);

      /* M76 焦土政策：撤退时毁掉自己控制的地块工业，敌方占领也得倒贴维稳 */
      if(w.tactic === 'scorch' && prevFront > w.front && w.front < (pIsA ? 5 : -5)){
        P.ind = CL(P.ind - 3, 0, 100);
        E.treasury = Math.max(0, (E.treasury||0) - 2);
        addLog(G.year,'neutral','【焦土】'+P.name+' 撤退时焚毁带不走的工厂，'+E.name+' 占了荒地还得倒贴维稳。');
      }

      /* M57 战争分数：战线推进给分，占纵深/腹地节点加分，年度小随机；
         玩家视角分数 = A 分 − B 分，够分才开得起和平会议要条款。 */
      var nodeBonus = (w.nodeCtrl && w.nodeCtrl.depth===1 ? 8 : 0) + (w.nodeCtrl && w.nodeCtrl.heart===1 ? 15 : 0);
      w.scoreA = (w.scoreA||0) + CL(adv*12,-15,15) + nodeBonus + R(-3,3);
      w.scoreB = (w.scoreB||0) - CL(adv*12,-15,15) + (nodeBonus? nodeBonus*0.5:0) + R(-3,3);

      /* M48 战时指挥：玩家在指挥面板下达的当年计划，一次性生效 */
      if(w.aPlan && !A.ai){
        if(w.aPlan === 'assault'){
          w.front = CL(w.front + 14, -100, 100);
          A.mil = CL(A.mil - 4);
          addLog(G.year,'bad','【指挥】集中强攻 '+B.name+' 要塞：炮火压上，我军伤亡不轻，战线前推。');
        } else if(w.aPlan === 'encircle'){
          w.front = CL(w.front + 8, -100, 100);
          B.mil = CL(B.mil - 3);
          addLog(G.year,'neutral','【指挥】分兵包抄 '+B.name+' 侧翼：合围收紧，对方后路被切。');
        }
        w.aPlan = null;
      }

      /* M89 兵牌年度阶段指令：推进/固守/包抄/撤退，复用战线与战损，不另起数值 */
      if(w.phase && !P.ai){
        if(w.phase === 'advance'){
          w.front = CL(w.front + 10, -100, 100);
          P.mil = CL(P.mil - 3);
          addLog(G.year,'neutral','【阶段】'+P.name+' 全线推进，战线前压，伤亡略增。');
        } else if(w.phase === 'hold'){
          w.front = CL(w.front - 4, -100, 100);
          P.stab = CL(P.stab + 1);
          addLog(G.year,'neutral','【阶段】'+P.name+' 固守防线，以逸待劳。');
        } else if(w.phase === 'flank'){
          w.front = CL(w.front + 6, -100, 100);
          E.mil = CL(E.mil - 2);
          addLog(G.year,'neutral','【阶段】'+P.name+' 分兵包抄侧翼，敌军后路收紧。');
        } else if(w.phase === 'retreat'){
          w.front = CL(w.front - 14, -100, 100);
          P.ind = CL(P.ind - 2, 0, 100);
          w.retreat = true;
          addLog(G.year,'bad','【阶段】'+P.name+' 交替掩护撤退，丢弃前沿物资。');
        }
        w.phase = null;
      }

      /* 战线越界战报：要塞失守 / 深入腹地，给玩家看得见的战况推送 */
      if(prevFront <= 30 && w.front > 30)
        addLog(G.year,'good','【战报】'+B.name+' 边境要塞失守，我军突入纵深。');
      if(prevFront >= -30 && w.front < -30)
        addLog(G.year,'bad','【战报】我方边境要塞失守，敌军突入纵深。');
      if(prevFront <= 70 && w.front > 70)
        addLog(G.year,'good','【战报】'+B.name+' 腹地告急，首都门户洞开。');
      if(prevFront >= -70 && w.front < -70)
        addLog(G.year,'bad','【战报】我方腹地告急，首都门户洞开。');

      /* M30 战线节点随战线归属：过 40 夺纵深，过 70 夺腹地；退回则交还 */
      w.nodeCtrl = w.nodeCtrl || {frontier:0, depth:0, heart:0};
      if(w.front > 40){ w.nodeCtrl.depth = 1; if(w.front > 70) w.nodeCtrl.heart = 1; }
      else if(w.front < -40){ w.nodeCtrl.depth = -1; if(w.front < -70) w.nodeCtrl.heart = -1; }
      else { w.nodeCtrl.depth = 0; w.nodeCtrl.heart = 0; }

      var aLose = w.front < 0, bLose = w.front > 0;
      w.aDrain += applyCost(G, A, aLose);
      w.bDrain += applyCost(G, B, bLose);

      /* M76 战术年效：闪电战双倍消耗战损 / 消耗战敌方+5厌战 / 游击战放血敌军 */
      if(w.tactic === 'blitz'){
        P.treasury = Math.max(0, (P.treasury||0) - 6);
        P.mil = CL(P.mil - 3, 0, 100);
        addLog(G.year,'neutral','【闪电战】装甲纵队全力突击：国库再耗 6，我军伤亡翻倍。');
      } else if(w.tactic === 'attrition'){
        G.warExhaustion = CL((G.warExhaustion||0) + 5, 0, 100);
        E.unrest = CL(E.unrest + 3, 0, 100);
        E.mil = CL(E.mil - 2, 0, 100);
        addLog(G.year,'neutral','【消耗战】绞肉机对峙：双方战力折半，敌方每年厌战 +5、动乱 +3。');
      } else if(w.tactic === 'guerrilla'){
        E.mil = CL(E.mil - 3, 0, 100);
        E.treasury = Math.max(0, (E.treasury||0) - 2);
        G.warExhaustion = CL((G.warExhaustion||0) + 10, 0, 100);
        addLog(G.year,'bad','【游击战】山地袭扰：敌军每年折损军力补给，厌战 +10。');
      }

      /* M60 人口战损：按军力与代差算年伤亡（万人），落后方伤亡翻倍；
         人口 pop 为百万级，扣减按半折算，避免一格战争清空国家 */
      if(typeof TECH !== 'undefined'){
        var gapC = TECH.gap(A, B);
        var ca = Math.max(0.2, (A.mil/50) * (gapC <= -1 ? 2 : 1) * R(0.5,1.4));
        var cb = Math.max(0.2, (B.mil/50) * (gapC >= 1 ? 2 : 1) * R(0.5,1.4));
        A.pop = Math.max(1, A.pop - ca*0.5);
        B.pop = Math.max(1, B.pop - cb*0.5);
        w.casA = (w.casA||0) + ca;
        w.casB = (w.casB||0) + cb;
      }

      /* M60 厌战度：开战每年 +4，挨打之年再 +8；>60 动乱狂飙，>80 强制止损议和 */
      if(!A.ai || !B.ai){
        G.warExhaustion = CL((G.warExhaustion||0) + (aLose ? 8 : 4), 0, 100);
        if(G.warExhaustion > 60){
          A.unrest = CL(A.unrest + 10);
          if(typeof addLog === 'function') addLog(G.year,'bad','【厌战】国内反声四起，动乱 +10（厌战度 '+Math.round(G.warExhaustion)+'）。');
        }
        if(G.warExhaustion > 80){
          if(typeof addLog === 'function') addLog(G.year,'bad','【厌战】民怨沸腾，朝廷被迫止损议和！');
          peace(G, A.id, B.id);
          return;
        }
      }

      /* M30 断供溃败：国库见底的一方前线撑不住，战线被反推、军力折损；
         私有化将领在断供时直接带兵割据（走 warlord 换壳）。 */
      if(A.treasury <= 0 && A.alive){
        w.front = CL(w.front - 18, -100, 100);
        A.mil = CL(A.mil - 3);
        if(typeof addLog === 'function') addLog(G.year,'bad', A.name+' 前线断供，部队溃败后撤。');
        if(A.privatized && typeof takeoverDefeat === 'function'){
          takeoverDefeat(A, 'warlord', '地方军阀联盟');
          A.regime = '联合政府';
        }
      }
      if(B.treasury <= 0 && B.alive){
        w.front = CL(w.front + 18, -100, 100);
        B.mil = CL(B.mil - 3);
        if(typeof addLog === 'function') addLog(G.year,'bad', B.name+' 前线断供，部队溃败后撤。');
        if(B.privatized && typeof takeoverDefeat === 'function'){
          takeoverDefeat(B, 'warlord', '地方军阀联盟');
          B.regime = '联合政府';
        }
      }

      spillover(G, A, B);

      // 长期战争：国内反战、合法性受损
      if(w.t >= 3){
        A.unrest=CL(A.unrest+1); B.unrest=CL(B.unrest+1);
        A.legit =CL(A.legit-0.8); B.legit =CL(B.legit-0.8);
        bump(A,'intel',0,-2); bump(B,'intel',0,-2);
      }

      if(!A.ai || !B.ai){
        addLog(G.year,'bad','【战报】'+A.name+' ↔ '+B.name+'：第'+w.t+
          '年，战线'+frontText(w.front)+'（'+RN(w.front)+'）。');
      }

      // 打满 5 年或一方濒临崩溃 → 强制议和（避免必死/拖沓）
      function critical(c){
        return c.stab<=12 || c.legit<=10 || c.debt/Math.max(60,c.gdp)>2.9;
      }
      if(w.t >= 5 || critical(A) || critical(B)) peace(G, A.id, B.id);
    });

    /* M66 代理人战争：玩家年贴2国库给支持方、关系+6；战争结束按胜负分红15库 */
    if(G.proxy) Object.keys(G.proxy).forEach(function(pk){
      const p = G.countries[0];
      if(!p || !p.alive) return;
      const pr = G.proxy[pk];
      const w = G.war[pk];
      if(!w){
        const side = find(G, pr.side);
        if(side && pr.won){
          p.treasury = (p.treasury||0)+15;
          if(typeof DIPLO !== 'undefined') DIPLO.add(G, p.id, side.id, 15);
        }
        delete G.proxy[pk];
        return;
      }
      if((p.treasury||0) >= 2){
        p.treasury -= 2;
        const side = find(G, pr.side);
        if(side && typeof DIPLO !== 'undefined') DIPLO.add(G, p.id, side.id, 6);
      }
      pr.won = pr.side===w.a ? (w.scoreA||0)>(w.scoreB||0) : (w.scoreB||0)>(w.scoreA||0);
    });

    /* M68 AI 劣势求援：同阵营盟国在交战中吃紧，向玩家要 20 库，战后分赃 */
    if(!G.requests) G.requests = [];
    const p0 = G.countries[0];
    Object.keys(G.war||{}).forEach(function(k){
      const w = G.war[k];
      if(w.a===p0.id || w.b===p0.id) return;
      const A = find(G,w.a), B = find(G,w.b);
      if(!A || !B || !p0.alive) return;
      const losing = (w.front||0) > 20 ? A : ((w.front||0) < -20 ? B : null);
      if(!losing) return;
      if(!(G.bloc && G.bloc[losing.id] && G.bloc[losing.id]===G.bloc[p0.id])) return;
      if(G.requests.some(r=>r.warKey===k)) return;
      if(G.proxy && G.proxy[k]) return;
      G.requests.push({warKey:k, from:losing.id, side:losing.id, ask:20});
    });
  }

  /* M66 代理人战争：登记支持某一方 */
  function support(G, actorId, warKey, side){
    G.proxy = G.proxy || {};
    G.proxy[warKey] = {side:side, won:false};
    return {ok:true, msg:'已对 '+side+' 方提供代理人援助：年贴2国库，胜战分红15库'};
  }

  /* M68 回应求援：accept 付 20 库、关系+30、登记代理人援助；回绝关系 −10 */
  function respondRequest(G, i, accept){
    const r = G.requests && G.requests[i];
    if(!r) return {ok:false, msg:'没有待回应的求援'};
    const p = G.countries[0], from = find(G, r.from);
    G.requests.splice(i,1);
    if(accept){
      if((p.treasury||0) < r.ask) return {ok:false, msg:'国库不足（需 '+r.ask+'）'};
      p.treasury -= r.ask;
      if(typeof DIPLO !== 'undefined' && from) DIPLO.add(G, p.id, from.id, 30);
      support(G, p.id, r.warKey, r.side);
      return {ok:true, msg:'应允 '+(from?from.name:r.from)+' 的求援：'+r.ask+' 库，关系 +30，战后分赃'};
    }
    if(typeof DIPLO !== 'undefined' && from) DIPLO.add(G, p.id, from.id, -10);
    return {ok:false, msg:'回绝 '+(from?from.name:r.from)+' 的求援：关系 −10，同阵营心寒'};
  }

  /* ---------- 5. 议和：生成有取舍的条款 ---------- */
  function peace(G, aId, bId){
    var w = G.war && G.war[key(aId,bId)];
    if(!w) return {ok:false, msg:'双方并未交战', terms:null};
    var A = find(G,w.a), B = find(G,w.b);
    if(!alive(A) || !alive(B)){
      delete G.war[key(aId,bId)];
      return {ok:false, msg:'一方已崩溃，战争自然终止', terms:null};
    }

    var front = w.front || 0;
    var winner = front >= 0 ? A : B, loser = winner===A ? B : A;
    // 战线接近中线时，用综合国力再判一次，避免纯掷骰决定胜负
    if(Math.abs(front) < 12){
      var sA = A.mil*0.5+A.gdp*0.2+A.tech*0.2+A.stab*0.1;
      var sB = B.mil*0.5+B.gdp*0.2+B.tech*0.2+B.stab*0.1;
      winner = sA>=sB ? A : B; loser = winner===A ? B : A;
    }

    var scale = Math.max(0.7, loser.gdp/90);
    var T  = Math.round(R(3,6));              // 领土：工业 / GDP 近似转移
    var Rp = Math.round(R(6,12)*scale);       // 赔款
    /* M75 核威慑：输家拥核而赢家无核，要价大打折扣（蘑菇云不敢逼太紧） */
    if((loser.nukes||0) > 0 && !(winner.nukes>0)){
      T = Math.max(1, Math.round(T/2));
      Rp = Math.max(1, Math.round(Rp/2));
    }

    /* M73 玩家打赢：声望 +6，紧张度 −4 */
    if(winner.id===G.countries[0].id){
      var dp = dpl();
      if(dp && dp.prestigeBump) dp.prestigeBump(G,'victory');
    } else {
      /* M74 AI 声望：AI 打赢 +6，打败 −6，够格后可主动提案制裁玩家 */
      winner.globalPrestige = Math.min(100, (winner.globalPrestige==null?50:winner.globalPrestige)+6);
      loser.globalPrestige = Math.max(0, (loser.globalPrestige==null?50:loser.globalPrestige)-6);
    }

    /* M30 战线节点交割：赢家实际控制的纵深/腹地节点割让，
       每节点抽走输家 2 点工业产出，赢家收回 1.2（转移有损耗）。 */
    var nc = w.nodeCtrl || {};
    var mine = winner===A ? 1 : -1;
    var taken = 0;
    ['depth','heart'].forEach(function(k){ if(nc[k] === mine) taken++; });
    T += taken*2;

    var terms = {
      winner: winner.name, loser: loser.name,
      territory:{ind:T, gdpPct:4, nodes:taken}, reparations:Rp,
      sanctionLifted:true, relation:Math.round(R(-70,-52)),
      winnerCost:{mil:2, unrest:1}, loserCost:{legit:5, unrest:4}
    };

    // 领土：输家割让产业与产出，赢家只拿到部分（转移有损耗）
    loser.ind = CL(loser.ind - T); winner.ind = CL(winner.ind + T*0.6);
    loser.occupiedNodes = loser.occupiedNodes || [];
    winner.occupiedNodes = winner.occupiedNodes || [];
    if(taken > 0){
      winner.occupiedNodes.push({of: loser.id, nodes:taken});
      /* M71 真实交割：节点 owner 改挂赢家，产出归新主，不是只扣数字 */
      if(typeof NODEGRAPH !== 'undefined'){
        NODEGRAPH.ensure(G, loser); NODEGRAPH.ensure(G, winner);
        var give = loser.nodes.filter(function(n){ return n.owner===loser.id; })
          .sort(function(a,b){ return (b.type==='industrial')-(a.type==='industrial'); })
          .slice(0, taken);
        give.forEach(function(n){
          n.owner = winner.id;
          n.garrison = 0;
          winner.ind = CL(winner.ind + n.y.ind*0.5, 0, 100);
          winner.agr = CL(winner.agr + n.y.agr*0.5, 0, 100);
        });
        if(give.length && typeof addLog==='function'){
          addLog(G.year,'good','【领土交割】'+winner.name+' 实控 '+give.length+' 块 '+loser.name+' 的地块，产出易主。');
        }
      }
    }
    loser.gdp *= 0.96; winner.gdp *= 1.02;

    // 赔款：国库不足则差额转债务
    loser.treasury -= Rp;
    if(loser.treasury < 0){ loser.debt += (-loser.treasury)*1.1; loser.treasury = 0; }
    winner.treasury += Math.round(Rp*0.8);

    // 让步：解除对输家的制裁（避免纯赢条款）
    if(dpl() && G.sanction) delete G.sanction[[winner.id,loser.id].sort().join('-')];

    // 赢家复员代价；输家反战反弹
    winner.mil=CL(winner.mil-2); winner.unrest=CL(winner.unrest+1);
    loser.legit=CL(loser.legit-5); loser.unrest=CL(loser.unrest+4);
    bump(winner,'army',-2,-5); bump(loser,'army',-3,-8);
    bump(winner,'labor',0,3);  bump(loser,'labor',0,3);

    if(dpl()) DIPLO.set(G, winner.id, loser.id, terms.relation);

    // 玩家参与的战争才弹战报：AI 互打不该打断玩家
    var me = G.countries[0];
    if(me && (me.id === winner.id || me.id === loser.id)){
      var iWin = (me.id === winner.id);
      G.lastPeace = {
        year: G.year,
        win: iWin,
        enemy: (iWin ? loser : winner).name,
        years: w.t || w.years || 0,
        ind: T,
        gold: Rp,
        cost: iWin ? terms.winnerCost : terms.loserCost,
        front: Math.abs(front)
      };
    }

    delete G.war[key(aId,bId)];
    addLog(G.year,'neutral','议和：'+winner.name+' 胜，'+loser.name+' 割让产业、赔款 '+
      Rp+'，制裁解除；两军复员。');
    return {ok:true, msg:'议和达成：'+winner.name+' 获胜', terms:terms};
  }

  /* ---------- 6. 战时指挥面板：玩家手动分配兵力 / 借债 / 撤退 ---------- */
  function issuePlan(G, aId, plan){
    var w = G.war && G.war[key(aId, otherSide(G,aId))];
    if(!w) return {ok:false, msg:'当前没有可指挥的战争'};
    if(plan === 'assault' || plan === 'encircle'){
      w.aPlan = plan;
      return {ok:true, msg: plan==='assault' ? '已下令：集中强攻要塞' : '已下令：分兵包抄侧翼'};
    }
    if(plan === 'borrow'){
      var A = find(G,aId);
      A.treasury += 25; A.debt += 28;
      addLog(G.year,'neutral','【指挥】战时举债：国库 +25，债务 +28。');
      return {ok:true, msg:'战时借债到手：国库 +25，债务 +28'};
    }
    if(plan === 'retreat'){
      return peace(G, aId, otherSide(G,aId));
    }
    return {ok:false, msg:'未知指挥选项'};
  }
  function otherSide(G, aId){
    for(var k in G.war){
      var w = G.war[k];
      if(w.a === aId) return w.b;
      if(w.b === aId) return w.a;
    }
    return null;
  }

  /* ---------- M57 和平会议：战绩分数换条款，玩家点菜；AI 仍走自动议和 ---------- */
  function myWar(G,aId,bId){
    var w = G.war && G.war[key(aId,bId)];
    if(!w) return null;
    var me = G.countries[0];
    var isA = (w.a===me.id);
    var score = Math.round(isA ? (w.scoreA||0) : -(w.scoreA||0));
    return {w:w, isA:isA, score:score, A:find(G,w.a), B:find(G,w.b)};
  }
  function conferenceInfo(G,aId,bId){
    var m = myWar(G,aId,bId);
    if(!m) return {ok:false, msg:'双方并未交战'};
    return {ok:true, score:m.score, years:m.w.t||0, front:m.w.front||0,
      frenzy:!!m.w.frenzy,
      casus:m.w.casus||'', enemy:m.isA ? m.B.name : m.A.name};
  }
  function conferenceDemands(G,aId,bId){
    var m = myWar(G,aId,bId);
    if(!m) return [];
    var budget = Math.max(0, m.score);
    return [
      {id:'white',    n:'白色和平（停战）', cost:0,   desc:'互不割让，直接停火', on:true},
      {id:'repar',    n:'索取赔款',       cost:30,  desc:'一笔现金赔款，不伤领土', on:budget>=30},
      {id:'break',    n:'解除敌方同盟',   cost:20,  desc:'强迫对方解散对外军事同盟', on:budget>=20},
      {id:'border',   n:'割让边境要塞/纵深', cost:40, desc:'割让节点与工业产能', on:budget>=40},
      {id:'industry', n:'掠夺工业',       cost:55,  desc:'割让工业产能 + 加码赔款', on:budget>=55},
      {id:'vassal',   n:'附庸敌国',       cost:100, desc:'对方成为你的附庸国', on:budget>=100}
    ];
  }
  function signPeace(G,aId,bId,picks,opts){
    opts = opts || {};
    var m = myWar(G,aId,bId);
    if(!m) return {ok:false, msg:'双方并未交战'};
    picks = picks && picks.length ? picks : ['white'];
    var w = m.w, winner = m.isA ? m.A : m.B, loser = m.isA ? m.B : m.A;
    var menu = conferenceDemands(G,aId,bId);
    var cost = picks.reduce(function(s,id){ var d=menu.find(function(x){return x.id===id;}); return s+(d?d.cost:0); },0);
    var installment = false;
    if(cost > Math.max(0,m.score)){
      if(!opts.installment) return {ok:false, msg:'战绩不够（需 '+cost+'，现有 '+m.score+'），条款谈不下来'};
      if(cost > Math.max(0,m.score)+40) return {ok:false, msg:'分期付款额度也兜不住（最多补 40 分），先放弃几条'};
      installment = true;
    }
    /* M59 战争狂热：仇敌相见，白色和平谈不下来 */
    if(w.frenzy && picks.length===1 && picks[0]==='white')
      return {ok:false, msg:'战争狂热：仇敌相见，白色和平谈不下来，要么打到底，要么割地赔款'};

    var scale = Math.max(0.7, loser.gdp/90);
    var applied = [];
    if(picks.indexOf('repar')>=0 || picks.indexOf('industry')>=0){
      var Rp = Math.round(R(6,12)*scale*(picks.indexOf('industry')>=0?1.3:1));
      loser.treasury -= Rp;
      if(loser.treasury<0){ loser.debt += (-loser.treasury)*1.1; loser.treasury=0; }
      winner.treasury += Math.round(Rp*0.8);
      applied.push('赔款 '+Rp);
    }
    if(picks.indexOf('border')>=0 || picks.indexOf('industry')>=0){
      var nc = w.nodeCtrl||{}, mine = m.isA?1:-1, taken=0;
      ['depth','heart'].forEach(function(k){ if(nc[k]===mine) taken++; });
      var T = Math.round(R(3,6)) + taken*2 + (picks.indexOf('industry')>=0?4:0);
      loser.ind = CL(loser.ind - T); winner.ind = CL(winner.ind + T*0.6);
      loser.occupiedNodes = loser.occupiedNodes||[];
      winner.occupiedNodes = winner.occupiedNodes||[];
      if(taken>0) winner.occupiedNodes.push({of:loser.id, nodes:taken});
      applied.push('割让产业 '+T+' 工业');
    }
    if(picks.indexOf('break')>=0 && G.alliance){
      Object.keys(G.alliance).forEach(function(k){
        var parts = k.split('-');
        if(parts[0]===loser.id || parts[1]===loser.id) delete G.alliance[k];
      });
      applied.push('解除敌方同盟');
    }
    if(picks.indexOf('vassal')>=0){
      loser.vassalOf = winner.id;
      applied.push('附庸国');
    }
    winner.mil=CL(winner.mil-2); winner.unrest=CL(winner.unrest+1);
    loser.legit=CL(loser.legit-5); loser.unrest=CL(loser.unrest+4);
    if(installment){
      loser.grudge = true;
      loser.grudgeVs = winner.id;
      loser.grudgeStr = 0;
      if(dpl()) DIPLO.set(G, winner.id, loser.id, -70);
      applied.push('分期付款（积怨未消，复仇之仇埋下）');
    } else if(dpl()){
      DIPLO.set(G, winner.id, loser.id, picks.indexOf('vassal')>=0 ? -30 : -55);
    }
    G.lastPeace = {year:G.year, win:true, enemy:loser.name, years:w.t||0, terms:applied.join('、')};
    if(winner.id===G.countries[0].id && typeof chronicleInc==='function') chronicleInc(G,'warsWon');
    delete G.war[key(aId,bId)];
    addLog(G.year,'neutral','和平会议：'+winner.name+' 以 '+m.score+' 战绩达成条款（'+applied.join('、')+'），两军复员。');
    return {ok:true, msg:'和平会议达成：'+applied.join('、'), terms:applied};
  }

  /* ---------- 7. 读取 ---------- */
  function status(G, c){
    var C = (typeof c==='string') ? find(G,c) : c;
    var id = C ? C.id : c;
    var wars = [], totalDrain = 0, fronts = [];
    if(G.war){
      Object.keys(G.war).forEach(function(k){
        var w = G.war[k];
        if(w.a!==id && w.b!==id) return;
        var isA = (w.a===id), enemyId = isA ? w.b : w.a;
        var E = find(G,enemyId);
        var myDrain = isA ? (w.aDrain||0) : (w.bDrain||0);
        var f = isA ? (w.front||0) : -(w.front||0);  // 转成「我方视角」
        totalDrain += myDrain; fronts.push(f);
        var alliesA = allyNames(G, w.a), alliesB = allyNames(G, w.b);
        var myAllies = isA ? alliesA : alliesB;
        var foeAllies = isA ? alliesB : alliesA;
        wars.push({enemy:enemyId, name:E?E.name:enemyId, front:RN(f),
                   years:w.t||0, casus:w.casus||'', myDrain:RN(myDrain),
                   myCas:RN(isA?(w.casA||0):(w.casB||0)),
                   foeCas:RN(isA?(w.casB||0):(w.casA||0)),
                   myAllies:myAllies, foeAllies:foeAllies,
                   advantage: f>10?'优势':(f<-10?'劣势':'胶着')});
      });
    }
    var frontLine = fronts.length
      ? RN(fronts.reduce(function(s,x){ return s+x; },0)/fronts.length) : 0;
    return {wars:wars, totalDrain:RN(totalDrain), frontLine:frontLine};
  }

  function summary(G, c){
    var s = status(G,c);
    if(!s.wars.length) return '四方无战事。';
    var w = s.wars[0];
    var word = w.advantage==='优势' ? '占上风' : w.advantage==='劣势' ? '处于下风' : '胶着';
    return '与'+w.name+'交战第'+w.years+'年，战线'+word+'，累计战费 '+s.totalDrain+'。';
  }

  /* 存档兼容：G.war 是纯数据，不再需要初始化函数，但保留接口供 engine 调用 */
  function init(G){ if(G && !G.war) G.war = {}; }
  function ensure(G){ init(G); }

  /* ---------- M76 战术选择：四种打法，每年可切换一次 ---------- */
  const TACTICS = {
    blitz:    {name:'闪电战', desc:'当年战力×1.5，国库双倍消耗、战损加重；缺油不可用'},
    attrition:{name:'消耗战', desc:'双方战力减半，敌方每年 +5 厌战、+3 动乱'},
    scorch:   {name:'焦土政策', desc:'撤退焚毁工厂（工业 −3），敌方占领倒贴 2 国库维稳'},
    guerrilla:{name:'游击战', desc:'战力仅 0.3，敌军每年掉军力补给、+10 厌战；弱国专属'}
  };
  function setTactic(G, aId, t){
    if(!G.war || !Object.keys(G.war).length) return {ok:false, msg:'当前没有战事'};
    if(!TACTICS[t]) return {ok:false, msg:'未知战术'};
    var k = Object.keys(G.war)[0], w = G.war[k];
    var A = find(G,w.a), B = find(G,w.b);
    var P = (A && A.id === aId) ? A : (B && B.id === aId ? B : null);
    if(!P || P.ai) return {ok:false, msg:'只有玩家方可选战术'};
    var E = (P === A) ? B : A;
    if(t === 'blitz'){
      if((P.treasury||0) < 12) return {ok:false, msg:'闪电战需 12 国库周转油料弹药'};
      if(typeof RES !== 'undefined'){
        var miss = RES.shortage(P) || [];
        if(miss.some(function(x){ return x.type === 'energy'; }))
          return {ok:false, msg:'缺油！装甲纵队烧不起，闪电战无法发起'};
      }
    }
    if(t === 'guerrilla' && P.mil >= E.mil*0.7)
      return {ok:false, msg:'游击战是弱国专属：你的军力还不算弱'};
    w.tactic = t;
    w.tacticYear = G.year;
    addLog(G.year,'neutral','【战术】'+P.name+' 换打法：'+TACTICS[t].name+'（'+TACTICS[t].desc+'）。');
    return {ok:true, msg:'战术切换为：'+TACTICS[t].name};
  }

  return {DRILL_ACTIONS:DRILL_ACTIONS, canDeclare:canDeclare, declare:declare,
          step:step, peace:peace, status:status, summary:summary, applyDrill:applyDrill,
          issuePlan:issuePlan, setTactic:setTactic, TACTICS:TACTICS, init:init, ensure:ensure,
          CB_LIST:CB_LIST, cbById:cbById, REVENGE_CB:REVENGE_CB, hasGrudge:hasGrudge,
          conferenceInfo:conferenceInfo, conferenceDemands:conferenceDemands, signPeace:signPeace,
          support:support, respondRequest:respondRequest};
})();
