/* ============================================================
   M81 国家精神 National Spirits：永久乘区修正器
   正面(green) / 负面(red) / 双刃剑(yellow)
   开局生成 1-2，国策完工/打赢战争/内战胜利可获得，
   花 50 PC + 巨额国库可消弭负面精神。
   ============================================================ */
const SPIRITS = (function(){
  const clamp = (v,a,b)=>{ a=(a==null?-100:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };

  /* mod: add=每年直接加减项；mul=乘区（由消费方读取） */
  const POOL = {
    humiliation: {n:'百年屈辱', tone:'bad', desc:'动乱+5，军力动员速度+20%', add:{unrest:5}, mul:{milRate:1.2}},
    manifest:    {n:'昭昭天命', tone:'good', desc:'扩张成本减半', mul:{expandCost:0.5}},
    hardy:        {n:'苦难坚韧', tone:'good', desc:'动乱-8，债务压力减半', add:{unrest:-8}, mul:{debtRate:0.5}},
    industrial:  {n:'工业纪律', tone:'good', desc:'工业产值+12%，腐败+3', add:{corr:3}, mul:{indRate:1.12}},
    inflationLegacy:{n:'恶性通胀后遗症', tone:'bad', desc:'国库收入-15%，通胀+2', add:{inflation:2}, mul:{treasuryRate:0.85}},
    warLike:     {n:'尚武传统', tone:'dual', desc:'军力+15但稳定-6', add:{mil:15, stab:-6}},
    revolution:  {n:'革命热情', tone:'dual', desc:'合法性+10但动乱+10', add:{legit:10, unrest:10}},
    golden:      {n:'黄金时代', tone:'good', desc:'GDP+10%，国库+10%', mul:{gdpRate:1.1, treasuryRate:1.1}},
    pariah:      {n:'国际弃儿', tone:'bad', desc:'外交关系-25，贸易收益减半', mul:{relRate:-25, tradeRate:0.5}},
    siegeMind:   {n:'围困心态', tone:'dual', desc:'稳定+8但科技研发-20%', add:{stab:8}, mul:{techRate:0.8}},
    unity:       {n:'举国一体', tone:'good', desc:'统合度+15，动乱-6', add:{coh:15, unrest:-6}},
    wanbang:     {n:'万邦来朝', tone:'good', desc:'国际声望+50，全阵营关系保底+20', mul:{prestige:1.5}},
    wanbang:     {n:'万邦来朝', tone:'good', desc:'国际声望+50，全阵营关系保底+20', mul:{prestige:1.5}},
    debtCursed:  {n:'债务诅咒', tone:'bad', desc:'每年债务+4，合法性-2', add:{debt:4, legit:-2}}
  };

  /* 开局初始精神：按国家身份，回退到意识形态默认 */
  const INITIAL = {
    'China': ['humiliation'],
    'United States of America': ['manifest','golden'],
    'Russia': ['hardy','siegeMind'],
    'Germany': ['industrial'],
    'Japan': ['unity'],
    'France': ['revolution'],
    'United Kingdom': ['manifest'],
    'India': ['unity'],
    'Iran': ['siegeMind']
  };
  const IDEO_INIT = { dem:['manifest'], uni:['unity'], the:['siegeMind'], left:['revolution'] };

  function has(c, id){ return !!(c.spirits && c.spirits.indexOf(id) >= 0); }

  function grant(c, id){
    if(!POOL[id]) return false;
    c.spirits = c.spirits || [];
    if(has(c,id)) return false;
    c.spirits.push(id);
    return true;
  }

  function list(c){ return (c.spirits||[]).map(id=>POOL[id]).filter(Boolean); }

  /* 合乘区：同名 mul 连乘，add 项求和 */
  function mul(c, key){
    let v = 1;
    list(c).forEach(s=>{ if(s.mul && typeof s.mul[key]==='number') v *= s.mul[key]; });
    return v;
  }
  function add(c, key){
    let v = 0;
    list(c).forEach(s=>{ if(s.add && typeof s.add[key]==='number') v += s.add[key]; });
    return v;
  }

  /* 每年结算把 add 项落到国家身上 */
  function apply(c){
    if(!c || !c.spirits) return;
    list(c).forEach(s=>{
      if(!s.add) return;
      Object.keys(s.add).forEach(k=>{
        if(k==='debt') c.debt = (c.debt||0) + s.add[k];
        else if(typeof c[k] === 'number') c[k] = clamp(c[k] + s.add[k]);
      });
    });
  }

  /* 消弭负面精神：50 PC + 巨额国库（当前国库 40%），几年内不做别的 */
  function wash(G, c, id){
    const s = POOL[id];
    if(!s || s.tone !== 'bad') return {ok:false, msg:'只能消弭负面精神'};
    if(!has(c,id)) return {ok:false, msg:'没有这项精神'};
    const costPC = 50, costT = Math.max(40, (c.treasury||0)*0.4);
    if((c.politicalCapital||0) < costPC) return {ok:false, msg:'政治资本不足 50'};
    if((c.treasury||0) < costT) return {ok:false, msg:'国库不足'};
    c.politicalCapital -= costPC; c.treasury -= costT;
    c.spirits = c.spirits.filter(x=>x!==id);
    return {ok:true, msg:'已消弭「'+s.n+'」'};
  }

  function init(G){
    if(!G || !G.countries) return;
    G.countries.forEach(function(c){
      c.spirits = [];
      const ids = INITIAL[c.id] || IDEO_INIT[(typeof IDEO!=='undefined' && IDEO.of(c))] || [];
      ids.forEach(id=>grant(c,id));
      /* 随机再补一个（大国 1-2 个） */
      if(Math.random() < 0.4){
        const keys = Object.keys(POOL);
        grant(c, keys[Math.floor(Math.random()*keys.length)]);
      }
    });
  }

  return { POOL, init, has, grant, list, mul, add, apply, wash };
})();
if(typeof module!=='undefined' && module.exports) module.exports = SPIRITS;
