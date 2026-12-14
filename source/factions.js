/* ============================================================
   三十年 · 派系系统
   七股势力彼此制衡：你做的每一件事，都在改变「谁说话算数」。
   规则：行动改变力量与心情 → 力量向国家结构靠拢 → 过强反噬、
        众叛生乱。无依赖，可单独加载。
   ============================================================ */

const FACTIONS = (function(){

  const P = v => Math.max(0, Math.min(100, v));     // 力量 0~100
  const M = v => Math.max(-100, Math.min(100, v));  // 心情 -100~100
  const R = Math.round;

  /* ---------- 派系定义 ---------- */
  const DEFS = [
    {id:'tech',  name:'技术官僚', desc:'工程师与规划者，相信数字能代替辩论'},
    {id:'army',  name:'军部',     desc:'将领与军工集团，安全叙事的垄断者'},
    {id:'biz',   name:'工商界',   desc:'企业家与外贸商，闻利而动、见险先撤'},
    {id:'rural', name:'乡土派',   desc:'地方宗族与农业县，慢、稳、认人'},
    {id:'labor', name:'工会议会', desc:'产业工人与工会，只盯着分配'},
    {id:'old',   name:'旧官僚',   desc:'旧体制的吏员网络，靠信息与人情存活'},
    {id:'intel', name:'知识界',   desc:'大学、媒体与律师，制造说法的人'}
  ];
  const NAME = {};
  DEFS.forEach(function(d){ NAME[d.id] = d.name; });

  /* 基础力量：旧官僚与工商界起点高，知识界最弱 */
  const BASE = {tech:40, army:35, biz:40, rural:40, labor:30, old:45, intel:25};

  /* 政体加成：谁在体制里天生占位 */
  const BOOST = {
    'unitary_syncretic': {old:15, army:5, biz:-5, intel:-10, labor:-5},
    '民主宪政': {intel:15, labor:10, biz:8, old:-10, army:-15},
    '军政府':   {army:30, old:5, intel:-20, labor:-10, biz:-5},
    '神权国家': {rural:15, old:10, intel:-15, biz:-8, labor:-8, tech:-10},
    '技术官僚': {tech:25, biz:5, army:-10, rural:-10, old:-5},
    '自由放任': {biz:25, intel:5, army:-15, old:-10, labor:-10, rural:-5},
    '世袭君主': {old:15, rural:10, army:5, biz:-5, intel:-8},
    '失败国家': {army:10, biz:-10, tech:-10, intel:-10, old:-5}
  };

  /* ---------- 初始化 ---------- */
  function init(c){
    c.factions = {};
    const b = BOOST[c.regime] || {};
    DEFS.forEach(function(d){
      const p = P(BASE[d.id] + (b[d.id]||0) + (Math.random()*8 - 4));
      // 合法性、凝聚力越高，各派开局心情越好
      const m = M((c.legit - 50)*0.7 + (c.coh - 50)*0.35 + (Math.random()*10 - 5));
      c.factions[d.id] = {power:R(p), mood:R(m)};
    });
    return c.factions;
  }

  function ensure(c){
    if(c && !c.factions) init(c);
  }

  /* ---------- 行动 → {派系:[力量, 心情]} ----------
     每项行动都必然得罪至少一派，没有免费的共识。 */
  const REACT = {
    ind:   {tech:[4,5],  biz:[4,7],   labor:[3,5],  rural:[-3,-7], intel:[-1,1]},
    agr:   {rural:[5,10], labor:[2,4], tech:[1,2],   biz:[-2,-4]},
    tech:  {tech:[5,9],  intel:[4,7], biz:[2,3],    army:[-2,-5], rural:[-2,-5], old:[-2,-4]},
    mil:   {army:[7,12], old:[2,3],   biz:[1,2],    tech:[1,2],   labor:[-2,-4], intel:[-3,-8], rural:[-2,-4]},
    wel:   {labor:[5,10], rural:[3,6], intel:[2,4], biz:[-3,-7],  army:[-2,-4], old:[-1,-3]},
    anti:  {old:[-8,-15], army:[-3,-6], biz:[-2,-5], intel:[4,8], labor:[3,6], tech:[2,4], rural:[1,2]},
    open:  {biz:[6,10],  intel:[3,5], tech:[3,5],   rural:[-4,-8], labor:[-3,-6], old:[-3,-6], army:[-1,-2]},
    ctrl:  {old:[4,8],   army:[3,5],  intel:[-5,-10], labor:[-2,-4], biz:[-3,-6], rural:[-2,-3]},
    dip:   {biz:[3,6],   intel:[2,4], tech:[1,2],   army:[-3,-7], old:[0,-1]},
    borrow:{biz:[2,4],   old:[2,3],   army:[1,2],   labor:[-1,-3], intel:[-1,-2], rural:[-1,-2]}
  };

  /* ---------- 玩家行动后的派系反应 ---------- */
  function react(c, actionId){
    ensure(c);
    const t = REACT[actionId];
    if(!t) return;
    Object.keys(t).forEach(function(id){
      const f = c.factions[id];
      if(!f) return;
      let dp = t[id][0], dm = t[id][1];
      // 越强越难再涨（边际递减），越弱越难再跌（触底阻尼）
      if(dp > 0)      dp *= (1 - f.power/120);
      else if(dp < 0) dp *= (0.3 + f.power/140);
      f.power = P(f.power + dp);
      f.mood  = M(f.mood + dm);
    });
  }

  /* ---------- 每年演变 ---------- */
  function step(c){
    ensure(c);

    // 结构性目标力量：国家的样子决定谁能坐大
    const target = {
      tech:  15 + c.tech*0.55,
      army:  18 + c.mil*0.52,
      biz:   12 + c.open*0.55,
      rural: 20 + c.agr*0.45,
      labor: 18 + (100 - c.open)*0.28 + c.unrest*0.18,
      old:   14 + c.corr*0.60,
      intel: 10 + c.tech*0.28 + c.open*0.24
    };
    // 结构性情绪：各派看国家指标的脸色
    const drift = {
      army:  (c.mil - 50)*0.05,
      biz:   (c.open - 50)*0.06 - (c.corr - 50)*0.05,
      rural: (c.agr - 50)*0.05,
      labor: (c.stab - 50)*0.05 - (c.unrest - 30)*0.05,
      old:   (c.corr - 50)*0.06,
      tech:  (c.tech - 50)*0.05,
      intel: (c.open - 50)*0.04 + (c.tech - 50)*0.02
    };

    let wp = 0, wm = 0;
    DEFS.forEach(function(d){
      const f = c.factions[d.id];
      // 力量缓慢靠拢结构目标，另加极小噪声，避免完全死板
      f.power = P(f.power + (P(target[d.id]) - f.power)*0.05 + (Math.random()*1.2 - 0.6));
      // 心情向结构性情绪靠拢，同时自然回归中性
      f.mood = M(f.mood*0.92 + (drift[d.id]||0)*0.4);
      wp += f.power;
      wm += f.power * f.mood;
    });

    // 尾大不掉：任何一派超过 78 就开始侵蚀国家。
    // 但三派同时坐大不等于三倍伤害——国家的吸收能力有上限。
    let drain = 0, extra = 0;
    DEFS.forEach(function(d){
      const f = c.factions[d.id];
      if(f.power > 78){
        drain += (f.power - 78)*0.04;
        extra += (f.power - 78)*0.03;
      }
    });
    c.legit  = P(c.legit  - Math.min(0.55, drain));
    c.unrest = P(c.unrest + Math.min(0.8,  extra));

    // 众叛：按力量加权的平均心情过低，年年添乱
    const avg = wp > 0 ? wm/wp : 0;
    if(avg < -30){
      c.unrest = P(c.unrest + Math.min(4, (-30 - avg)*0.06));
      c.legit  = P(c.legit - 0.4);
    }
  }

  /* ---------- 当前最强势者 ---------- */
  function dominant(c){
    ensure(c);
    let best = DEFS[0].id;
    DEFS.forEach(function(d){
      if(c.factions[d.id].power > c.factions[best].power) best = d.id;
    });
    const f = c.factions[best];
    return {id:best, name:NAME[best], power:R(f.power), mood:R(f.mood)};
  }

  /* ---------- 派系清单 ---------- */
  function list(){
    return DEFS.map(function(d){ return {id:d.id, name:d.name, desc:d.desc}; });
  }

  /* ---------- 读取单派系 ---------- */
  function get(c, id){
    ensure(c);
    const f = c.factions[id];
    if(!f) return {power:0, mood:0};
    return {power:R(f.power), mood:R(f.mood)};
  }

  /* ---------- 一句话时局 ---------- */
  function summary(c){
    ensure(c);
    const top = dominant(c);
    const verb = top.power >= 70 ? '坐大' : top.power >= 55 ? '当权' : '暂居上风';

    let worst = null;
    DEFS.forEach(function(d){
      if(d.id === top.id) return;
      if(!worst || c.factions[d.id].mood < c.factions[worst.id].mood) worst = d;
    });
    const wm = worst ? c.factions[worst.id].mood : 0;

    let tail;
    if(wm <= -45)      tail = NAME[worst.id] + '离心离德';
    else if(wm <= -20) tail = NAME[worst.id] + '离心';
    else if(wm <= -5)  tail = NAME[worst.id] + '心怀不满';
    else               tail = '诸派尚安';

    return top.name + verb + '，' + tail;
  }

  return {init, react, step, dominant, list, get, summary, DEFS};
})();
