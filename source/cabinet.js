/* ============================================================
   三十年 · 内阁大臣（M54 官制本土化）
   职位按政体换通用/本地称呼，不再全球户部尚书；
   姓名按国家文化随机，本土为主；召见直接给政治资源，
   不是只涨忠心。无硬依赖，单独加载也能跑。
   ============================================================ */
const CABINET = (function(){

  const CL = (v,a,b)=>{ a=(a===undefined?0:a); b=(b===undefined?100:b); return Math.max(a,Math.min(b,v)); };
  const R = Math.round;
  const pick = arr => arr[Math.floor(Math.random()*arr.length)];

  function traitOf(l){ return l >= 70 ? '忠臣' : (l >= 45 ? '持中' : '墙头草'); }

  /* 职位表：按政体分组。resource 是召见直接落袋的政治资源。 */
  const POSTS_BY_REGIME = {
    '民主宪政': [
      {id:'fin', post:'财政部长', duty:'掌国库与预算', faction:'biz', res:{pc:3}, resTxt:'政治资本 +3'},
      {id:'mil', post:'国防部长', duty:'掌武装与防务', faction:'army', res:{mil:5}, resTxt:'军力 +5'},
      {id:'for', post:'外交大臣', duty:'掌邦交与使节', faction:'intel', res:{dip:1}, resTxt:'外交点 +1'},
      {id:'jus', post:'司法部长', duty:'掌法务与监察', faction:'intel', res:{corr:-2}, resTxt:'腐败 −2'}
    ],
    '自由放任': [
      {id:'fin', post:'财政部长', duty:'掌国库与预算', faction:'biz', res:{pc:3}, resTxt:'政治资本 +3'},
      {id:'mil', post:'国防部长', duty:'掌武装与防务', faction:'army', res:{mil:5}, resTxt:'军力 +5'},
      {id:'for', post:'商务大臣', duty:'掌贸易与对外', faction:'biz', res:{dip:1}, resTxt:'外交点 +1'},
      {id:'jus', post:'司法部长', duty:'掌法务与监察', faction:'intel', res:{corr:-2}, resTxt:'腐败 −2'}
    ],
    '军政府': [
      {id:'fin', post:'内务总长', duty:'民政与粮饷', faction:'old', res:{pc:3}, resTxt:'政治资本 +3'},
      {id:'mil', post:'参谋总长', duty:'掌作战与军籍', faction:'army', res:{mil:5}, resTxt:'军力 +5'},
      {id:'for', post:'政工主管', duty:'掌宣传与士气', faction:'old', res:{legit:2}, resTxt:'合法性 +2'},
      {id:'jus', post:'监察长', duty:'整肃军纪贪腐', faction:'intel', res:{corr:-2}, resTxt:'腐败 −2'}
    ],
    '神权国家': [
      {id:'fin', post:'度支主教', duty:'掌捐税与寺产', faction:'old', res:{pc:2}, resTxt:'政治资本 +2'},
      {id:'mil', post:'军事主教', duty:'掌圣战与卫戍', faction:'army', res:{mil:4}, resTxt:'军力 +4'},
      {id:'for', post:'祭司长', duty:'掌仪轨与信众', faction:'old', res:{legit:3}, resTxt:'合法性 +3'},
      {id:'jus', post:'大法官', duty:'掌教法与裁断', faction:'intel', res:{corr:-2}, resTxt:'腐败 −2'}
    ],
    '技术官僚': [
      {id:'fin', post:'规划局长', duty:'掌计划与预算', faction:'tech', res:{pc:3}, resTxt:'政治资本 +3'},
      {id:'mil', post:'技术总监', duty:'掌装备与研发', faction:'tech', res:{tech:3}, resTxt:'科技 +3'},
      {id:'for', post:'财政顾问', duty:'掌测算与稽核', faction:'biz', res:{treasury:12}, resTxt:'国库 +12'},
      {id:'jus', post:'监察专员', duty:'核账与纠偏', faction:'intel', res:{corr:-2}, resTxt:'腐败 −2'}
    ],
    '世袭君主': [
      {id:'fin', post:'内务大臣', duty:'掌民政与税赋', faction:'old', res:{pc:3}, resTxt:'政治资本 +3'},
      {id:'mil', post:'军务大臣', duty:'掌兵马与武备', faction:'army', res:{mil:5}, resTxt:'军力 +5'},
      {id:'for', post:'掌玺大臣', duty:'掌诏令与印信', faction:'old', res:{legit:2}, resTxt:'合法性 +2'},
      {id:'jus', post:'都察御史', duty:'弹劾百官风闻', faction:'intel', res:{corr:-2}, resTxt:'腐败 −2'}
    ]
  };
  const DEFAULT_POSTS = [
    {id:'fin', post:'财政大臣', duty:'掌国库与岁入', faction:'biz', res:{pc:3}, resTxt:'政治资本 +3'},
    {id:'mil', post:'军务大臣', duty:'掌兵马与武备', faction:'army', res:{mil:5}, resTxt:'军力 +5'},
    {id:'for', post:'内务大臣', duty:'掌民政与邦交', faction:'old', res:{legit:2}, resTxt:'合法性 +2'},
    {id:'jus', post:'监察御史', duty:'弹劾百官风闻', faction:'intel', res:{corr:-2}, resTxt:'腐败 −2'}
  ];

  /* 姓名池：按文化给本土姓+名，兜底用国际通用名 */
  const NAMES = {
    China: {sn:['沈','顾','陆','裴','谢','魏','柳','韩','范','程'], gn:['伯安','仲明','叔直','子文','廷玉','正卿','希孟','允修','景和','思远']},
    Germany: {sn:['Schmidt','Müller','Becker','Fischer','Schneider','Wagner'], gn:['Hans','Karl','Erich','Otto','Friedrich','Paul']},
    France: {sn:['Dubois','Martin','Bernard','Durand','Lefevre','Mercier'], gn:['Henri','Pierre','Louis','André','Marcel','René']},
    'United Kingdom': {sn:['Smith','Brown','Taylor','Wilson','Walker','Hall'], gn:['Arthur','George','Henry','Edward','James','Walter']},
    Japan: {sn:['佐藤','鈴木','高橋','田中','伊藤','渡辺'], gn:['健一','浩','正男','誠','和夫','一郎']},
    Russia: {sn:['Ivanov','Petrov','Sidorov','Kuznetsov','Volkov','Morozov'], gn:['Ivan','Alexei','Nikolai','Dmitri','Sergei','Pavel']},
    India: {sn:['Sharma','Patel','Verma','Reddy','Nair','Mehta'], gn:['Arjun','Ravi','Vikram','Sanjay','Ajay','Dev']},
    'South Korea': {sn:['Kim','Lee','Park','Choi','Jung','Kang'], gn:['Minho','Joon','Sung','Hyun','Jin','Soo']}
  };
  const FALLBACK = {sn:['Clark','Morgan','Stone','Reed','Grant','Holt'], gn:['James','Robert','John','David','Richard','Thomas']};

  function nameFor(en){
    const pool = NAMES[en] || FALLBACK;
    return pick(pool.sn) + pick(pool.gn);
  }
  function postsFor(regime){ return POSTS_BY_REGIME[regime] || DEFAULT_POSTS; }

  function seed(c){
    const posts = postsFor(c.regime);
    c.cabinet = posts.map(function(p){
      return {
        id: p.id, post: p.post, duty: p.duty, faction: p.faction,
        name: nameFor(c.id),
        loyalty: R(48 + Math.random()*24),
        res: p.res, resTxt: p.resTxt
      };
    });
    return c.cabinet;
  }
  function reseed(c){ return seed(c); }

  function ensure(c){ if(c && !c.cabinet) seed(c); return c && c.cabinet; }
  function list(c){ const b = ensure(c); return b || []; }

  /* 年度演变：忠诚度向 55 基准漂；平均高则帮你攒 PC，低则吏治腐烂 */
  function yearly(c){
    const b = ensure(c);
    if(!b) return;
    let sum = 0;
    b.forEach(function(m){
      const drift = 55 - m.loyalty;
      m.loyalty = CL(m.loyalty + drift*0.06 + (Math.random()*4 - 2), 5, 98);
      sum += m.loyalty;
    });
    const avg = sum / b.length;
    if(avg >= 62){
      c.politicalCapital = (c.politicalCapital||0) + 0.5;
    } else if(avg < 35){
      c.legit = CL((c.legit||50) - 0.8);
      c.unrest = CL((c.unrest||0) + 1.2);
      c.corr = CL((c.corr||50) + 0.8);
    }
  }

  /* 召见：耗 1 AP，忠心 +8，直接落袋该职位的政治资源 */
  function audience(G, c, idx){
    const b = ensure(c);
    const m = b[idx];
    if(!m) return {ok:false, msg:'朝中没有这位大臣'};
    if(G.ap <= 0) return {ok:false, msg:'本年行动点已用完'};
    G.ap--;
    G.picked = G.picked || [];
    G.picked.push('召见' + m.post + ' ' + m.name);
    m.loyalty = CL(m.loyalty + 8, 5, 98);
    const r = m.res || {};
    if(r.pc) c.politicalCapital = (c.politicalCapital||0) + r.pc;
    if(r.mil) c.mil = CL((c.mil||0) + r.mil);
    if(r.tech) c.tech = CL((c.tech||0) + r.tech);
    if(r.legit) c.legit = CL((c.legit||50) + r.legit);
    if(r.corr) c.corr = CL((c.corr||50) + r.corr);
    if(r.treasury) c.treasury = (c.treasury||0) + r.treasury;
    if(r.dip) G.diploAp = (G.diploAp||0) + 1;
    return {ok:true, msg:'召见 ' + m.post + ' ' + m.name + '：忠心 +8，' + m.resTxt + '。'};
  }

  return {seed, reseed, ensure, yearly, audience, list, traitOf};
})();
