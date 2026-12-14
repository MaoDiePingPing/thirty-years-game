/* ============================================================
   M61 战略资源 / 贸易 / 禁运（能源石油 · 矿产钢铁 · 芯片）
   —— 每国按禀赋年产出库存；国库签贸易协议进货；
      断供：石油缺→军力流失，芯片缺→工业滑坡，钢铁缺→工业轻损；
      被禁运：黑市三倍价硬买，买不起则 GDP 受损、动乱上升。
   依赖全局：G / clamp / addLog（均守卫）。
   ============================================================ */
const RES = (function(){

  var CL = (typeof clamp === 'function') ? clamp
        : function(v,a,b){ a=(a==null?0:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };
  function find(G,id){ return G.countries.find(function(c){ return c.id===id; }); }
  function say(G, txt){ if(typeof addLog==='function') addLog(G, txt); }

  const TYPES = [
    {id:'energy',  n:'能源(石油)', color:'#d8a03a'},
    {id:'mineral', n:'矿产(钢铁)', color:'#8a8f98'},
    {id:'chip',    n:'芯片(高科技)', color:'#4a90d9'}
  ];

  /* 禀赋表：俄罗斯/伊朗能源富，美日芯片强，印度中国钢铁多，其余给均值 */
  const ENDOW = {
    'Russia':                  {energy:8, mineral:3, chip:0},
    'Iran':                    {energy:7, mineral:1, chip:0},
    'Saudi Arabia':            {energy:8, mineral:0, chip:0},
    'Vietnam':                 {energy:2, mineral:2, chip:0},
    'Pakistan':                {energy:1, mineral:2, chip:0},
    'India':                   {energy:1, mineral:4, chip:3},
    'China':                   {energy:2, mineral:3, chip:2},
    'United States of America':{energy:4, mineral:2, chip:6},
    'Japan':                   {energy:0, mineral:1, chip:7},
    'Germany':                 {energy:0, mineral:3, chip:4},
    'France':                  {energy:0, mineral:2, chip:3},
    'United Kingdom':          {energy:1, mineral:2, chip:3}
  };
  const DEFAULT = {energy:2, mineral:2, chip:1};
  const CAP = 40;

  function stock(c){ c.resStock = c.resStock || {energy:0, mineral:0, chip:0}; return c.resStock; }
  function endow(c){ return ENDOW[c.id] || DEFAULT; }

  /* ---------- 年度产出：禀赋 + 工业反哺 ---------- */
  function produce(c){
    const s = stock(c), e = endow(c);
    TYPES.forEach(function(t){
      const base = e[t.id] + Math.floor((c.ind||0)*0.05);
      s[t.id] = CL(s[t.id] + base, 0, CAP);
    });
  }

  /* ---------- 贸易协议：买家付国库，卖家入库，货入买家库存 ---------- */
  function trade(G, buyerId, sellerId, type, vol){
    const b = find(G,buyerId), s = find(G,sellerId);
    if(!b || !s) return {ok:false, msg:'找不到国家'};
    if(!TYPES.some(t=>t.id===type)) return {ok:false, msg:'资源类型不对'};
    /* M74 联合国制裁真断供：被制裁国签不了新约，也卖不出去 */
    if(b.sanctioned || s.sanctioned) return {ok:false, msg:'联合国制裁中，贸易协议被强制作废，无法签约'};
    vol = Math.max(1, Math.min(vol, 10));
    /* M75 贸易互惠条约：交易成本归零 */
    const treatyZero = (typeof UN!=='undefined') && UN.getTreaty(G,buyerId,sellerId) && UN.getTreaty(G,buyerId,sellerId).type==='trade';
    const price = treatyZero ? 0 : vol*2;
    if(price > 0 && (b.treasury||0) < price) return {ok:false, msg:'国库不够'};
    G.trade = G.trade || {};
    G.trade[buyerId+'>'+sellerId+':'+type] = {buyer:buyerId, seller:sellerId, type:type, vol:vol, price:price};
    return {ok:true, msg:'已签 '+TYPES.find(t=>t.id===type).n+' 贸易，年付 '+price+' 国库'};
  }

  /* ---------- M62 拉盟友跟进禁运：耗3PC，按关系评估，同盟同意则效果翻倍 ---------- */
  function recruitAlly(G, actorId, allyId, targetId){
    const a = find(G,actorId), al = find(G,allyId), t = find(G,targetId);
    if(!a || !al || !t) return {ok:false, msg:'国家不在'};
    const key = [actorId,allyId].sort().join('-');
    if(!G.alliance || !(G.alliance[key] || G.alliance[[allyId,actorId].sort().join('-')])) return {ok:false, msg:'须先结军事同盟'};
    if((a.politicalCapital||0) < 3) return {ok:false, msg:'政治资本不足（需3）'};
    a.politicalCapital -= 3;
    const rel = (typeof DIPLO !== 'undefined') ? DIPLO.get(G, actorId, allyId) : 0;
    const sameBloc = !!(G.bloc && G.bloc[actorId] && G.bloc[actorId]===G.bloc[allyId]);
    /* M65 关系>60且同阵营必进，否则55%评估 */
    const accept = (rel > 60 && sameBloc) ? true : (Math.random() < 0.55);
    if(accept){
      G.embargo = G.embargo || {};
      const cur = G.embargo[targetId] && G.embargo[targetId].allied ? G.embargo[targetId] : {allied:true, members:[]};
      cur.allied = true;
      if(cur.members.indexOf(allyId) < 0) cur.members.push(allyId);
      G.embargo[targetId] = cur;
      return {ok:true, msg:al.name+' 加入禁运，封锁力度翻倍'};
    }
    return {ok:false, msg:al.name+' 婉拒了邀约'};
  }

  /* ---------- M65 海军封锁：海军=军力×0.3，我方海军占优才封得住；对方有海军三成突围 ---------- */
  function navy(c){ return Math.floor((c.mil||0)*0.3); }
  function blockade(G, actorId, targetId){
    const a = find(G,actorId), t = find(G,targetId);
    if(!a || !t) return {ok:false, msg:'国家不在'};
    if(navy(a) <= navy(t)) return {ok:false, msg:'海军不足，封不住（需我方海军占优）'};
    if(navy(t) > 0 && Math.random() < 0.3) return {ok:false, msg:'对方舰队突围成功，封锁线被撕开'};
    if(typeof NODEGRAPH !== 'undefined'){
      NODEGRAPH.ensure(G, t);
      if(!t.nodes.some(n=>n.type==='port')) return {ok:false, msg:'对方没有港口，无须封锁'};
    }
    G.blockade = G.blockade || {};
    G.blockade[targetId] = true;
    return {ok:true, msg:'海上封锁线拉起：'+t.name+' 的海外物资全部被扣'};
  }
  function liftBlockade(G, targetId){ if(G.blockade) delete G.blockade[targetId]; }

  /* ---------- 禁运：需先立《资源出口管制法》 ---------- */
  function embargo(G, targetId, actorId){
    const a = actorId ? find(G,actorId) : G.countries[0];
    const t = find(G,targetId);
    if(!a || !t) return {ok:false, msg:'目标不在'};
    if(!(a.laws && a.laws.exportCtrl)) return {ok:false, msg:'须先立《资源出口管制法》才可禁运'};
    G.embargo = G.embargo || {};
    G.embargo[targetId] = G.embargo[targetId] || {allied:false, members:[]};
    /* M85 真实断供计数：玩家亲自出口管制/禁运，对一国只记一次（成就「凛冬将至」） */
    if(actorId === G.countries[0].id && typeof ACH!=='undefined') ACH.recordCutOff(G, targetId);
    return {ok:true, msg:'已对 '+(t.name||t.id)+' 发起资源禁运，盟友可视情况跟进'};
  }
  function liftEmbargo(G, targetId){
    if(G.embargo) delete G.embargo[targetId];
  }

  /* ---------- 短缺清单 ---------- */
  function shortage(c){
    const s = stock(c), out = [];
    TYPES.forEach(function(t){ if(s[t.id] <= 0) out.push(t.id); });
    return out;
  }

  /* ---------- 年度结算：产出→履约贸易→禁运黑市→短缺惩罚 ---------- */
  function step(G){
    /* 贸易履约（被海上封锁的国家进不了货） */
    if(G.trade){
      Object.keys(G.trade).forEach(function(k){
        const r = G.trade[k];
        const b = find(G,r.buyer), s = find(G,r.seller);
        if(!b || !s || !b.alive || !s.alive) return;
        if(G.blockade && (G.blockade[r.buyer] || G.blockade[r.seller])){ delete G.trade[k]; return; }
        if((b.treasury||0) < r.price){ delete G.trade[k]; return; }
        /* M70 内循环：贸易卖方外贸收入归零，合同作废 */
        if(s.tradeCut){ delete G.trade[k]; return; }
        b.treasury -= r.price; s.treasury += r.price;
        stock(b)[r.type] = CL(stock(b)[r.type] + r.vol, 0, CAP);
      });
    }

    /* M74 联合国制裁：涉目标合同全部作废，黑市三倍价硬买，年 +5 厌战 */
    if(G.trade){
      Object.keys(G.trade).forEach(function(k){
        const r = G.trade[k];
        const rb = find(G,r.buyer), rs = find(G,r.seller);
        if(rb && rb.sanctioned && G.unMember!==false) delete G.trade[k];
        if(rs && rs.sanctioned && G.unMember!==false) delete G.trade[k];
      });
    }
    G.countries.forEach(function(c){
      if(!c.alive || !c.sanctioned) return;
      if(G.unMember===false && c.id===G.countries[0].id) return; /* 退群者豁免 */
      const miss = shortage(c);
      if(miss.length){
        const buy = Math.min(3, Math.floor((c.treasury||0)/18)); /* 黑市三倍价：18 库买 3 单位 */
        if(buy > 0){
          c.treasury -= buy*18;
          stock(c)[miss[0]] += buy*3;
        } else {
          c.gdp = c.gdp*0.94;
          c.unrest = CL(c.unrest+5);
        }
      }
      G.warExhaustion = (G.warExhaustion||0)+5;
    });

    /* 禁运：被禁运国黑市三倍买，买不起则崩盘；盟友跟进则惩罚翻倍 */
    if(G.embargo){
      Object.keys(G.embargo).forEach(function(tid){
        const t = find(G,tid);
        if(!t || !t.alive) return;
        const rule = G.embargo[tid];
        const allied = rule && rule.allied;
        const miss = shortage(t);
        if(miss.length){
          const buy = Math.min(3, Math.floor((t.treasury||0)/6));
          if(buy > 0){
            t.treasury -= buy*6;
            stock(t)[miss[0]] += buy*3;
          } else {
            t.gdp = t.gdp*(allied?0.92:0.96);
            t.unrest = CL(t.unrest + (allied?6:3));
          }
        }
      });
    }

    /* 短缺惩罚（按期初库存，先于年度产出） */
    G.countries.forEach(function(c){
      if(!c.alive) return;
      const miss = shortage(c);
      if(miss.indexOf('energy') >= 0) c.mil = CL(c.mil-3);
      if(miss.indexOf('chip') >= 0) c.ind = CL(c.ind-4);
      if(miss.indexOf('mineral') >= 0) c.ind = CL(c.ind-1);
    });

    /* 年度产出最后入账 */
    G.countries.forEach(function(c){ if(!c.alive) return; produce(c); });
  }

  function report(c){
    const s = stock(c);
    return TYPES.map(function(t){
      return {type:t.id, name:t.n, color:t.color, amt:Math.round(s[t.id]||0), short:s[t.id]<=0};
    });
  }

  return { TYPES, endow, stock, shortage, trade, embargo, liftEmbargo, recruitAlly, blockade, liftBlockade, navy, step, report };
})();
