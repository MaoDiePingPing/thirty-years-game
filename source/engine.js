/* ============================================================
   三十年 · 推演引擎
   1 回合 = 1 年 | 1996 起 | 默认 30 年
   ============================================================ */

const START_YEAR = 1996;
const TOTAL_YEARS = 30;

/* ---------- 政体模板 ---------- */
const TEMPLATES = {
  'unitary_syncretic': {corr:62, open:22, coh:70, legit:62, mil:55, ind:45, agr:55, tech:40},
  '民主宪政': {corr:22, open:85, coh:60, legit:78, mil:22, ind:60, agr:45, tech:65},
  '军政府':   {corr:75, open:12, coh:45, legit:40, mil:90, ind:35, agr:50, tech:30},
  '神权国家': {corr:58, open:16, coh:85, legit:70, mil:55, ind:28, agr:58, tech:25},
  '技术官僚': {corr:32, open:48, coh:55, legit:65, mil:35, ind:65, agr:40, tech:75},
  '自由放任': {corr:30, open:88, coh:40, legit:60, mil:15, ind:70, agr:35, tech:70},
  '世袭君主': {corr:60, open:28, coh:65, legit:58, mil:45, ind:42, agr:58, tech:35},
  '失败国家': {corr:80, open:35, coh:20, legit:25, mil:40, ind:15, agr:40, tech:15},
  '寡头独裁': {corr:70, open:18, coh:48, legit:35, mil:60, ind:48, agr:45, tech:38}
};

const REGIME_LIST = Object.keys(TEMPLATES);

/* 政体显示名：内部键用中性英文，UI 一律走这里翻译，不直接暴露键名 */
const REGIME_LABEL = {
  unitary_syncretic: '一元统合制',
  '民主宪政': '民主宪政',
  '军政府': '军政府',
  '神权国家': '神权国家',
  '技术官僚': '技术官僚',
  '自由放任': '自由放任',
  '世袭君主': '世袭君主',
  '失败国家': '失败国家',
  '寡头独裁': '寡头独裁'
};
function regimeLabel(r){ return REGIME_LABEL[r] || r; }

/* ---------- 行动表 ---------- */
const ACTIONS = [
  {id:'ind',    n:'投资工业', cost:12, ap:1, ef:'工业 +6（三年后见效）'},
  {id:'agr',    n:'兴修水利', cost:8,  ap:1, ef:'农业 +5，动乱 −2'},
  {id:'tech',   n:'投入科研', cost:15, ap:1, ef:'科技 +5（五年后见效）'},
  {id:'mil',    n:'扩充军备', cost:14, ap:1, ef:'军力 +7，合法性 +2，债务 +4'},
  {id:'wel',    n:'扩大福利', cost:11, ap:1, ef:'稳定 +6，合法性 +4，动乱 −5'},
  {id:'anti',   n:'反腐整肃', cost:10, ap:1, ef:'腐败 −8，但动乱 +6、合法性 −2；两年后回补'},
  {id:'open',   n:'开放市场', cost:6,  ap:1, ef:'开放 +7，科技 +2，动乱 +2'},
  {id:'ctrl',   n:'加强管控', cost:7,  ap:1, ef:'动乱 −6，开放 −6，合法性 −2'},
  {id:'dip',    n:'外交缓和', cost:5,  ap:1, ef:'国库 +3，科技 +1'},
  {id:'borrow', n:'发行国债', cost:-20,ap:1, ef:'国库 +20，债务 +16'}
];

/* ---------- 工具 ---------- */
const clamp = (v,a=0,b=100)=>Math.max(a,Math.min(b,v));
const rnd = (a,b)=>a+Math.random()*(b-a);
const pick = arr=>arr[Math.floor(Math.random()*arr.length)];

/* M78 编年史计数器：各模块埋点，终局汇总 */
function chronicleInc(G, key, n){
  if(!G) return;
  G._chronicle = G._chronicle || {warsDeclared:0,warsWon:0,vetoes:0,sanctionsHit:0,sanctionsLed:0,nukeCount:0,leftUN:false};
  G._chronicle[key] = (G._chronicle[key]||0) + (n==null?1:n);
}


/* ---------- 建国 ---------- */
function createCountry(name, regime, over, isPlayer){
  const t = Object.assign({}, TEMPLATES[regime]||TEMPLATES['unitary_syncretic'], over||{});
  const c = {
    id: 'c'+Math.random().toString(36).slice(2,9),
    name: name,
    regime: regime,
    pop: Math.round(rnd(18,75)),
    gdp: Math.round(rnd(85,140)),
    ind: t.ind, agr: t.agr, tech: t.tech, mil: t.mil,
    corr: t.corr, open: t.open, coh: t.coh,
    legit: t.legit,
    stab: 60,
    unrest: 10,
    treasury: 30,
    debt: 20,
    rigid: 0,
    gdpShock: 0,
    alive: true,
    ai: !isPlayer,
    pending: [],
    cause: null,
    hist: []
  };
  c.hist.push({g:c.gdp, s:c.stab, l:c.legit, t:c.tech});
  return c;
}

/* ---------- 新局 ---------- */
let G = null;

function buildCountry(n, isPlayer, over){
  const c = {
    id: n.en,
    name: n.cn,
    en: n.en,
    regime: n.regime,
    pop: n.pop,
    gdp: n.gdp,
    ind: n.ind, agr: n.agr, tech: n.tech, mil: n.mil,
    corr: 50, open: 50, coh: 50, legit: 50,
    stab: 55, unrest: 8,
    treasury: 30, debt: 20, rigid: 0, gdpShock: 0,
    politicalCapital: 15, fleeCapital: 0, plan: null, secretPolice: false,
    focus: {done:[], active:null, progress:0}, supply: 1, nodes: null, links: null,
    occupiedNodes: [],
    alive: true,
    ai: !isPlayer,
    pending: [],
    cause: null,
    hist: []
  };
  if(isPlayer && over) Object.assign(c, over);

  /* 每个 AI 国家的执政路线在开局时就定了，终身不变。
     这是建模同类政体的真实差异（有改革派也有强硬派），
     不是「快死了才改路线」——那种临场切换叫兜底。 */
  if(c.ai){
    const r = Math.random();
    c.aiDoctrine = r < 0.25 ? 'reform' : (r > 0.85 ? 'hard' : 'traditional');
    c.aiStyle = {};
    ACTIONS.forEach(function(a){
      c.aiStyle[a.id] = 0.6 + Math.random()*0.8;   // 个体噪声 0.6~1.4
    });
  }

  c.hist.push({g:c.gdp, s:c.stab, l:c.legit, t:c.tech});
  return c;
}

function newGame(playerEn, over){
  G = {
    year: START_YEAR,
    turn: 0,
    ap: 3,
    maxAp: 3,
    log: [],
    picked: [],
    countries: [],
    pendingModifiers: [],
    realistic: false
  };
  /* M28 现实模式：URL 带 ?realistic=1 开启，唐/明/清内廷事件与人物才进场 */
  if(typeof location !== 'undefined' && location.search && /realistic=1/.test(location.search)){
    G.realistic = true;
  }

  const pool = (typeof NATIONS !== 'undefined' && NATIONS.length) ? NATIONS : [];
  const chosen = pool.find(function(n){ return n.en === playerEn; }) || pool[0];

  if(!chosen){
    G.countries.push(buildCountry({en:'X', cn:'本国', regime:'unitary_syncretic', pop:40, gdp:100, ind:45, agr:50, tech:40, mil:45}, true, over));
  } else {
    G.countries.push(buildCountry(chosen, true, over));
    pool.forEach(function(n){
      if(n.en === chosen.en) return;
      G.countries.push(buildCountry(n, false, null));
    });
  }

  if(typeof DIPLO !== 'undefined') DIPLO.init(G);
  if(typeof UN !== 'undefined') UN.init(G);
  if(typeof IDEO !== 'undefined') IDEO.init(G);
  if(typeof SPIRITS !== 'undefined') SPIRITS.init(G);
  /* M85 随机世界线洗牌（开局开关触发，种子入档） */
  if(typeof WORLDLINE!=='undefined'){
    G.rollWorldline = !!WORLDLINE.PENDING.roll;
    G.ironman = !!WORLDLINE.PENDING.iron;
    G.dire = !!WORLDLINE.PENDING.dire;
    if(G.rollWorldline) WORLDLINE.shuffle(G, G.worldSeed);
    WORLDLINE.PENDING.roll=WORLDLINE.PENDING.iron=WORLDLINE.PENDING.dire=false;
  }
  if(typeof TRAITS !== 'undefined') TRAITS.init(G);
  if(typeof CRISIS !== 'undefined') CRISIS.init(G);
  if(typeof LEADERS !== 'undefined') LEADERS.init(G);
  G.countries.forEach(function(c){ if(typeof FACTIONS !== 'undefined') FACTIONS.init(c); });
  if(typeof CABINET !== 'undefined') CABINET.seed(G.countries[0]);
  if(typeof JOURNAL !== 'undefined') JOURNAL.init(G);
  if(typeof WAR !== 'undefined') WAR.init(G);

  const p = G.countries[0];
  /* M85 初始名次记录 + 世界线同步 + 绝境开局 */
  if(typeof ACH!=='undefined') ACH.initStartRank(G,p);
  if(typeof WORLDLINE!=='undefined') WORLDLINE.applyStart(G,p);
  /* M46 节奏平衡：初始国库翻倍，让开局有钱可花，不是干瞪眼 */
  p.treasury = Math.round(p.treasury * 2);
  /* M85 绝境：翻倍之后再砍半，净减半；两个邻国敌视 */
  if(G.dire){ p.treasury=Math.round(p.treasury/2); G.countries.forEach(function(c){ if(c.alive&&c.id!==p.id&&typeof DIPLO!=='undefined') DIPLO.add(G,c.id,p.id,-30); }); }
  addLog(START_YEAR, 'neutral',
    '推演开始。' + p.name + ' 以「' + regimeLabel(p.regime) + '」起步：人口 ' + p.pop +
    ' 百万，GDP ' + p.gdp + '，国库 ' + Math.round(p.treasury) + '，债务 ' + Math.round(p.debt) + '。');
  addLog(START_YEAR, 'neutral',
    '世界共 ' + G.countries.length + ' 国。此后每年 3 个行动点、1 个外交点。');
  return G;
}

function player(){ return G.countries[0]; }

/* ---------- 日志 ---------- */
function addLog(year, cls, text){
  G._seq = (G._seq||0) + 1;
  G.log.unshift({year, cls, text, seq:G._seq});
  if(G.log.length > 160) G.log.pop();
}

/* ---------- 延迟效果 ----------
   只存「什么时候、做什么、参数是什么」，不存函数。
   存档走 JSON，闭包存不进去——这是旧版的一个真 bug：读档后 pending 里的 fn
   变成了 undefined，到时候一点就报错。现在改成数据描述，读档照样能结算。 */
const PENDING = {};

function queue(c, years, what, data){
  c.pending.push({
    at: G.turn + years,
    kind: typeof what === 'function' ? 'fn' : String(what),
    fn: typeof what === 'function' ? what : null,
    data: data || null
  });
}

function runPending(c, p){
  if(typeof p.fn === 'function'){ p.fn(c); return; }
  const fn = PENDING[p.kind];
  if(typeof fn === 'function') fn(c, p.data);
}

/* ---------- M70 通用延迟修正队列 pendingModifiers ----------
   {triggerYear, target, effect}：到年份强制执行，不存闭包，存档可序列化。
   scheduleMod(G, 年数, effect, targetId?) 挂账；settle 到点结算。 */
function scheduleMod(G, years, effect, targetId){
  if(!G.pendingModifiers) G.pendingModifiers = [];
  G.pendingModifiers.push({ triggerYear: G.year + (years||3), target: targetId || null, effect: effect || {} });
}
function runPendingModifiers(G){
  if(!G.pendingModifiers || !G.pendingModifiers.length) return;
  G.pendingModifiers = G.pendingModifiers.filter(function(m){
    if(m.triggerYear > G.year) return true;
    const c = m.target ? G.countries.find(function(x){ return x.id===m.target; }) : G.countries[0];
    if(c && c.alive && typeof CHAIN_RUN !== 'undefined' && CHAIN_RUN.applyEffects){
      try{ CHAIN_RUN.applyEffects(c, m.effect, G, 1); }catch(e){}
    }
    /* M71 全球共用：AI 的延迟账单只进日志，不打断玩家 */
    const isMe = !m.target || m.target===G.countries[0].id;
    if(isMe && typeof addLog === 'function'){
      addLog(G.year, 'bad', '【延迟账单到期】'+(m.effect.mark||'延迟修正')+' 落账。');
    }
    return false;
  });
}

/* ---------- 执行行动：玩家与 AI 共用同一套规则 ----------
   任何人想改变国家，都必须付成本、受边际递减约束、承担刚性支出。
   不存在「AI 直接 +4 稳定」这种捷径——那叫兜底，不叫治理。 */
/* M31 现实模式专属行动：不进 ACTIONS 表，AI 不会选，只在 UI 按现实模式放开 */
const EXTRA_ACTIONS = {
  suppress:{n:'镇压闹事', cost:6,  ap:1, ef:'动乱−8，政治资本+2，腐败+2，官僚不满'},
  bribe:   {n:'收买人心', cost:10, ap:1, ef:'政治资本+2，稳定+2，动乱−2'},
  secret:  {n:'建立特务机构', cost:12,ap:1, ef:'戳破假账（信息黑箱降），官僚愤怒'},
  envoy:   {n:'遣使劳军·巡边', cost:8, ap:1, ef:'政治资本−3，两回合战报见真章'}
};

/* ---------- M35 国策树 DAG：基建打底，分叉重工业 / 军工 / 民用。
   不是一维倒计时，是有向无环图：前置没点，后面锁死。 ---------- */
const FOCUS_TREE = [
  {id:'foundation', n:'基建投资', need:8, costT:20, costPC:0, req:[],
   desc:'道路电网，给一切工业化打底', done:{ind:2, gdpShock:0.03},
   rewardTxt:'连续 8 年，每年抽国库 2.5；完工：工业 +2，短期 GDP +3%。'},
  {id:'heavy', n:'重工业', need:10, costT:30, costPC:1, req:['foundation'],
   desc:'钢厂机床，工业上一个台阶', done:{ind:6},
   rewardTxt:'前置：基建投资。连续 10 年，每年抽国库 3、政治资本 0.1；完工：工业 +6。'},
  {id:'military', n:'军工产业', need:8, costT:25, costPC:1, req:['foundation'],
   desc:'枪炮车辆，军力充实', done:{mil:6},
   rewardTxt:'前置：基建投资。连续 8 年，每年抽国库约 3.1、政治资本 0.1；完工：军力 +6。'},
  {id:'civil', n:'民用工厂', need:8, costT:25, costPC:0, req:['foundation'],
   desc:'消费品产线，民间需求转热', done:{gdpShock:0.05},
   rewardTxt:'前置：基建投资。连续 8 年，每年抽国库约 3.1；完工：短期 GDP +5%。'}
];

function focusState(c){ c.focus = c.focus || {done:[], active:null, progress:0}; return c.focus; }
function focusAvailable(c, f){
  const F = focusState(c);
  if(F.active) return false;
  if(F.done.indexOf(f.id) >= 0) return false;
  return f.req.every(r => F.done.indexOf(r) >= 0);
}
function focusStart(G, c, id){
  const F = focusState(c);
  /* M69 专属国策分支：一次性抉择，互斥 */
  if(typeof TRAITS!=='undefined'){
    const bn = TRAITS.branchNode(c, id);
    if(bn){
      if(F.active) return {ok:false, msg:'已有国策在推进，一次只能推一条'};
      if(F.done.indexOf(id)>=0) return {ok:false, msg:'该路线已选定'};
      /* M71 槽位锁死：一条路线推进中，兄弟路线不许另选 */
      if(F.branchActive && F.branchActive!==id) return {ok:false, msg:'路线「'+F.branchActive+'」已锁定，不能两边便宜都占'};
      const locked = bn.mutex.some(m=>F.done.indexOf(m)>=0 || F.active===m);
      if(locked) return {ok:false, msg:'互斥路线已选，战略只能押一边'};
      Object.keys(bn.done).forEach(k=>{
        if(k==='inflation'){ G.inflation = (G.inflation||0) + bn.done[k]; return; }
        c[k] = clamp((c[k]||0) + bn.done[k]);
      });
      /* M70 内循环：开放度锁定，外贸收入归零 */
      if(id==='loop'){
        c.openLocked = true; c.openLockVal = c.open; c.tradeCut = true;
      }
      F.branchActive = id;
      F.done.push(id);
      return {ok:true, msg:'选定路线：'+bn.n+'（'+bn.desc+'）'};
    }
    /* M70 第二阶段：父分支选定后解锁的纵向延续，占用路线槽位 */
    if(TRAITS.stage2Nodes){
      let s2 = null;
      Object.keys(TRAITS.STAGE2).forEach(function(parent){
        if(F.done.indexOf(parent)>=0){
          const n = TRAITS.stage2Node(parent, id);
          if(n) s2 = {parent:parent, n:n};
        }
      });
      if(s2){
        if(F.done.indexOf(id)>=0) return {ok:false, msg:'该延续项已选定'};
        Object.keys(s2.n.done).forEach(k=>{
          if(k==='inflation'){ G.inflation = (G.inflation||0) + s2.n.done[k]; return; }
          c[k] = clamp((c[k]||0) + s2.n.done[k]);
        });
        F.branchActive = null;
        F.done.push(id);
        return {ok:true, msg:'路线深化：'+s2.n.n+'（'+s2.n.desc+'）'};
      }
    }
  }
  const f = FOCUS_TREE.find(x => x.id === id);
  if(!f) return {ok:false, msg:'未知国策'};
  if(F.active) return {ok:false, msg:'已有国策在推进，一次只能推一条'};
  /* M71 槽位锁死：大国路线占用槽位，第二阶段落地前不许另立常规国策 */
  if(F.branchActive) return {ok:false, msg:'当前路线「'+F.branchActive+'」推进中，先完成第二阶段，不能两边便宜都占'};
  if(!focusAvailable(c, f)) return {ok:false, msg:'前置国策未完成，这条路锁着'};
  /* M54 政体锁路：神权国家不搞工业化与军工，只能先修根基 */
  if(c.regime === '神权国家' && (f.id==='heavy' || f.id==='military' || f.id==='civil')){
    return {ok:false, msg:'神权国家不搞工业化与军工，只能先修根基'};
  }
  /* M69 通胀涨价：>30% 成本等比放大 */
  const costT = (typeof TRAITS!=='undefined') ? TRAITS.priceScale(G, f.costT) : f.costT;
  const costPC = (typeof TRAITS!=='undefined') ? TRAITS.priceScale(G, f.costPC) : f.costPC;
  if(c.treasury < costT) return {ok:false, msg:'国库不足（需 '+costT+'）'};
  if((c.politicalCapital||0) < costPC) return {ok:false, msg:'政治资本不足（需 '+costPC+'）'};
  F.active = id; F.progress = 0;
  return {ok:true, msg:'启动国策：'+f.n+'（'+f.need+'年，每年抽国库 '+Math.round(costT/f.need)+'、政治资本 '+Math.round(costPC/f.need)+'）'};
}

function applyAction(c, id, isPlayer){
  const a = ACTIONS.find(x=>x.id===id) || EXTRA_ACTIONS[id];
  if(!a) return {ok:false, msg:'未知行动'};

  if(id==='secret' && c.secretPolice) return {ok:false, msg:'特务机构已经设立'};
  if(id==='envoy' && (c.politicalCapital||0) < 3) return {ok:false, msg:'政治资本不足（遣使劳军需 3）'};

  // 行动成本随经济体量放大：GDP 翻三倍，办同样的事也贵三倍
  const scale = Math.max(0.6, c.gdp/80);
  const need = a.cost > 0 ? Math.round(a.cost*scale) : 0;
  if(need > c.treasury) return {ok:false, msg:'国库不足（需 '+need+'，现有 '+Math.round(c.treasury)+'）'};

  if(a.cost > 0) c.treasury -= need;
  if(a.cost < 0) c.treasury += Math.round(-a.cost*scale);

  if(isPlayer){
    G.ap--;
    G.picked.push(a.n);
  }

  if(typeof FACTIONS !== 'undefined' && c.factions) FACTIONS.react(c, id);

  switch(id){
    case 'ind':
      queue(c, 3, 'ind');
      c.treasury = Math.max(0, c.treasury-2);
      c.indCampaign = (c.indCampaign||0) + 1;   // M23 同产业扎堆计数
      break;
    case 'agr':
      c.agr = clamp(c.agr + 5*(1-c.agr/100)); c.unrest = clamp(c.unrest-2);
      break;
    case 'tech':
      queue(c, 5, 'tech');
      break;
    case 'mil':
      c.mil = clamp(c.mil + 7*(1-c.mil/100)); c.legit = clamp(c.legit + 2*(1-c.legit/100)); c.debt += 2;
      break;
    case 'wel':
      // 边际递减：越稳的社会，再稳一点越难
      c.stab = clamp(c.stab + 6*(1-c.stab/100));
      c.legit = clamp(c.legit + 4*(1-c.legit/100));
      c.unrest = clamp(c.unrest-5);
      c.rigid = (c.rigid||0) + 1.6*Math.max(0.4, c.gdp/110);  // 福利刚性支出，按经济体量计
      break;
    case 'anti':
      const cut = 8 * (c.corr/60);   // 越低越难再降
      c.corr = clamp(c.corr-cut); c.unrest = clamp(c.unrest+4); c.legit = clamp(c.legit-2);
      c.purgeYears = (c.purgeYears||0) + 1;   // M20 高压追责计数
      queue(c, 2, 'anti');
      break;
    case 'open':
      c.open = clamp(c.open+7); c.tech = clamp(c.tech+2); c.unrest = clamp(c.unrest+2);
      break;
    case 'ctrl':
      c.unrest = clamp(c.unrest-6); c.open = clamp(c.open-6); c.legit = clamp(c.legit-2);
      break;
    case 'dip':
      c.treasury += 3; c.tech = clamp(c.tech+1);
      break;
    case 'borrow':
      c.treasury += 20; c.debt += 16;
      break;
    /* M31 现实模式：镇压/收买攒政治资本；五年计划立项；特务机构戳破假账 */
    case 'suppress':
      c.unrest = clamp(c.unrest-8);
      c.politicalCapital = (c.politicalCapital||0) + 2;
      c.corr = clamp(c.corr+2); c.legit = clamp(c.legit-1);
      c.bureaucraticApathy = clamp((c.bureaucraticApathy||0)+3);
      break;
    case 'bribe':
      c.politicalCapital = (c.politicalCapital||0) + 2;
      c.stab = clamp(c.stab+2); c.unrest = clamp(c.unrest-2);
      break;
    case 'secret':
      c.secretPolice = true;
      c.infoAsym = clamp((c.infoAsym||0)-15, 0, 100);
      c.bureaucraticApathy = clamp((c.bureaucraticApathy||0)+8);
      c.politicalCapital = (c.politicalCapital||0)+1;
      break;
    /* M38 遣使劳军：花 3 政治资本，两回合御前见真章，破除近臣粉饰 */
    case 'envoy':
      c.politicalCapital = (c.politicalCapital||0) - 3;
      if(typeof NODEGRAPH !== 'undefined') NODEGRAPH.clearVeil(c);
      break;
  }
  return {ok:true, msg:a.n+'：'+a.ef};
}

/* 延迟效果的结算器：投资工业、投入科研、反腐回补 */
PENDING.ind  = function(c){ c.ind  = clamp(c.ind  + 6*(1-c.ind/100)); };
PENDING.tech = function(c){ c.tech = clamp(c.tech + 5*(1-c.tech/100)); };
PENDING.anti = function(c){ c.corr = clamp(c.corr - 4*(c.corr/60)); c.legit = clamp(c.legit + 4); };

/* 玩家入口：只检查行动点，然后走和 AI 完全相同的 applyAction */
function doAction(id){
  const c = player();
  if(!c.alive) return {ok:false, msg:'国家已崩溃'};
  if(G.ap <= 0) return {ok:false, msg:'本年行动点已用完'};
  return applyAction(c, id, true);
}

/* ---------- 结算 ---------- */
function settle(c){
  // A5 情绪缓冲账本：本回合机制引发的失序+合法性下跌合计≤15，超出砍掉
  c._mechU = 0; c._mechL = 0;
  if(typeof SPIRITS!=='undefined') SPIRITS.apply(c);
  // 年初国库余额留作断资判据：年内募捐、补税都不能救活一个开局就空的工程。
  const preTreasury = c.treasury;
  function mechBudget(du, dl){
    const room = 15 - (c._mechU + c._mechL);
    if(room <= 0 || du + dl <= 0) return [0, 0];
    const k = Math.min(1, room/(du + dl));
    c._mechU += du*k; c._mechL += dl*k;
    return [du*k, dl*k];
  }
  /* ---------- M15 白骑士：财政入账前先判破产（国库见底+停转极值）→ 易主，不 Game Over。
     顺序在前：否则 M13 募捐把国库抬过破产线，白骑士永远进不来。 */
  c.takeoverDone = !!c.takeoverDone;
  if(!c.takeoverDone && c.treasury/Math.max(30,c.gdp) < 0.05 && c.gridlock > 80){
    c.takeoverPending = (c.takeoverPending||0) + 1;
    if(c.takeoverPending >= 1) whiteKnightTakeover(c);
  } else {
    c.takeoverPending = 0;
  }

  /* 傀儡政府发钱买忠：用年初国库余额付，当年税收救不了急。
     余额不够发 → 台面二次崩盘。交割当年（justTakeover）不扣。 */
  if(c.takeover === 'figurehead' && !c.justTakeover){
    const handout = c.gdp*0.03;
    if(c.treasury < handout){
      c.treasury = 0;
      if(typeof addLog === 'function' && G && G.year) addLog(G.year,'bad', '傀儡政府发不出买路钱，台面二次崩盘。');
      kill(c);
    } else {
      c.treasury -= handout;
      c.legit = clamp(Math.min(c.legit, 25));
      if(!c.ai && typeof addLog === 'function' && G && G.year){
        addLog(G.year,'bad', '傀儡政府靠每年发钱维持台面，合法性始终上不去。');
      }
    }
  }

  /* ---------- M13 逆向选择募捐：财政入账前见底线，一次性强征权贵 ---------- */
  c.eliteWealth = c.eliteWealth === undefined ? 60 : c.eliteWealth;
  if(!c.takeoverDone && c.treasury <= Math.max(1, c.gdp*0.02) && c.eliteWealth > 0 && !c.levyDone){
    const ask = c.gdp*0.15;
    const willingness = clamp(0.95 - 0.8*(c.eliteWealth/800), 0, 0.95);
    c.treasury += ask*willingness;
    c.eliteDistrust = (c.eliteDistrust||0) + 10 + c.eliteWealth/800*25;
    c.secedeRisk = (c.secedeRisk||0) + 0.05 + c.eliteWealth/800*0.35;
    c.levyDone = true;
    c.unrest = clamp(c.unrest + 6);
    if(typeof addLog === 'function' && G && G.year) addLog(G.year,'bad', c.name+' 向权贵强征捐输，富户装穷，实收寥寥，离心日重。');
  }

  /* M52 政治资本年度回补：年内无暴乱（动乱 < 40），安稳执政就攒 1.5 点，
     别让玩家连第一块基建砖都搬不起来。 */
  if(!c.ai && c.unrest < 40) c.politicalCapital = (c.politicalCapital||0) + 1.5;

  // 延迟效果
  c.pending = c.pending.filter(function(p){
    if(p.at > G.turn) return true;
    try{ runPending(c, p); }catch(e){ /* 坏掉的延迟项不该拖垮整局 */ }
    return false;
  });
  /* M70/M71 通用延迟修正队列（泡沫破裂等跨期账单，全球共用） */
  runPendingModifiers(G);

  /* ---------- M23 合成谬误主动链：运动式推高（当年账面虚高、税收短增）
     → 次年产能过剩、价格暴跌、地方债暴雷、失业飙升。
     触发：事件 campaignPush，或连续扎堆上马同一产业（indCampaign>=3）。 */
  if(c.campaignPush){ c.campaignBubble = 1; c.campaignPush = 0; c.frenzyCd = 5; }  // A4：触发后5年CD
  // indCampaign 只作扎堆计数位，正常投资不触发谬误；触发权在运动式号召（campaignPush）
  if(c.campaignBubble === 1){
    c.gdpShock = (c.gdpShock||0) + 0.04;
    c.bubbleRev = true;
    c.campaignBubble = 2;
  } else if(c.campaignBubble === 2){
    c.gdpShock = (c.gdpShock||0) - 0.10;
    c.invalidDebt = (c.invalidDebt||0) + c.gdp*0.10;
    c.unemployment = clamp((c.unemployment||0) + 18, 0, 100);
    c.bubbleCrash = true;   // A1：暴雷次年封账，当年税收归零，国库绝对出血
    c.treasury = Math.max(0, c.treasury - c.gdp*0.10);
    c.campaignBubble = 0;
  }
  // A4：运动式号召CD逐年递减
  c.frenzyCd = Math.max(0, (c.frenzyCd||0) - 1);
  // A1：无效债务按5%年息滚存
  if(c.invalidDebt > 0) c.invalidDebt *= 1.05;

  // 生产能力
  // 农业可用贸易替代：开放度高的国家可以进口粮食（新加坡式）
  const agrEff = Math.min(100, c.agr + c.open*0.30);
  const eff = (c.ind*0.55 + agrEff*0.45)
            * (1 - c.corr/220)
            * (0.55 + c.stab/230)
            * (0.80 + c.tech/400);
  const growth = (eff/100)*0.09 - 0.015 + (c.gdpShock||0);
  c.gdp = Math.max(15, c.gdp*(1+growth));
  // 冲击逐年消化：第一年最疼，三年后基本恢复
  c.gdpShock = (c.gdpShock||0)*0.45;
  if(Math.abs(c.gdpShock) < 0.001) c.gdpShock = 0;

  // 财政：rigid 是福利留下的刚性支出，扩了就砍不掉
  // 低收入国家的侨汇与外援：真实存在的大额转移支付，不是救助。
  // 只补收入端，不保证存活——治理很差照样会死。
  const remittance = Math.max(0, 50 - c.gdp) * 0.25;
  const rev = c.bubbleCrash ? c.gdp*0.34*0.2   // A3：封账年只留20%残留盘剥，不归零
    : c.gdp * 0.34 * (1 - c.corr/250) * (0.80 + c.open/250) * (c.bubbleRev ? 1.08 : 1) + remittance;
  if(c.bubbleRev) c.bubbleRev = false;
  if(c.bubbleCrash) c.bubbleCrash = false;
  const exp = c.gdp*0.12 + c.mil*0.05 + c.debt*0.05 + (c.rigid||0)
            + (c.stab < 40 ? c.gdp*0.02 : 0);
  c.treasury += rev - exp;
  // 财政盈余有上限：钱多到一定程度，要么被花掉，要么被分掉
  const cap = c.gdp*1.2;
  if(c.treasury > cap) c.treasury = cap + (c.treasury-cap)*0.3;

  if(c.treasury < 0){
    const short = Math.abs(c.treasury);
    c.debt += short*1.05;
    c.treasury = 0;
    c.milArrears = short > 0 ? 1 : 0;   // 本年度有硬性欠账，供 armyLoyal 判断
    // 小额赤字只是难看，长期赤字才伤合法性
    c.legit = clamp(c.legit - (c.debt/Math.max(60,c.gdp) > 1.5 ? 1.5 : 0.6));
  } else {
    c.milArrears = 0;
  }

  /* ---------- M35 国策树 DAG：在推国策每年抽 costT/need 国库 + costPC/need
     政治资本；满 need 年完工发奖；中途任一年断资直接烂尾，半拉子工程换民怨。 ---------- */
  if(c.focus && c.focus.active){
    const f = FOCUS_TREE.find(x => x.id === c.focus.active);
    if(f){
      const costT = (typeof TRAITS!=='undefined') ? TRAITS.priceScale(G, f.costT) : f.costT;
      const costPC = (typeof TRAITS!=='undefined') ? TRAITS.priceScale(G, f.costPC) : f.costPC;
      const dT = costT/f.need, dPC = costPC/f.need;
      if(preTreasury >= dT && (c.politicalCapital||0) >= dPC){
        c.treasury -= dT;
        c.politicalCapital -= dPC;
        c.focus.progress += 1;
        if(c.focus.progress >= f.need){
          c.focus.done.push(f.id);
          c.focus.active = null;
          c.focus.progress = 0;
          Object.keys(f.done).forEach(k => { c[k] = clamp((c[k]||0) + f.done[k]); });
          if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'unity');
          if(typeof addLog === 'function' && G && G.year) addLog(G.year,'good', '国策「'+f.n+'」按期完成。');
        }
      } else {
        c.focus.active = null;
        c.focus.progress = 0;
        c.gdpShock = (c.gdpShock||0) - 0.08;
        c.unrest = clamp(c.unrest+10);
        if(typeof addLog === 'function' && G && G.year) addLog(G.year,'bad', '国策「'+f.n+'」断资烂尾，半拉子工程堆在城外，民怨沸腾。');
      }
    }
  }

  /* M34 补给度：国库在则满，国库空则逐年掉，断供攻势停滞 */
  if(typeof NODEGRAPH !== 'undefined') NODEGRAPH.stepSupply(G, c);

  /* ---------- M20 防御性官僚与看守策略（双条件，缺一不触发） ----------
     高压追责（purgeYears≥1，反腐整肃年年搞）且财政激励缺失（国库发不出
     刚性支出的 1.5 倍），官员才转成看守策略。有钱发薪的健康国家反腐
     不会被误伤。maskRate 永不参与这里的判断，结算永远读真值。 */
  c.purgeYears = c.purgeYears||0;
  c.bureaucraticApathy = c.bureaucraticApathy||0;
  c.compliance = (c.compliance===undefined) ? 100 : c.compliance;
  c.gridlock = c.gridlock||0;
  c.oversightCost = c.oversightCost||0;
  var m20High = c.purgeYears >= 1;              // 先判高压，再做两年记忆衰减
  c.purgeYears = Math.max(0, c.purgeYears - 1);
  var m20Poor = c.treasury < (c.rigid||0)*1.5;
  if(m20High && m20Poor){
    c.bureaucraticApathy = clamp(c.bureaucraticApathy + 7, 0, 100);
  } else {
    c.bureaucraticApathy = clamp(c.bureaucraticApathy - 1.5, 0, 100);
  }
  if(c.bureaucraticApathy > 60){
    c.compliance = clamp(c.compliance*0.98, 0, 100);  // 新投资新担保一律等政策
    c.gridlock = clamp(c.gridlock + 0.8, 0, 100);      // 体制停转累积
  }

  /* ---------- armyLoyal 支付能力函数（暴力垄断=支付能力） ----------
     触发线原样沿用 hostile-test：arrearsRatio>0.2 连续两年 → privatized=true。
     私有化前 armyLoyal 挂合法性；私有化后挂将领资产，与 legit 脱钩。
     国库见底时私兵拒调，哗变投敌。 */
  c.armyLoyal = (c.armyLoyal===undefined) ? 55 : c.armyLoyal;
  c.arrearsYears = c.arrearsYears||0;
  c.privatized = !!c.privatized;
  c.generalAsset = c.generalAsset||0;
  var milUpkeep = c.mil*0.05;
  // 欠饷以本年度硬性赤字为准（收入已净额入库，不再按余额重复扣）
  var arrearsRatio = c.milArrears || 0;
  if(arrearsRatio > 0.2){
    c.arrearsYears += 1;
  } else {
    c.arrearsYears = 0;
    c.generalAsset = Math.min(100, c.generalAsset + 1);
  }
  if(c.arrearsYears >= 2 && arrearsRatio > 0.2) c.privatized = true;
  if(c.privatized){
    c.armyLoyal = clamp(c.generalAsset*0.6, 0, 100);
    /* 军头割据：将领资产掏空、私兵忠诚度归零，连续两年拒调，中央财政崩盘，地方各自为政。 */
    if(c.generalAsset <= 5 && c.armyLoyal <= 10){
      c.warlordYears = (c.warlordYears||0) + 1;
      if(!c.ai && typeof addLog === 'function' && typeof G !== 'undefined' && G && G.year){
        addLog(G.year, 'bad', '将领私兵无利可图，拒听调遣，一部哗变投敌。');
      }
      if(!c.takeoverDone && c.warlordYears >= 2){
        takeoverDefeat(c, 'warlord', '地方军阀联盟');
        if(typeof addLog === 'function' && G && G.year) addLog(G.year,'bad', c.name+' 中央财政崩盘，军阀割据，进入联合政府过渡，政令不出都门。');
      }
    } else {
      c.warlordYears = 0;
    }
    if(c.treasury <= 0){
      if(G && c.id===(player()&&player().id) && !G.emergencyUsed) G.offerEmergency = true;
      c.armyLoyal = 0;
      c.mil = clamp(c.mil - 20);
      c.unrest = clamp(c.unrest + 15);
    }
  } else {
    c.armyLoyal = clamp(40 + c.legit*0.5, 0, 100);
  }

  // 债务压力
  const dgr = c.debt / Math.max(60, c.gdp);
  // 真实国家能长期承受较高负债率（日本 260%），惩罚只在中高区间生效
  if(dgr > 1.5){ c.stab = clamp(c.stab-0.8); c.legit = clamp(c.legit-0.6); }
  if(dgr > 2.5){ c.stab = clamp(c.stab-1.2); c.legit = clamp(c.legit-1.0); }

  // 腐败向「制度均衡值」收敛：开放度决定天花板，反腐只能暂时压下去
  const corrTarget = 88 - c.open*0.62;      // 开放 22 → 74 ；开放 88 → 33
  c.corr = clamp(c.corr + (corrTarget - c.corr)*0.06);

  // 社会反馈（接近上限时收益递减）
  c.unrest = clamp(c.unrest + c.corr/22 + (c.stab<45?1.2:0)
                   - c.open/20 - c.stab/26 - 0.7);
  c.stab = clamp(c.stab + ((c.legit-50)*0.05 - c.unrest*0.07
                 - c.corr*0.008 + (agrEff-50)*0.012 + 1.1) * (1 - c.stab/135));
  c.legit = clamp(c.legit + ((c.stab-50)*0.055 - c.corr*0.013
                  + (c.gdp>140 ? 0.6 : 0.45)) * (1 - c.legit/130)
                  - (c.stab < 40 ? 1.2 : 0));
  c.coh = clamp(c.coh + (c.legit-50)*0.015 - c.corr*0.012);

  /* 嘴炮上台：合法性压到个位数、腐败缠身、手里还有钱发买路财 → 傀儡政府。
     比直接灭亡多苟一阵，但每年靠发钱维持，发不出就二次崩盘。 */
  if(!c.takeoverDone && c.legit <= 12 && c.legit > 4 && c.treasury > c.gdp*0.05 && c.corr >= 55){
    takeoverDefeat(c, 'figurehead', '');
    if(typeof addLog === 'function' && G && G.year) addLog(G.year,'bad', c.name+' 沦为傀儡：合法性归零边缘，只能靠发钱买忠，随时可能二次崩盘。');
  }

  // 世界行情：油价、外需、利率按国情传导（ai.js 提供）
  if(typeof AI_WORLD !== 'undefined') AI_WORLD.cycle(c);

  // 人口
  c.pop = Math.max(3, c.pop * (1 + (c.agr-50)*0.0006 + (c.stab-50)*0.0004 + 0.004 + (c.popRate||0)));

  // 存量折旧：不投资，工业和科技会锈蚀
  c.ind  = clamp(c.ind  - 0.85);
  c.tech = clamp(c.tech - 0.55);
  c.agr  = clamp(c.agr  - 0.45);
  c.mil  = clamp(c.mil  - 0.45);

  /* ---------- M21 长任固化（加码）： tenure>15 后工业/科技持续锈蚀，
     corr 增速随任期拉长而加快——头十年吃红利，十五年后板结停滞。 */
  var tenure = c.leader ? (G.year - c.leader.since) : 0;
  if(tenure > 15){
    // A3：按存量百分比扣减，任期越长基数越大掉得越快，30年内必然拐头
    c.ind = clamp(c.ind - c.ind*0.05);
    c.tech = clamp(c.tech - c.tech*0.035);
    c.corr = clamp(c.corr + 1 + (tenure - 15)*0.12);
  }

  /* M15 消化期：交割完成前 gdp 轻微拖累，逐年递减 */
  if(c.integrationYears > 0){
    c.integrationYears--;
    c.gdp = Math.max(15, c.gdp*(1-0.006));
  }

  /* ---------- 换壳=输：永久 Debuff 年度结算（三结局各自放血）。
     交割当年不放血（触发点已处理过），次年起逐年扣。 ---------- */
  if(c.takeover === 'suzerain' && !c.justTakeover){
    const tribute = Math.max(c.treasury*0.2, c.gdp*0.04);
    c.treasury = Math.max(0, c.treasury - tribute);
    c.legit = clamp(Math.min(c.legit, 45));
    c.gridlock = clamp(c.gridlock + 1);
    c.lockedActions = ['open','mil','dip'];
    if(!c.ai && typeof addLog === 'function' && G && G.year){
      addLog(G.year,'bad', c.name+' 受制于'+c.suzerainName+'，岁币上缴 '+tribute.toFixed(0)+'，外交、扩军、开放被锁。');
    }
  } else if(c.takeover === 'warlord' && !c.justTakeover){
    c.treasury = c.treasury*0.62;
    c.compliance = clamp(c.compliance*0.95);
    c.ind = clamp(c.ind*0.97);
    c.tech = clamp(c.tech*0.97);
    c.secedeRisk = (c.secedeRisk||0) + 0.03;
    if(!c.ai && typeof addLog === 'function' && G && G.year){
      addLog(G.year,'bad', '地方军阀割据，中央岁入被截留，工业科技锈蚀，政令不出都门。');
    }
  }
  c.justTakeover = false;

  /* ---------- M25/M27 余波：失业积压推高动乱侵蚀合法性；审批天花板压住科技 ---------- */
  c.unemployment = clamp(c.unemployment||0, 0, 100);
  if(c.unemployment > 20){
    const mb = mechBudget(c.unemployment*0.03, c.unemployment*0.01);  // A5：计入15点缓冲
    c.unrest = clamp(c.unrest + mb[0]);
    c.legit = clamp(c.legit - mb[1]);
  }
  c.unemployment = clamp(c.unemployment - 1.5, 0, 100);
  if(c.techCeiling !== undefined && c.tech > c.techCeiling) c.tech = c.techCeiling;
  c.oversightCapacity = c.oversightCapacity||100;

  // 派系演变
  if(typeof FACTIONS !== 'undefined' && c.factions) FACTIONS.step(c);
  if(typeof CABINET !== 'undefined' && !c.ai) CABINET.yearly(c);

  /* ---------- M54 政变轮盘：最强派系 power ≥86（坐大失控）才掀桌。
     只对玩家、只在现实模式（G.realistic）开启，AI 世界与无头回归不进这条线，
     避免一次合法性下修把苟活者再判死；动乱爆表仍走既有换壳/崩溃结局。 ---------- */
  if(G && G.realistic && !c.ai && !c.defeated && c.alive && !c._coupDone){
    const dom = (typeof FACTIONS !== 'undefined' && c.factions) ? FACTIONS.dominant(c) : null;
    if(dom && dom.power >= 86) coupRevolution(c);
  }
  /* M54 政变永久 debuff：只卡政令、缓升腐败，不动合法性，避免把苟活者再判死 */
  if(c.coupDebuff){
    c.gridlock = clamp((c.gridlock||0)+0.5);
    c.corr = clamp(c.corr + 0.5);
  }

  /* ---------- M23 合成谬误：由运动式产业政策事件触发（见事件链），
     被动重复投资不算谬误，此处只保留计数位，不主动罚 ---------- */
  c.indCampaign = c.indCampaign||0;
  c.invalidDebt = c.invalidDebt||0;

  /* ---------- M21 重复博弈破裂：预期冰封，民间投资转负、增长腰斩一档 ---------- */
  if(c.expectationIce) c.gdp = Math.max(15, c.gdp*(1-0.02));

  /* ---------- M20 停滞拖累：apathy 破线后 gridlock 压产出 ---------- */
  if(c.bureaucraticApathy > 60) c.gdp = Math.max(15, c.gdp*(1 - c.gridlock*0.0004));

  /* ---------- M24 信息黑箱：infoAsym 随停转漂移；
     maskRate 只加在渲染层，结算与支出判断永远读 c.treasury 真值 ---------- */
  c.infoAsym = clamp((c.infoAsym||0) + (c.gridlock>30 ? 1.2 : -0.4), 0, 100);
  /* M31 特务机构：年年替主子扒假账，信息黑箱缓慢回落，但官僚记仇 */
  if(c.secretPolice) c.infoAsym = clamp(c.infoAsym - 3, 0, 100);
  c.maskRate = clamp(c.infoAsym/100*0.6, 0, 0.85);

  // 兜底归一（事件会直接加减，可能越界）
  ['ind','agr','tech','mil','corr','open','coh','legit','stab','unrest']
    .forEach(k=>{ c[k] = clamp(c[k]); });
  c.debt = Math.max(0, c.debt);

  if(!c.alive) return;
  if(!c.takeoverDone && !isAlive(c)) kill(c);
}

/* M15 白骑士接管（附庸）：崩溃进度重置、洗牌班底、四十年消化期；易主而非灭亡。
   换壳=输：挂永久 suzerain 标签，每年上缴岁币，自主行动被锁，玩家必须清楚自己已经输了。 */
function whiteKnightTakeover(c){
  takeoverDefeat(c, 'suzerain', '外部资本集团');
  c.regime = '白骑士';
  c.gridlock = 20;
  c.unrest = 30;
  c.integrationYears = 40;
  c.corr = clamp(c.corr*0.6);
  c.legit = clamp(Math.max(c.legit, 35));
  c.stab = clamp(Math.max(c.stab, 35));
  c.treasury = Math.max(c.treasury, c.gdp*0.05);
  /* M29 墙头草这些年暗转出去的家产，一并算进买家的入场资本 */
  c.buyerCapital = Math.round(c.fleeCapital||0);
  if(typeof addLog === 'function' && G && G.year) addLog(G.year,'good', c.name+' 破产易主：外部势力入场接管，旧班底清算，进入四十年长期交割。'
    + (c.buyerCapital > 0 ? '朝中细软早已转去买家账上（'+c.buyerCapital+'）。' : ''));
}

/* 换壳=输：三种结局永久挂标。alive 保留（不直接 Game Over），但 defeated=true，
   年度结算按结局类型持续放血，直到二次崩盘或消化期结束。
   suzerain  外部接管 → 附庸政权：岁币上缴、合法性封顶、外交/扩军/开放被锁。
   warlord   军头割据 → 联合政府：中央岁入被截留、政令不出都门、离心累积。
   figurehead 嘴炮上台 → 傀儡政府：合法性封顶，每年发钱买忠，发不出钱就二次崩盘。 */
function takeoverDefeat(c, kind, name){
  c.takeover = kind;
  c.takeoverDone = true;
  c.defeated = true;
  c.suzerainName = name || '';
  c.justTakeover = true;   // 交割当年不放血，次年起年度 Debuff 生效
  c.alive = true;
  c.cause = null;
  /* M36 触发当年就把禁行按钮锁死，不等次年结算 */
  if(kind === 'suzerain') c.lockedActions = ['open','mil','dip'];
  if(kind === 'warlord'){
    c.regime = '联合政府';
    c.compliance = 25;
    c.gridlock = 70;
    c.unrest = 55;
    c.secedeRisk = (c.secedeRisk||0) + 0.6;
    c.legit = clamp(Math.min(c.legit, 30));
    c.treasury = c.treasury*0.6;
  } else if(kind === 'figurehead'){
    c.regime = '傀儡政府';
    c.legit = 18;
    c.corr = clamp(Math.max(c.corr, 80));
    c.unrest = 45;
  }
}

/* M54 政变轮盘：动乱爆表或某派系坐大到失控，旧政权被掀翻但游戏不死。
   政体强制切换，合法性垫底、内阁大换血，带永久 debuff 继续苟。
   只对玩家触发，AI 世界不进这条线，保住回归基线。 */
const COUP_REGIMES = ['军政府','神权国家','技术官僚','寡头独裁'];
function coupRevolution(c){
  if(c._coupDone || c.defeated || !c.alive) return false;
  /* M77 政变成功即分裂：玩家方进入内战，叛军割据半壁 */
  if(typeof CIVIL !== 'undefined' && !c.ai && G){
    var cr = CIVIL.start(G, '政变');
    if(cr && cr.ok){ c._coupDone = true; if(typeof raiseAlert==='function') raiseAlert(G,'⚡ 政变爆发','派系武装夺权，国家一分为二，内战开始。镇压或覆灭，在此一举。'); return true; }
  }
  const alt = COUP_REGIMES.filter(r => r !== c.regime);
  const next = alt[Math.floor(Math.random()*alt.length)];
  c._coupDone = true;
  c.coupDebuff = true;
  c.regime = next;
  c.legit = clamp(40);
  c.unrest = clamp(30);
  c.corr = clamp(c.corr + 6);
  c.treasury = c.treasury*0.8;
  c.gridlock = clamp((c.gridlock||0)+20);
  if(typeof CABINET !== 'undefined' && CABINET.reseed) CABINET.reseed(c);
  if(typeof addLog === 'function' && G && G.year) addLog(G.year,'bad',
    '政变！旧朝被掀翻，' + regimeLabel(next) + '上台。合法性 40，内阁大换血，此后政令卡顿、年年失血。');
  if(typeof raiseAlert==='function') raiseAlert(G,'⚡ 政变成功','旧朝被掀翻，'+regimeLabel(next)+'上台，合法性跌到40，政令卡顿、年年失血。');
  return true;
}

function isAlive(c){
  if(c.stab <= 8) return false;
  if(c.legit <= 6) return false;
  if(c.debt / Math.max(60, c.gdp) > 4.0) return false;
  return true;
}

function kill(c){
  if(!c.alive) return;
  c.alive = false;
  let cause = '综合衰竭';
  if(c.stab <= 8) cause = '社会失序';
  else if(c.legit <= 6) cause = '合法性耗尽';
  else if(c.debt/Math.max(60,c.gdp) > 4.0) cause = '债务违约';
  c.cause = cause;
  if(typeof addLog === 'function' && G && G.year) addLog(G.year, 'bad', c.name + ' 崩溃。死因：' + cause + '。');
}

/* ---------- AI：政体决定战略倾向，不决定特权 ----------
   旧版 AI 有四条「快死了就 +4 稳定」的救火分支，那是直接注入数值，
   玩家做不到。现在 AI 只能像玩家一样选行动、付成本、承担后果。 */
const AI_BIAS = {
  'unitary_syncretic': {ind:3.0, agr:2.0, tech:2.2, mil:2.5, wel:1.5, anti:2.5, open:0.4, ctrl:2.6, dip:1.0, borrow:0.6},
  '民主宪政': {ind:1.6, agr:1.0, tech:2.2, mil:0.7, wel:2.6, anti:1.2, open:2.4, ctrl:0.3, dip:1.8, borrow:0.8},
  '军政府':   {ind:1.8, agr:1.0, tech:1.0, mil:4.0, wel:0.6, anti:1.0, open:0.3, ctrl:3.0, dip:0.5, borrow:1.2},
  '神权国家': {ind:0.8, agr:2.6, tech:0.7, mil:1.8, wel:1.8, anti:1.2, open:0.3, ctrl:2.8, dip:0.8, borrow:0.6},
  '技术官僚': {ind:2.8, agr:1.0, tech:3.4, mil:0.6, wel:1.8, anti:1.6, open:1.8, ctrl:0.5, dip:1.4, borrow:0.5},
  '自由放任': {ind:2.2, agr:0.8, tech:1.8, mil:0.4, wel:0.6, anti:0.6, open:3.2, ctrl:0.2, dip:2.0, borrow:1.4},
  '世袭君主': {ind:1.4, agr:2.0, tech:0.8, mil:2.4, wel:1.8, anti:0.8, open:0.6, ctrl:2.2, dip:1.2, borrow:0.7},
  '失败国家': {ind:0.4, agr:0.8, tech:0.3, mil:2.8, wel:0.4, anti:0.4, open:0.5, ctrl:2.0, dip:0.5, borrow:3.0}
};

/* 处境修正只改变「想做什么」的概率，不改变「做到什么」的结果 */
function aiWeights(c){
  const b = AI_BIAS[c.regime] || {};
  const dgr = c.debt / Math.max(60, c.gdp);
  const scale = Math.max(0.6, c.gdp/80);
  const w = {};

  ACTIONS.forEach(function(a){
    let v = b[a.id] !== undefined ? b[a.id] : 1;

    // 执政路线：开局固定，终身不改。改革派付开放的社会代价，强硬派付僵化的代价。
    if(c.aiDoctrine === 'reform'){
      if(a.id==='open') v *= 3.5;
      if(a.id==='anti') v *= 2.0;
      if(a.id==='tech') v *= 2.0;
      if(a.id==='ctrl') v *= 0.25;
    } else if(c.aiDoctrine === 'hard'){
      if(a.id==='ctrl') v *= 2.0;
      if(a.id==='mil')  v *= 2.0;
      if(a.id==='open') v *= 0.25;
    }
    if(c.aiStyle && c.aiStyle[a.id]) v *= c.aiStyle[a.id];

    if(c.stab < 35)     v *= a.id==='wel' ? 2.5 : (a.id==='ctrl' ? 2 : 0.7);
    if(c.corr > 65)     v *= a.id==='anti' ? 2.2 : 1;
    if(c.unrest > 45)   v *= a.id==='ctrl' ? 1.8 : (a.id==='wel' ? 1.4 : 1);
    // 举债判断：债务一过 0.8 就收手，不要等滚成雪球才后悔
    if(dgr > 0.8) v *= a.id==='borrow' ? 0.08 : 1;
    if(c.treasury < 15) v *= a.id==='borrow' ? (dgr > 0.8 ? 0.3 : 1.3) : 0.7;
    if(c.gdp < 40)      v *= (a.id==='ind'||a.id==='agr') ? 1.5 : 1;
    if(c.open > 80)     v *= a.id==='open' ? 0.2 : 1;
    if(c.ind > 85)      v *= a.id==='ind' ? 0.3 : 1;
    if(c.tech > 85)     v *= a.id==='tech' ? 0.3 : 1;
    if(c.mil > 85)      v *= a.id==='mil' ? 0.3 : 1;
    if(c.stab > 90)     v *= a.id==='wel' ? 0.4 : 1;

    // 付不起就不选。没有例外，没有赊账，没有免费注入。
    const cost = a.cost > 0 ? Math.round(a.cost*scale) : 0;
    if(cost > c.treasury) v = 0;

    w[a.id] = Math.max(0, v);
  });
  return w;
}


function aiFocus(G, c){
  const F = focusState(c);
  if(F.active || F.branchActive) return;
  if((c.treasury||0) < 30) return;
  let pick = null;
  if(F.done.indexOf('foundation') < 0) pick = 'foundation';
  else {
    const opts = ['heavy','military','civil'].filter(function(id){
      const f = FOCUS_TREE.find(x=>x.id===id);
      return f && focusAvailable(c, f);
    });
    if(opts.length) pick = opts[Math.floor(Math.random()*opts.length)];
  }
  if(pick) focusStart(G, c, pick);
}

/* M80 内阁自动代政：委任托管 / 国策自动接续 / 使馆自动签约 */
function autoGovern(G){
  const p = player();
  if(!p || !p.alive) return;
  if(G.regent){ aiAct(p); }
  /* autoFund：当前国策完工后自动接手下一条可建国策，不用年年点 */
  if(G.autoFund && p.focus && !p.focus.active && !p.focus.branchActive){
    const next = FOCUS_TREE.find(function(f){ return focusAvailable(p, f); });
    if(next) focusStart(G, p, next.id);
  }
  /* autoDiplo：关系>0 的对象自动补贸易协定（续约/建立） */
  if(G.autoDiplo && typeof DIPLO!=='undefined'){
    G.pact = G.pact || {};
    G.countries.forEach(function(o){
      if(!o.alive || o.id===p.id) return;
      if(DIPLO.get(G,p.id,o.id) <= 0) return;
      G.pact[[p.id,o.id].sort().join('-')] = true;
    });
  }
}

/* M80 紧急状态兜底：国库归零(非核战)时停摆一年换债务减免，不灭国 */
function emergencyShutdown(G){
  const p = player();
  if(!p || !p.alive) return {ok:false, msg:'无国可救'};
  p.debt = 0;
  p.shutdownYears = 1;
  p.stab = clamp(15); p.legit = clamp(15); p.treasury = 5;
  p.unrest = clamp(50);
  if(typeof addLog==='function') addLog(G.year,'bad','【紧急状态】政府停摆一年换债务减免：全属性压到地板，债务一笔勾销，国家不灭。');
  return {ok:true, msg:'政府停摆一年，债务清零，国家苟延残喘但未亡'};
}
function aiAct(c){
  if(!c.alive) return;
  const times = Math.random() < 0.45 ? 2 : 1;   // 与玩家的 2 个行动点同量级
  for(let i=0;i<times;i++){
    const w = aiWeights(c);
    const total = ACTIONS.reduce(function(s,a){ return s+w[a.id]; }, 0);
    if(total <= 0) return;
    let r = Math.random()*total, id = null;
    for(let j=0;j<ACTIONS.length;j++){
      r -= w[ACTIONS[j].id];
      if(r <= 0){ id = ACTIONS[j].id; break; }
    }
    if(!id || !applyAction(c, id, false).ok) return;
  }
}

/* ---------- 年度事件 ---------- */
const EVENTS = [
  {c:k=>k.open<30, w:3, t:'坏消息被层层软化，决策层对真实状况一无所知。',
   f:k=>{k.legit-=1.5; k.corr+=2;}},
  {c:k=>k.corr>65, w:3, t:'一项本应公开招标的工程被内定，中标方资质存疑。',
   f:k=>{k.legit-=2; k.treasury-=4;}},
  {c:k=>k.ind<40, w:2, t:'制造业订单外流，工厂开工不足。',
   f:k=>{k.gdp*=0.985; k.unrest+=3;}},
  {c:k=>k.stab<45, w:3, t:'多地出现小规模聚集，要求改善待遇。',
   f:k=>{k.legit-=2; k.unrest+=4;}},
  {c:k=>k.debt/Math.max(60,k.gdp)>1.5, w:3, t:'主权信用评级下调，融资成本上升。',
   f:k=>{k.gdp*=0.99; k.stab-=2;}},
  {c:k=>k.tech>65, w:2, t:'一项技术突破带来产业升级。',
   f:k=>{k.gdp*=1.02; k.legit+=2;}},
  {c:k=>k.open>70, w:2, t:'外资进入，带来就业与技术溢出。',
   f:k=>{k.gdp*=1.018; k.ind+=2;}},
  {c:k=>k.agr<40, w:2, t:'粮食减产，物价上行。',
   f:k=>{k.stab-=3; k.unrest+=4;}},
  {c:k=>k.mil>75, w:2, t:'军费挤压民生支出，社会不满上升。',
   f:k=>{k.stab-=3; k.legit-=1.5;}},
  {c:k=>(k.gridlock||0)>35, w:2, t:'层层加派监督机构，查人的衙门比干活的衙门还多。',
   f:k=>{ k.oversightCost = Math.min(100,(k.oversightCost||0)*1.5||10); k.treasury = Math.max(0,k.treasury - k.oversightCost*2); }},
  {c:k=>k.pop>70, w:1, t:'人口老龄化初现，劳动力供给趋紧。',
   f:k=>{k.gdp*=0.995; k.debt+=3;}},
  {c:k=>true, w:2, t:'外部市场波动，出口承压。',
   f:k=>{k.gdp*=0.993;}},
  {c:k=>true, w:1, t:'气候灾害造成农业损失。',
   f:k=>{k.agr-=3; k.gdp*=0.99;}}
];

function yearlyEvent(){
  G.countries.forEach(function(c){
    if(!c.alive) return;
    if(Math.random() > 0.55) return;
    const pool = EVENTS.filter(e=>e.c(c));
    if(!pool.length) return;
    let tot = pool.reduce((s,e)=>s+e.w,0);
    let r = Math.random()*tot, chosen = pool[0];
    for(let i=0;i<pool.length;i++){
      r -= pool[i].w;
      if(r <= 0){ chosen = pool[i]; break; }
    }
    /* M80 国运护盾：简单模式每5年补一格，免疫一次随机天灾/暗杀 */
    var isP = c.id === (player()&&player().id);
    if(isP && G.easy && ((G.year-START_YEAR)%5===0)) c.shield = Math.max(c.shield||0,1);
    if(isP && (c.shield||0)>0){ c.shield--; chosen = null; }
    if(chosen) chosen.f(c);
    ['ind','agr','tech','mil','corr','open','coh','legit','stab','unrest']
      .forEach(k=>{ c[k] = clamp(c[k]); });
    c.debt = Math.max(0, c.debt);
    if(chosen && !c.ai) addLog(G.year, 'neutral', chosen.t);
  });
}

/* ---------- 结束一年 ---------- */
function endYear(){
  if(!G) return null;
  // 结局已经出过了，再点也不该多走一年（连点两下曾经多跑一年）
  if(G.over) return {end:true, over:!player().alive, timeUp:true, yearLogs:[]};
  const p = player();
  const snapshot = {year:G.year, gdp:p.gdp, stab:p.stab, legit:p.legit,
    treasury:p.treasury, pop:p.pop||0, alive:G.countries.filter(function(c){return c.alive;}).length};
  const mark = G._seq || 0;
  /* M80 委任统治：连续3回合没操作自动交AI托管，玩家可手动收回 */
  if(!G.regent){
    if(!G.picked || G.picked.length===0) G.idleTurns=(G.idleTurns||0)+1; else G.idleTurns=0;
    if(G.idleTurns>=3) G.regent=true;
  }

  G.countries.forEach(function(c){
    if(!c.alive) return;
    settle(c);
    if(c.alive && c.ai) aiAct(c);
    if(c.alive && c.ai) aiFocus(G, c);
  });
  autoGovern(G);
  G.turn++;
  G.year++;
  G.ap = G.maxAp;
  G.picked = [];

  yearlyEvent();

  if(typeof DIPLO !== 'undefined'){
    DIPLO.applyPacts(G);
    DIPLO.resolveEvents(G);
    DIPLO.step(G);
  }
  if(typeof UN !== 'undefined') UN.step(G);
  if(typeof REVENTS!=='undefined') REVENTS.step(G);
  if(typeof AMBITION!=='undefined') AMBITION.step(G);
  if(typeof M82CHAINS!=='undefined') M82CHAINS.step(G);
  /* M84 成就评估 + 核冬天/沙盒压力 */
  if(typeof ACH!=='undefined') ACH.check(G, player());
  if(typeof ACH!=='undefined') ACH.setFinalRank(G, player());
  if(typeof ENDINGS!=='undefined' && !G._ending) G._ending = ENDINGS.evaluate(G);
  if(typeof NW!=='undefined') NW.step(G);
  if(typeof DECISIONS!=='undefined') G.countries.forEach(function(c){ if(c.alive) DECISIONS.advance(G,c); });
  /* M82 年度史诗长卷写入编年史顶部 */
  if(typeof NARRATIVE!=='undefined' && NARRATIVE.generateChronicle){
    const _p = player();
    if(_p && _p.alive){
      G.chronicleLog = G.chronicleLog || [];
      G.chronicleLog.unshift({year:G.year, text:NARRATIVE.generateChronicle(G,_p,G.year,snapshot)});
      if(G.chronicleLog.length>60) G.chronicleLog.length=60;
    }
  }

  if(typeof WAR !== 'undefined') WAR.step(G);
  if(typeof CIVIL !== 'undefined') CIVIL.step(G);
  if(typeof IG !== 'undefined') IG.stepVassals(G);
  if(typeof TECH !== 'undefined') G.countries.forEach(function(c){ TECH.annualBackward(G,c); });
  if(typeof RES !== 'undefined') RES.step(G);
  if(typeof INTEL !== 'undefined') INTEL.step(G);
  if(typeof GLOBAL !== 'undefined') GLOBAL.step(G);
  if(typeof TRAITS !== 'undefined') TRAITS.step(G);
  if(typeof ERA !== 'undefined') ERA.step(G);
  if(typeof CHAIN_RUN !== 'undefined') CHAIN_RUN.maybe(G);
  if(typeof CRISIS !== 'undefined') CRISIS.stepAI(G);
  if(typeof JOURNAL !== 'undefined') JOURNAL.step(G);
  if(typeof LEADERS !== 'undefined') LEADERS.step(G);

  G.countries.forEach(function(c){
    if(c.alive) c.hist.push({g:c.gdp, s:c.stab, l:c.legit, t:c.tech});
  });
  /* M78 终局档案：逐年攒玩家的开放度/动乱/军力/声望，供五维雷达取平均 */
  const pForM78 = player();
  if(pForM78 && pForM78.alive){
    G._m78 = G._m78 || {open:[], unrest:[], mil:[], prestige:[]};
    G._m78.open.push(pForM78.open||50);
    G._m78.unrest.push(pForM78.unrest||0);
    G._m78.mil.push(pForM78.mil||0);
    G._m78.prestige.push(pForM78.globalPrestige||0);
  }

  const pNow = player();
  const over = !pNow.alive;
  /* M80 沙盒模式：取消三十年上限，不触发强制终局 */
  const timeUp = !G.sandbox && G.year >= START_YEAR + TOTAL_YEARS;

  const yearLogs = G.log.filter(function(l){ return (l.seq||0) > mark; });

  var jPending = (typeof JOURNAL !== 'undefined') ? JOURNAL.pendingList(G) : [];
  if(over || timeUp){
    G.over = true;
    return {end:true, snapshot, over, timeUp, yearLogs:yearLogs, journalPending:jPending};
  }
  return {end:false, snapshot, yearLogs:yearLogs, journalPending:jPending};
}

/* ---------- 结局 ---------- */
/* M78 五维档案：政治（统合↔开放）/经济（计划↔市场）/外交（孤立↔霸权）/社会（维稳↔动乱）/军事（裁军↔军国） */
function m78Radar(p){
  const A = G._m78 || {};
  const avg = function(arr, fallback){
    if(!arr || !arr.length) return fallback;
    return arr.reduce(function(s,x){ return s+x; },0)/arr.length;
  };
  const open = avg(A.open, p.open||50);
  const unrest = avg(A.unrest, p.unrest||0);
  const mil = avg(A.mil, p.mil||0);
  const prestige = avg(A.prestige, p.globalPrestige||0);
  const pol = clamp(open,0,100);
  const eco = clamp(open*0.65 + (100-(p.corr||0))*0.35,0,100);
  const dip = clamp(prestige + (G.unMember?15:0) + Object.keys(G.alliance||{}).length*5,0,100);
  const soc = clamp(unrest,0,100);
  const maw = clamp(mil + (p.wartimeEconomy?25:0),0,100);
  return {
    axes:[
      {n:'政治', l:'统合 ↔ 开放', v:pol},
      {n:'经济', l:'计划 ↔ 市场', v:eco},
      {n:'外交', l:'孤立 ↔ 霸权', v:dip},
      {n:'社会', l:'维稳 ↔ 动乱', v:soc},
      {n:'军事', l:'裁军 ↔ 军国', v:maw}
    ]
  };
}

/* M78 任务三：国家编年史——三十年极端行为清单 */
function m78Chronicle(G, p){
  const c = G._chronicle || {};
  const rows = [];
  rows.push({k:'战争', v:'发动 '+(c.warsDeclared||0)+' 次，打赢 '+(c.warsWon||0)+' 次'});
  rows.push({k:'核武', v:(c.nukeCount||0)>0 ? '按下核按钮 '+(c.nukeCount||0)+' 次' : '未动核按钮'});
  rows.push({k:'安理会', v:'行使一票否决 '+(c.vetoes||0)+' 次；牵头制裁 '+(c.sanctionsLed||0)+' 次，被全球制裁 '+(c.sanctionsHit||0)+' 次'});
  rows.push({k:'联合国', v:c.leftUN ? '中途退群，另立门户' : '始终在联'});
  const pol = [];
  const F = (p.focus && p.focus.done) || [];
  F.forEach(function(id){
    let nm = id;
    if(typeof TRAITS!=='undefined' && TRAITS.branchNode){ const bn = TRAITS.branchNode(p,id); if(bn && bn.n) nm = bn.n; }
    if(typeof FOCUS_TREE!=='undefined'){ const ft = FOCUS_TREE.find(x=>x.id===id); if(ft) nm = ft.n; }
    pol.push(nm);
  });
  rows.push({k:'大国国策', v: pol.length ? pol.join('、') : '未选大国专属路线'});
  let death = null;
  if(!p.alive){
    if(p.cause==='内战失败') death='内战被叛军推翻，首都陷落。';
    else if(p.defeated && p.takeover==='suzerain') death='被'+(p.suzerainName||'外部势力')+'恶意并购，沦为附庸托管。';
    else if(p.defeated && p.takeover==='warlord') death='军头带兵割据，联合政府取而代之，政令不出都门。';
    else if(p.defeated && p.takeover==='figurehead') death='合法性全靠发钱买忠维持，面具碎裂。';
    else death='经济与社会矛盾累积，政权瓦解（死因：'+(p.cause||'未知')+'）。';
  }
  if(death) rows.push({k:'死因', v:death});
  return rows;
}

/* M78 任务四：动态墓志铭——按称号与关键数据挑一句 */
function m78Epitaph(p, rank, gdpGrowth){
  if(p.nukesUsed && p.alive) return '他保住了国家的版图，代价是全世界都变成了辐射废土。';
  if(p.defeated && p.takeover==='suzerain') return '他签下了三十份城下之盟，最终发现连自己的办公桌都是租来的。';
  if(rank==='绿色乌托邦' && gdpGrowth<10) return '他让所有人都过上了幸福的生活，只要大家都不吃饭。';
  if(rank==='超级大国') return '他踩着一地碎骨走上王座，历史由他书写，也由他粉饰。';
  if(p.alive) return '他在这台绞肉机里撑了三十年，没崩盘，这就已经是个奇迹了。';
  return '史书翻过这一页时，只留下一个国号和一行生卒年。';
}

/* M78 P 社式称号：终局截面命中才给，普通国度退回原成长评级 */
function m78Rank(p, gdpGrowth){
  const startG = p.hist && p.hist[0] ? p.hist[0].g : p.gdp;
  if(p.nukesUsed && p.gdp < startG*0.5)
    return {rank:'核废土', note:'你按下了核按钮，又在报复与制裁里被打回石器时代。国土还在，文明不在了。'};
  if(gdpGrowth > 150 && (p.tech||0) >= 70 && (p.globalPrestige||0) >= 70)
    return {rank:'超级大国', note:'GDP 翻了两倍半，科技领跑，声望压满。牌桌上你是发牌的那个人。'};
  if((p.tech||0) >= 65 && (p.open||50) <= 25 && (p.unrest||0) <= 25)
    return {rank:'赛博朋克极权地狱', note:'科技爬到顶，窗户焊死，动乱被高压摁在地板下。灯火通明，没有人自由。'};
  if((p.legit||0) >= 70 && (p.ind||100) <= 30 && (p.open||0) >= 50 && (p.unrest||0) <= 30)
    return {rank:'绿色乌托邦', note:'去工业化之后，高合法性、高开放，社会自己运转。这局没走铁与血。'};
  if((p.legit||100) <= 25 && (p.unrest||0) >= 60)
    return {rank:'濒临解体', note:'合法性见底，动乱爆表，版图正在一块块撕掉。再多撑一年都是奇迹。'};
  return null;
}

function finalReport(){
  const p = player();
  const gdpGrowth = ((p.gdp/p.hist[0].g)-1)*100;
  const aliveCount = G.countries.filter(c=>c.alive).length;
  const years = p.alive ? (G.year - START_YEAR) : (G.year - START_YEAR);
  const radar = p.alive ? m78Radar(p) : null;
  const rank = p.alive ? m78Rank(p, gdpGrowth) : null;
  const chronicle = m78Chronicle(G, p);
  const epitaph = m78Epitaph(p, rank && rank.rank, gdpGrowth);
    
  let title, verdict;
  if(p.defeated && p.takeover === 'suzerain'){
    title = '附庸政权';
    verdict = '第 ' + years + ' 年，' + (p.suzerainName||'外部势力') + ' 入场接管。你保住了王座的名分，' +
      '但岁币年年上缴，合法性被压在天花板下，自主行动被锁死。这不是统治，是托管。';
  } else if(p.defeated && p.takeover === 'warlord'){
    title = '军阀割据';
    verdict = '第 ' + years + ' 年，中央军权旁落，军头带兵割据，联合政府取而代之。' +
      '岁入被层层截留，政令不出都门。王朝还在牌位上，王朝已经没了。';
  } else if(p.defeated && p.takeover === 'figurehead'){
    title = '傀儡政府';
    verdict = '第 ' + years + ' 年，合法性全靠发钱买忠维持。面具还戴着，' +
      '钱袋子一空，二次崩盘就在眼前。';
  } else if(!p.alive){
    title = '国家崩溃';
    verdict = '它在第 ' + years + ' 年解体。死因：' + p.cause +
      '。这不是某一件大事造成的，是同一类问题重复发生，而每一次都没有被纠正。';
  } else if(gdpGrowth > 150){
    title = '跨越';
    verdict = '三十年，GDP 增长 ' + gdpGrowth.toFixed(0) +
      '%。它跨过了那道坎。但要注意：跨越的决定性因素，往往是「犯错后能改」，而不是「从不犯错」。';
  } else if(gdpGrowth > 55){
    title = '维持';
    verdict = '三十年，GDP 增长 ' + gdpGrowth.toFixed(0) +
      '%。它稳住了，但没有突破。这类国家的典型特征是：账面还行，体感变差。';
  } else if(gdpGrowth > 10){
    title = '停滞';
    verdict = '三十年，GDP 增长 ' + gdpGrowth.toFixed(0) +
      '%。它没有崩，但也没有前进。而一个长期停滞的系统，最危险的地方是它看起来还算正常。';
  } else {
    title = '倒退';
    verdict = '三十年，GDP 只增长 ' + gdpGrowth.toFixed(0) +
      '%。它没崩，但比三十年前更穷了。这种结局很少上头条，因为它每年只退一点点。';
  }

  /* M78 称号命中：P 社式头衔压过成长评级，判定语接在原 verdict 前 */
  if(rank){
    title = rank.rank;
    verdict = rank.note + ' ' + verdict;
  }

  return {
    title, verdict,
    gdpGrowth, aliveCount,
    finalGdp: p.gdp, finalStab: p.stab, finalLegit: p.legit,
    finalCorr: p.corr, finalTech: p.tech, finalDebt: p.debt,
    cause: p.cause,
    radar: radar, rank: rank,
    chronicle: chronicle, epitaph: epitaph,
    marks: (p.marksLog || []).slice(),
    world: G.countries.filter(c=>!c.alive).map(function(c){ return c.name + '·' + c.cause; })
  };
}


/* M79 紧急通报队列：核弹/政变/联合国决议/世界大战，强制顶格弹出 */
function raiseAlert(G, title, msg){
  if(!G) return;
  if(!G._alerts) G._alerts = [];
  G._alerts.push({title:title, msg:msg});
}
/* ---------- 存档：版本号校验 + 坏档清洗 ---------- */
const SAVE_KEY = 'thirty_years_save_v1';
const SAVE_VERSION = 2;
function saveGame(){
  try{ localStorage.setItem(SAVE_KEY, JSON.stringify({v:SAVE_VERSION, data:G})); }catch(e){}
}
/* M79 坏档清洗：NaN→0、补齐新结构默认，杜绝读档后 undefined/NaN */
function sanitizeSave(s){
  if(!s) return;
  /* 顶层缺失键补默认 */
  s.inflation = typeof s.inflation === 'number' ? s.inflation : 0;
  s.boughtVotes = s.boughtVotes || {};
  s._chronicle = s._chronicle || {};
  s._m78 = s._m78 || {open:[],unrest:[],mil:[],prestige:[]};
  s.worldTension = typeof s.worldTension === 'number' ? s.worldTension : 0;
  (s.countries||[]).forEach(function(c){
    if(!c) return;
    c.focus = c.focus || {done:[],active:null,progress:0,branchActive:null};
    if(!Array.isArray(c.focus.done)) c.focus.done = [];
    c.hist = Array.isArray(c.hist) ? c.hist : [];
    ['treasury','politicalCapital','gdp','stab','legit','ind','agr','tech','mil','corr','open','unrest','debt','intel','globalPrestige']
      .forEach(function(k){ if(typeof c[k] !== 'number' || isNaN(c[k])) c[k] = 0; });
    /* 递归清掉对象里的 NaN */
    (function scrub(o){
      if(!o || typeof o !== 'object') return;
      Object.keys(o).forEach(function(k){
        const v = o[k];
        if(typeof v === 'number' && isNaN(v)) o[k] = 0;
        else if(v && typeof v === 'object') scrub(v);
      });
    })(c);
  });
}
function loadGame(){
  try{
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY)||'null');
    if(!raw) return false;
    /* 版本号校验：带版本号但版本不符直接拒收，避免新旧存档结构串味 */
    if(raw.v && raw.v !== SAVE_VERSION) return false;
    const s = raw.v ? raw.data : raw;
    if(s && s.countries && s.countries.length){
      if(s.ironman) return false; /* M85 铁人模式禁止读档/SL */
      sanitizeSave(s);
      G = s;
      if(typeof JOURNAL !== 'undefined') JOURNAL.ensure(G);
      if(typeof WAR !== 'undefined') WAR.ensure(G);
      return true;
    }
  }catch(e){}
  return false;
}
function clearSave(){ try{ localStorage.removeItem(SAVE_KEY); }catch(e){} }
