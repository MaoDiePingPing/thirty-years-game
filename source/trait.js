/* ============================================================
   M68 国家特质（National Traits）
   乾国·举国体制 / 美国·金融霸权 / 俄罗斯·能源武器 / 德日·工业奇迹
   ============================================================ */
const TRAITS = (function(){

  var CL = (typeof clamp === 'function') ? clamp
        : function(v,a,b){ a=(a==null?0:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };
  function find(G,id){ return G.countries.find(function(c){ return c.id===id; }); }

  const LIST = {
    guochao: {n:'举国体制', color:'#d53a3a',
      desc:'政治资本年增 +2；开放度永久封顶 40；民主阵营天然好感 −20。集中力量办大事，但窗户打不开。'},
    finance:  {n:'金融霸权', color:'#3a7bd5',
      desc:'可印钞：国库 +40，全球各国好感 −8、国内动乱 +5；每 5 年一次。美元收割机。'},
    oil:     {n:'能源武器', color:'#d8a03a',
      desc:'对交战/被禁运敌国发动「断油」：敌国工业腰斩，一年一次。管道即大炮。'},
    miracle: {n:'工业奇迹', color:'#3aa856',
      desc:'地块建设成本减半（6 库/1 PC），科技研发收益 ×1.3。匠人精神。'}
  };

  function of(c){
    if(!c) return null;
    if(c.id==='China') return 'guochao';
    if(c.id==='United States of America') return 'finance';
    if(c.id==='Russia') return 'oil';
    if(c.id==='Germany' || c.id==='Japan') return 'miracle';
    return null;
  }
  function info(c){ const t = of(c); return t ? LIST[t] : null; }

  function init(G){
    G.countries.forEach(function(c){
      c.trait = of(c);
      /* 举国体制：民主阵营天然 −20 */
      if(c.trait==='guochao' && typeof DIPLO!=='undefined'){
        G.countries.forEach(function(o){
          if(o.id!==c.id && typeof IDEO!=='undefined' && IDEO.of(o)==='dem') DIPLO.add(G,c.id,o.id,-20);
        });
      }
    });
  }

  /* 年度：举国体制 PC+2、开放封顶；印钞/断油冷却递减；通胀年衰5%、GDP侵蚀、>60飞涨 */
  function step(G){
    if(G._printCd>0) G._printCd -= 1;
    if(G._oilCd>0) G._oilCd -= 1;
    if(G.inflation>0) G.inflation = Math.max(0, G.inflation-5);
    const p = G.countries[0];
    /* M70 通胀吞噬 GDP：每年 gdp *= (1 - inflation/200)，100% 直接减半 */
    if(p && p.alive && (G.inflation||0)>0){
      p.gdp = Math.max(15, p.gdp * (1 - (G.inflation||0)/200));
    }
    if(G.inflation>60 && p && p.alive){
      /* 物价飞涨：每年动乱 +10，平民（工人/农民）力量被挤兑暴跌 */
      p.unrest = CL(p.unrest+10);
      if(p.factions){
        ['labor','rural'].forEach(function(fid){
          if(p.factions[fid]) p.factions[fid].power = Math.max(0, (p.factions[fid].power||0)*0.85);
        });
      }
      if(typeof addLog==='function') addLog(G.year,'bad','【物价飞涨】通胀破60%：动乱年增10，平民力量被挤兑！耗10 PC强压物价，否则经济崩盘。');
    }
    G.countries.forEach(function(c){
      if(!c.alive) return;
      /* M72 AI 主动印钞：打大仗/财政破产的金融国自救，自己吃通胀动乱 */
      if(c.trait==='finance' && c.ai && (c.treasury||0)<10 && (c.unrest||0)>50){
        c.treasury = (c.treasury||0)+20;
        c.unrest = CL(c.unrest+5);
        c.inflation = (c.inflation||0)+15;
      }
      if(c.inflation>0){
        c.inflation = Math.max(0, c.inflation-5);
        c.gdp = Math.max(15, c.gdp*(1-c.inflation/200));
        if(c.inflation>60){
          c.unrest = CL(c.unrest+10);
          if(c.factions){
            ['labor','rural'].forEach(function(fid){
              if(c.factions[fid]) c.factions[fid].power = Math.max(0, (c.factions[fid].power||0)*0.85);
            });
          }
        }
      }
      /* M70 内循环：开放度锁定在选定那一刻，外贸收入由 resource.step 归零 */
      if(c.openLocked && c.openLockVal!==undefined) c.open = c.openLockVal;
      if(c.trait==='guochao'){
        c.politicalCapital = (c.politicalCapital||0)+2;
        if(!c.openLocked) c.open = Math.min(40, c.open||0);
      }
    });
  }

  /* 金融霸权：印钞 */
  function printMoney(G, c){
    if(c.trait!=='finance') return {ok:false, msg:'只有金融霸权国家能印钞'};
    if(G._printCd && G._printCd>0) return {ok:false, msg:'印钞冷却中（'+G._printCd+' 年）'};
    /* M70 通胀 >50% 钱变废纸：印钞只兑现一半 */
    const payout = (G.inflation||0) > 50 ? 20 : 40;
    c.treasury = (c.treasury||0)+payout;
    c.unrest = CL((c.unrest||0)+5);
    c.printCount = (c.printCount||0)+1;
    /* M69 通胀模型：每次印钞 +15%，年衰 5% */
    G.inflation = (G.inflation||0)+15;
    G.countries.forEach(function(o){
      if(o.id!==c.id && o.alive && typeof DIPLO!=='undefined') DIPLO.add(G,c.id,o.id,-8);
    });
    G._printCd = 5;
    return {ok:true, msg:'开动印钞机：国库 +'+payout+'，通胀 +15%，全球好感 −8，国内动乱 +5（冷却5年）'};
  }

  /* M69 通胀：>30 成本等比涨价；inflMul = 1+通胀/100 */
  function inflMul(G){ return 1 + (G.inflation||0)/100; }
  function priceScale(G, base){
    if((G.inflation||0) <= 30) return base;
    return Math.max(1, Math.round(base * inflMul(G)));
  }
  /* 强压物价：耗 10 PC，通胀 −30 */
  function suppressPrice(G, c){
    if((G.inflation||0) <= 30) return {ok:false, msg:'通胀温和，无须压价'};
    if((c.politicalCapital||0) < 10) return {ok:false, msg:'政治资本不足（需10）'};
    c.politicalCapital -= 10;
    G.inflation = Math.max(0, G.inflation-30);
    c.unrest = CL(c.unrest-8);
    return {ok:true, msg:'行政强压物价：通胀 −30，动乱 −8，耗 10 PC'};
  }

  /* 能源武器：断油腰斩敌国工业 */
  function oilWeapon(G, c, enemyId){
    if(c.trait!=='oil') return {ok:false, msg:'只有能源武器国家能用'};
    const e = find(G, enemyId);
    if(!e) return {ok:false, msg:'目标不在'};
    if(G._oilCd && G._oilCd>0) return {ok:false, msg:'断油冷却中（'+G._oilCd+' 年）'};
    e.ind = Math.max(0, Math.round((e.ind||0)*0.5));
    e.unrest = CL((e.unrest||0)+6);
    G._oilCd = 3;
    return {ok:true, msg:'切断石油阀门：'+e.name+' 工业腰斩，动乱 +6（冷却3年）'};
  }

  /* 工业奇迹：建设成本 / 研发乘区查询 */
  function buildCost(c){ return of(c)==='miracle' ? 6 : 12; }
  function buildPC(c){ return of(c)==='miracle' ? 1 : 2; }
  function researchMul(c){ return of(c)==='miracle' ? 1.3 : 1; }

  /* M69 专属国策分支：同国分支互斥，一次性抉择 */
  const BRANCHES = {
    guochao: [
      {id:'road', n:'一带一路', mutex:['reform','loop'], instant:true,
       desc:'拉拢周边小国，贸易路向西向南铺开', done:{politicalCapital:8, gdpShock:0.03}},
      {id:'reform', n:'深化改开', mutex:['road','loop'], instant:true,
       desc:'放开搞活，工业与市场一起爆发', done:{ind:5, gdpShock:0.05, open:5}},
      {id:'loop', n:'内循环', mutex:['road','reform'], instant:true,
       desc:'关起门来自给自足，扛住封锁', done:{stab:8, unrest:-8}}
    ],
    finance: [
      {id:'chip', n:'科技霸权·芯片封锁', mutex:['harvest','intervene'], instant:true,
       desc:'掐住高端芯片咽喉，技术压制对手', done:{tech:6, treasury:-10}},
      {id:'harvest', n:'金融收割', mutex:['chip','intervene'], instant:true,
       desc:'印钞加吸血，全球回流', done:{treasury:25, inflation:10}},
      {id:'intervene', n:'军事干预', mutex:['chip','harvest'], instant:true,
       desc:'军费加码，炮舰开路', done:{mil:6, treasury:-10}}
    ],
    oil: [
      {id:'blackmail', n:'断供讹诈', mutex:['east','mobilize'], instant:true,
       desc:'阀门一拧，拿断油当筹码要钱', done:{treasury:15, unrest:5}},
      {id:'east', n:'向东输出', mutex:['blackmail','mobilize'], instant:true,
       desc:'管道转向东方，能源换市场', done:{gdpShock:0.04, ind:3}},
      {id:'mobilize', n:'全面战争动员', mutex:['blackmail','east'], instant:true,
       desc:'全国转入战时轨道', done:{mil:8, unrest:6, legit:-4}}
    ],
    miracle: [
      {id:'quality', n:'精工制造', mutex:['export'], instant:true,
       desc:'把品质做到极致，工业立身', done:{ind:4, tech:3}},
      {id:'export', n:'出口导向', mutex:['quality'], instant:true,
       desc:'接单生产，赚全世界的钱', done:{gdpShock:0.04, treasury:10}}
    ]
  };

  function branchNodes(c){ return BRANCHES[of(c)] || []; }
  function branchNode(c, id){
    const list = BRANCHES[of(c)] || [];
    return list.find(x=>x.id===id) || null;
  }

  /* M70 第二阶段：父分支选定后解锁的纵向延续，一次性落账 */
  const STAGE2 = {
    road:    [{id:'road_port',    n:'中欧班列扩容', desc:'班列成网，陆路贸易吃满', done:{treasury:15, gdpShock:0.03}}],
    reform:  [{id:'reform_deep',  n:'改革深水区',   desc:'要素市场化，阵痛换效率', done:{ind:4, unrest:5}}],
    loop:    [{id:'supply',        n:'全国供销社',   desc:'统购统销，物价稳住人心', done:{stab:10, unrest:-12}}],
    chip:    [{id:'chip_act',     n:'芯片法案',     desc:'国家补贴本土制程，掐对手研发', done:{treasury:-25, tech:3}}],
    harvest: [{id:'harvest2',      n:'华尔街回流',   desc:'全球资本回流接盘', done:{treasury:20, inflation:8}}],
    intervene:[{id:'intervene2',  n:'驻军协定',     desc:'基地换军费分担', done:{mil:5, treasury:-15}}],
    blackmail:[{id:'bm2',         n:'天然气长约',   desc:'锁价长约，旱涝保收', done:{treasury:12, gdpShock:0.02}}],
    east:    [{id:'east2',        n:'管道贯通',     desc:'东西管道全线打通', done:{ind:3, gdpShock:0.03}}],
    mobilize:[{id:'mob2',         n:'战时经济',     desc:'民用转军工，勒紧裤带', done:{mil:6, unrest:4}}],
    quality: [{id:'qual2',        n:'精密机床',     desc:'母机突破，工业立身', done:{tech:4, ind:3}}],
    export:  [{id:'exp2',         n:'供应链绑定',   desc:'长期订单锁死全球渠道', done:{treasury:12, gdpShock:0.03}}]
  };
  function stage2Nodes(parentId){ return STAGE2[parentId] || []; }
  function stage2Node(parentId, id){
    return (STAGE2[parentId]||[]).find(x=>x.id===id) || null;
  }

  return { LIST, of, info, init, step, printMoney, oilWeapon, buildCost, buildPC, researchMul,
          inflMul, priceScale, suppressPrice, BRANCHES, branchNodes, branchNode,
          STAGE2, stage2Nodes, stage2Node };
})();
