/* ============================================================
   三十年 · 外交系统
   关系矩阵 / 外交行动 / 事件 / 战争
   ============================================================ */

const DIPLO = (function(){

  /* ---------- 政体亲和度：决定初始关系 ---------- */
  const AFFINITY = {
    '民主宪政': {'民主宪政':35,'技术官僚':20,'自由放任':25,'世袭君主':0,'unitary_syncretic':-15,'神权国家':-20,'军政府':-30,'失败国家':-10},
    'unitary_syncretic': {'unitary_syncretic':30,'军政府':20,'世袭君主':15,'技术官僚':5,'神权国家':0,'民主宪政':-15,'自由放任':-10,'失败国家':-5},
    '军政府':   {'军政府':25,'unitary_syncretic':20,'世袭君主':5,'神权国家':0,'技术官僚':-10,'民主宪政':-30,'自由放任':-20,'失败国家':0},
    '神权国家': {'神权国家':30,'世袭君主':10,'unitary_syncretic':0,'军政府':0,'技术官僚':-15,'民主宪政':-20,'自由放任':-25,'失败国家':-5},
    '技术官僚': {'技术官僚':30,'民主宪政':20,'自由放任':15,'unitary_syncretic':5,'世袭君主':0,'神权国家':-15,'军政府':-10,'失败国家':-5},
    '自由放任': {'自由放任':30,'民主宪政':25,'技术官僚':15,'世袭君主':0,'unitary_syncretic':-10,'军政府':-20,'神权国家':-25,'失败国家':-10},
    '世袭君主': {'世袭君主':25,'unitary_syncretic':15,'神权国家':10,'军政府':5,'技术官僚':0,'民主宪政':0,'自由放任':0,'失败国家':-5},
    '失败国家': {'失败国家':10,'军政府':0,'unitary_syncretic':-5,'神权国家':-5,'技术官僚':-5,'世袭君主':-5,'民主宪政':-10,'自由放任':-10},
    '寡头独裁': {'寡头独裁':25,'军政府':15,'世袭君主':5,'unitary_syncretic':10,'技术官僚':0,'神权国家':0,'民主宪政':-25,'自由放任':-20}
  };

  function aff(a,b){
    const m = AFFINITY[a.regime];
    if(!m) return 0;
    return m[b.regime] !== undefined ? m[b.regime] : 0;
  }

  /* ---------- M54 开局阵营绑定：北约 / 欧共体 / 不结盟 / 东方阵营 ----------
     成员开局自动入盟，盟内不得相向用兵；小弟每年交保护费换大哥撑腰。 */
  const BLOC_MEMBERS = {
    NATO: ['United States of America','Canada','Australia','South Korea','Turkey'],
    EU: ['Germany','France','United Kingdom','Poland'],
    NA: ['India','Brazil','Mexico','Argentina','Egypt','Nigeria','South Africa','Indonesia','Saudi Arabia'],
    EAST: ['Russia','China','Vietnam','Iran','Pakistan']
  };
  const BLOC_LABEL = {NATO:'北约', EU:'欧共体', NA:'不结盟运动', EAST:'东方阵营'};
  const BLOC_LEADER = {NATO:'United States of America', EU:'Germany', NA:'India', EAST:'Russia'};

  function init(G){
    G.rel = {};
    G.war = {};        // key: a|b -> {since, aSide, bSide}
    G.diploAp = 1;     // 每年 1 点外交行动点
    G.pact = {};       // 贸易协定
    G.alliance = {};   // 军事同盟
    G.sanction = {};   // 制裁
    G.bloc = {};       // 阵营归属（M53）
    /* M73 国际声望与世界紧张度 */
    G.worldTension = 0;
    G.countries.forEach(function(c){ c.globalPrestige = 50; });
    Object.keys(BLOC_MEMBERS).forEach(function(bloc){
      BLOC_MEMBERS[bloc].forEach(function(en){ G.bloc[en] = bloc; });
    });

    G.countries.forEach(function(a){
      G.rel[a.id] = {};
      G.countries.forEach(function(b){
        if(a.id === b.id) return;
        G.rel[a.id][b.id] = clamp(aff(a,b) + rnd(-12,12), -100, 100);
      });
    });
  }

  function blocOf(G, id){ return (G.bloc && G.bloc[id]) || null; }
  function sameBloc(G, aId, bId){
    const ba = blocOf(G,aId), bb = blocOf(G,bId);
    return !!ba && ba === bb;
  }
  /* 盟友清单：军事同盟 + 同阵营，开战时按概率/权重参战 */
  function alliesOf(G, id){
    if(!G.countries) return [];
    return G.countries.filter(function(o){
      if(!o.alive || o.id === id) return false;
      if(G.alliance[[id,o.id].sort().join('-')] || G.alliance[[o.id,id].sort().join('-')]) return true;
      return sameBloc(G, id, o.id);
    });
  }

  /* ---------- 读写 ---------- */
  function get(G,aId,bId){
    if(!G.rel || !G.rel[aId]) return 0;
    return G.rel[aId][bId] || 0;
  }
  function set(G,aId,bId,v){
    if(!G.rel || !G.rel[aId]) return;
    v = Math.max(-100, Math.min(100, v));
    G.rel[aId][bId] = Math.round(v);
    if(G.rel[bId]) G.rel[bId][aId] = Math.round(v);
  }
  function add(G,aId,bId,d){ set(G, aId, bId, get(G,aId,bId) + d); }

  /* ---------- M73 国际声望 / 世界紧张度 / 联合国决议 ---------- */
  function prestigeBump(G, kind){
    const p = G.countries[0];
    if(!p || !p.alive) return;
    p.globalPrestige = clamp((p.globalPrestige==null?50:p.globalPrestige),0,100);
    G.worldTension = clamp(G.worldTension||0,0,100);
    if(kind==='declare'){ p.globalPrestige -= 8; G.worldTension += 8; }
    else if(kind==='vassal'){ p.globalPrestige -= 10; G.worldTension += 10; }
    else if(kind==='annex'){ p.globalPrestige -= 15; G.worldTension += 10; }
    else if(kind==='victory'){ p.globalPrestige += 6; G.worldTension = Math.max(0, G.worldTension-4); }
    else if(kind==='release'){ p.globalPrestige += 3; }
    else if(kind==='aid'){ p.globalPrestige += 2; }
    p.globalPrestige = clamp(p.globalPrestige,0,100);
    G.worldTension = clamp(G.worldTension,0,100);
  }

  /* M74 牵头制裁：五常可直接提案；非五常耗 8PC 拉拢一名五常代提。
     投票进安理会，任一五常反对即一票否决；全体简单多数通过。 */
  function unVote(G, targetId){
    const p = G.countries[0];
    const t = G.countries.find(c=>c.id===targetId);
    if(!t || !t.alive) return {ok:false, msg:'目标不存在或已崩溃'};
    const prest = p.globalPrestige==null ? 50 : p.globalPrestige;
    if(prest < 20) return {ok:false, msg:'国际声望太低（'+Math.round(prest)+'），你已被踢出国际群聊，无人听你提案'};
    if(prest < 60) return {ok:false, msg:'声望需 ≥60 才能牵头制裁（现 '+Math.round(prest)+'）'};
    let lobby = null;
    if(typeof UN!=='undefined' && !UN.isP5(p.id)){
      if((p.politicalCapital||0) < 8) return {ok:false, msg:'非五常需耗 8 政治资本拉拢常任理事国代提'};
      /* 找关系最好的五常代提 */
      UN.P5.forEach(function(pid){
        if(pid===p.id) return;
        const rel = get(G, p.id, pid);
        if(!lobby || rel > get(G,p.id,lobby)) lobby = pid;
      });
      if(!lobby) return {ok:false, msg:'没有可拉拢的常任理事国'};
      p.politicalCapital -= 8;
    } else if((p.politicalCapital||0) < 10){
      return {ok:false, msg:'需耗 10 政治资本'};
    } else {
      p.politicalCapital -= 10;
    }
    if(typeof UN!=='undefined') return UN.proposeSanction(G, targetId, p.id, lobby);
    return {ok:false, msg:'联合国模块未加载'};
  }

  /* ---------- 年度漂移 ---------- */
  function step(G){
    const list = G.countries;
    /* M73 世界紧张度自然回落；>70 时中立国对玩家离心，倒向敌对阵营 */
    G.worldTension = clamp((G.worldTension||0) - 2, 0, 100);
    const pId = list[0] && list[0].id;
    for(let i=0;i<list.length;i++){
      for(let j=i+1;j<list.length;j++){
        const a = list[i], b = list[j];
        if(!a.alive || !b.alive) continue;
        const r = get(G, a.id, b.id);

        // 向 0 回归（关系会自然冷却）
        let drift = -r * 0.045;

        // 开放度高的国家更容易维持关系
        drift += (a.open + b.open) / 200 * 0.8 - 0.4;

        // 政体差异持续拉扯
        drift += aff(a,b) * 0.02;

        /* M66 意识形态引力：同质 +30 拉正，异质 −30 推远（年漂移 ±1.5） */
        if(typeof IDEO !== 'undefined') drift += IDEO.relMod(a,b) * 0.05;

        // 同盟/协定加成
        if(G.alliance[a.id+'-'+b.id] || G.alliance[b.id+'-'+a.id]) drift += 2.2;
        if(G.pact[a.id+'-'+b.id] || G.pact[b.id+'-'+a.id]) drift += 1.1;
        if(G.sanction[a.id+'-'+b.id] || G.sanction[b.id+'-'+a.id]) drift -= 2.4;

        /* M74 被联合国制裁者外交孤立：关系年滑 3，外交成功率折半 */
        if(a.sanctioned || b.sanctioned) drift -= 3;

        /* M42 地缘摩擦：陆上接壤国因领土争端，关系天然逐年下滑；
           大洋彼岸无直接摩擦，关系更容易维持。 */
        if(typeof GEO !== 'undefined' && GEO.adjacent(a.id, b.id)) drift -= 0.9;

        /* M73 紧张度爆表：中立国跟玩家离心，关系年滑 */
        if(G.worldTension > 70 && (a.id===pId || b.id===pId)){
          const other = a.id===pId ? b : a;
          if(!G.alliance[[pId,other.id].sort().join('-')] && !sameBloc(G,pId,other.id)) drift -= 1.1;
        }

        set(G, a.id, b.id, r + drift + rnd(-1.2,1.2));
      }
    }

    // 战争推进
    /* 战争生命周期已由 WAR.step 接管，这里不再重复结算军费与强制停战 */

    // 外交点恢复
    G.diploAp = 1;
  }

  /* ---------- 战争风险 ---------- */
  function warRisk(G,a,b){
    const r = get(G,a.id,b.id);
    if(r >= -20) return 0;
    let risk = Math.min(100, Math.abs(r) * 0.9);
    // 军力差距越大，强者越敢打
    const gap = (a.mil - b.mil) / 100;
    risk *= (1 + gap * 0.5);
    // 同盟降风险
    if(G.alliance[a.id+'-'+b.id] || G.alliance[b.id+'-'+a.id]) risk *= 0.15;
    return Math.max(0, Math.min(100, risk));
  }

  /* ---------- 开战 ---------- */
  function declareWar(G, aId, bId){
    const key = [aId,bId].sort().join('|');
    if(G.war[key]) return false;
    const a = G.countries.find(c=>c.id===aId);
    const b = G.countries.find(c=>c.id===bId);
    if(!a || !b || !a.alive || !b.alive) return false;
    G.war[key] = {since:G.turn, a:aId, b:bId, years:0};
    set(G, aId, bId, -100);
    addLog(G.year, 'bad', a.name + ' 与 ' + b.name + ' 进入战争状态。');
    return true;
  }

  function resolveWars(G){
    Object.keys(G.war).forEach(function(key){
      const w = G.war[key];
      const a = G.countries.find(c=>c.id===w.a);
      const b = G.countries.find(c=>c.id===w.b);
      if(!a || !b || !a.alive || !b.alive){ delete G.war[key]; return; }

      w.years++;
      // 战争消耗
      a.gdp *= 0.972; b.gdp *= 0.972;
      a.stab = clamp(a.stab - 1.6); b.stab = clamp(b.stab - 1.6);
      a.treasury = Math.max(0, a.treasury - 6);
      b.treasury = Math.max(0, b.treasury - 6);

      // 三年后判定
      if(w.years >= 3){
        const scoreA = a.mil*1.2 + a.stab*0.5 + a.gdp*0.2 + rnd(-15,15);
        const scoreB = b.mil*1.2 + b.stab*0.5 + b.gdp*0.2 + rnd(-15,15);
        const winner = scoreA >= scoreB ? a : b;
        const loser  = winner === a ? b : a;
        winner.gdp *= 1.06; winner.legit = clamp(winner.legit + 5);
        loser.gdp *= 0.90;  loser.legit = clamp(loser.legit - 8);
        loser.stab = clamp(loser.stab - 6);
        addLog(G.year, 'bad', '战争结束：' + winner.name + ' 胜，' + loser.name + ' 败。');
        set(G, a.id, b.id, -70);
        delete G.war[key];
      }
    });
  }

  function atWar(G,aId,bId){
    const key = [aId,bId].sort().join('|');
    return !!G.war[key];
  }

  /* ---------- 外交行动 ---------- */
  const ACTIONS = [
    {id:'envoy', n:'派遣使节', cost:3,  need:{}, tgt:true,
     ef:'关系 +9', run:(G,a,b)=>{ add(G,a.id,b.id, 9); }},
    {id:'aid',   n:'经济援助', cost:10, need:{}, tgt:true,
     ef:'关系 +16，对方稳定 +2', run:(G,a,b)=>{ add(G,a.id,b.id,16); b.stab=clamp(b.stab+2); }},
    {id:'trade', n:'贸易协定', cost:6,  need:{relAbove:0}, tgt:true,
     ef:'关系 +12，双方每年 GDP +0.6%', run:(G,a,b)=>{
       G.pact[[a.id,b.id].sort().join('-')] = true;
       add(G,a.id,b.id,12);
     }},
    {id:'ally',  n:'军事同盟', cost:12, need:{relAbove:45}, tgt:true,
     ef:'关系 +18，战争风险降至 15%', run:(G,a,b)=>{
       G.alliance[[a.id,b.id].sort().join('-')] = true;
       add(G,a.id,b.id,18);
     }},
    {id:'sanction', n:'经济制裁', cost:5, need:{relBelow:20}, tgt:true,
     ef:'关系 −22，对方 GDP −1.5%，本国 −0.5%', run:(G,a,b)=>{
       G.sanction[[a.id,b.id].sort().join('-')] = true;
       add(G,a.id,b.id,-22);
       b.gdp *= 0.985; a.gdp *= 0.995;
     }},
    {id:'deter', n:'军事威慑', cost:8, need:{milAbove:45}, tgt:true,
     ef:'关系 −12，对方稳定 −3', run:(G,a,b)=>{
       add(G,a.id,b.id,-12); b.stab = clamp(b.stab-3);
     }},
    {id:'spy',   n:'情报渗透', cost:8, need:{}, tgt:true,
     ef:'关系 −6，对方稳定 −4，本国合法性 +1', run:(G,a,b)=>{
       add(G,a.id,b.id,-6); b.stab=clamp(b.stab-4); a.legit=clamp(a.legit+1);
     }},
    /* M53 拉拢盟友：花 3 政治资本抱大腿，关系拉到 55 以上自动结军事同盟 */
    {id:'court', n:'拉拢盟友', cost:0, pc:3, need:{}, tgt:true,
     ef:'政治资本 −3，关系 +18；关系过 55 自动结盟', run:(G,a,b)=>{
       add(G,a.id,b.id,18);
       if(get(G,a.id,b.id) >= 55) G.alliance[[a.id,b.id].sort().join('-')] = true;
     }},
    /* 宣战已移到 WAR 模块：外交这里的旧入口只改关系、不建战线，
       两条路径并存会导致「外交上在打仗但战争系统不知道」。 */
  ];

  function available(G, target){
    const a = G.countries[0];
    return ACTIONS.map(function(x){
      const r = get(G,a.id,target.id);
      let ok = true, why = '';
      if(x.cost > a.treasury){ ok=false; why='国库不足'; }
      if(x.pc > (a.politicalCapital||0)){ ok=false; why='政治资本不足（需 '+x.pc+'）'; }
      if(x.need.relAbove !== undefined && r < x.need.relAbove){ ok=false; why='关系需 ≥ '+x.need.relAbove; }
      if(x.need.relBelow !== undefined && r > x.need.relBelow){ ok=false; why='关系需 ≤ '+x.need.relBelow; }
      if(x.need.milAbove !== undefined && a.mil < x.need.milAbove){ ok=false; why='军力需 ≥ '+x.need.milAbove; }
      if(x.id==='war' && atWar(G,a.id,target.id)){ ok=false; why='已在交战'; }
      if((x.id==='trade'||x.id==='ally') &&
         (G.pact[[a.id,target.id].sort().join('-')] || G.alliance[[a.id,target.id].sort().join('-')])){
        ok=false; why='已存在';
      }
      return {act:x, ok:ok, why:why};
    });
  }

  function exec(G, actId, targetId){
    const a = G.countries[0];
    const b = G.countries.find(c=>c.id===targetId);
    if(!b || !b.alive) return {ok:false,msg:'目标不存在'};
    if(G.diploAp <= 0) return {ok:false,msg:'本年外交点已用完'};
    const item = available(G,b).find(x=>x.act.id===actId);
    if(!item) return {ok:false,msg:'未知行动'};
    if(!item.ok) return {ok:false,msg:item.why};

    if(item.act.cost > 0) a.treasury -= item.act.cost;
    if(item.act.pc > 0) a.politicalCapital = (a.politicalCapital||0) - item.act.pc;
    /* M75 外交成功率概率检定：被全球制裁者行动折半，失败白花钱 */
    if(a.sanctioned && Math.random() > 0.5)
      return {ok:false, msg:'外交行动被国际孤立搅黄（制裁中成功率折半，资源已扣）'};
    item.act.run(G,a,b);
    G.diploAp--;
    addLog(G.year,'neutral','外交：对 '+b.name+' 采取「'+item.act.n+'」。');
    return {ok:true, msg:item.act.n+' → '+b.name};
  }

  /* ---------- 事件 ---------- */
  function resolveEvents(G){
    if(typeof DIPLO_EVENTS === 'undefined') return;

    const a = G.countries[0];
    if(!a.alive) return;

    // 每年最多 1 起外交事件，随机挑一个对象（国家越多越要限流）
    const partners = G.countries.filter(function(b){ return b.id !== a.id && b.alive; });
    if(!partners.length) return;
    if(Math.random() > 0.55) return;
    const chosen = [partners[Math.floor(Math.random()*partners.length)]];

    chosen.forEach(function(b){

      const r = get(G,a.id,b.id);
      const years = G.turn;

      const pool = DIPLO_EVENTS.filter(function(e){
        const w = e.when || {};
        if(w.relBelow !== undefined && r > w.relBelow) return false;
        if(w.relAbove !== undefined && r < w.relAbove) return false;
        if(w.myStabBelow !== undefined && a.stab > w.myStabBelow) return false;
        if(w.myStabAbove !== undefined && a.stab < w.myStabAbove) return false;
        if(w.myMilAbove !== undefined && a.mil < w.myMilAbove) return false;
        if(w.myMilBelow !== undefined && a.mil > w.myMilBelow) return false;
        if(w.myOpenAbove !== undefined && a.open < w.myOpenAbove) return false;
        if(w.myOpenBelow !== undefined && a.open > w.myOpenBelow) return false;
        if(w.theirMilAbove !== undefined && b.mil < w.theirMilAbove) return false;
        if(w.minYear !== undefined && years < w.minYear) return false;
        if(w.maxYear !== undefined && years > w.maxYear) return false;
        return true;
      });

      if(!pool.length) return;

      const e = pool[Math.floor(Math.random()*pool.length)];
      if(e.when && e.when.chance !== undefined && Math.random() > e.when.chance) return;

      const f = e.effect || {};
      if(f.rel) add(G, a.id, b.id, f.rel);
      if(f.stab) a.stab = clamp(a.stab + f.stab);
      if(f.legit) a.legit = clamp(a.legit + f.legit);
      if(f.corr) a.corr = clamp(a.corr + f.corr);
      if(f.gdpPct) a.gdp *= (1 + f.gdpPct/100);
      if(f.theirStab) b.stab = clamp(b.stab + f.theirStab);
      if(f.theirGdpPct) b.gdp *= (1 + f.theirGdpPct/100);
      if(f.warRisk) add(G, a.id, b.id, -Math.abs(f.warRisk)*0.6);

      addLog(G.year, f.rel >= 0 ? 'good' : 'bad',
        '【'+b.name+'】'+e.name+'：'+e.text);
    });
  }

  /* ---------- 年度外交结算（贸易协定收益 + M54 阵营保护费） ---------- */
  function applyPacts(G){
    const a = G.countries[0];
    G.countries.forEach(function(b){
      if(!b.alive) return;
      const key = [a.id,b.id].sort().join('-');
      if(G.pact[key]){ a.gdp *= 1.006; b.gdp *= 1.006; }
      if(G.sanction[key]){ a.gdp *= 0.997; }
    });
    /* M54 保护费：玩家在阵营内，每年按 GDP 1.2% 上缴，换大哥战时借兵。
       领队本国（BLOC_LEADER）免缴。 */
    const bl = blocOf(G, a.id);
    if(bl && a.alive && BLOC_LEADER[bl] !== a.id){
      const fee = Math.max(1, a.gdp * 0.012);
      a.treasury = Math.max(0, a.treasury - fee);
      if(G.turn % 5 === 0) addLog(G.year, 'neutral',
        '向'+BLOC_LABEL[bl]+'（'+(BLOC_LEADER[bl]||'盟主')+'）上缴保护费 '+fee.toFixed(1)+'：盟内免战，遭攻时大哥按概率借兵。');
    }
  }

  function blocLabel(bl){ return BLOC_LABEL[bl] || bl; }
  function blocLeader(bl){ return BLOC_LEADER[bl] || null; }

  return {
    init, get, set, add, step, warRisk, declareWar, atWar,
    ACTIONS, available, exec, resolveEvents, applyPacts, resolveWars,
    blocOf, sameBloc, alliesOf, blocLabel, blocLeader,
    prestigeBump, unVote
  };
})();
