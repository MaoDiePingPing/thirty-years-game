/* ============================================================
   M85 随机世界线：洗牌意识形态 / 国家精神 / 初始盟友 / 初始科技。
   种子随档保存，读档恢复同一世界线；开局叙述与精神同步重置。
   ============================================================ */
const WORLDLINE = (function(){

  /* 可复现 PRNG */
  function rng(seed){
    let a = seed >>> 0;
    return function(){
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  const IDEOS = ['dem','uni','the','left'];
  const SPIRITS = ['凝聚','涣散','尚武','孤立','百废待兴','扩张欲'];

  /* 按种子洗牌全部国家：意识形态、精神、科技、关系；名字不变 */
  function shuffle(G, seed){
    seed = (seed==null ? Math.floor(Math.random()*1e9) : seed) >>> 0;
    G.worldSeed = seed;
    const r = rng(seed);
    G.countries.forEach(function(c){
      if(!c) return;
      c.ideology = IDEOS[Math.floor(r()*IDEOS.length)];
      c.wlSpirit = SPIRITS[Math.floor(r()*SPIRITS.length)];
      c.tech = Math.max(10, Math.round(40 + r()*55));
      c.wlRoll = Math.floor(r()*100);
    });
    /* 初始盟友关系：随机配对友好 */
    const alive = G.countries.filter(c=>c && c.alive);
    for(let i=0;i<alive.length;i++){
      const a = alive[i], b = alive[Math.floor(r()*alive.length)];
      if(b && a.id!==b.id && typeof DIPLO!=='undefined'){
        DIPLO.add(G, a.id, b.id, r()>0.5 ? 25 : -25);
      }
    }
    return seed;
  }

  /* 开局同步：把新世界线落到国家精神/叙述字段，避免文案与数值错配 */
  function applyStart(G, p){
    if(!G.worldSeed) return;
    G.countries.forEach(function(c){
      if(!c) return;
      c.regime = c.ideology; /* 叙述/面板按 ideology 读，同步覆盖 */
      c.spirit = c.wlSpirit;
    });
    if(p){
      p.startLine = '世界线 #'+G.worldSeed+'：本国意识形态为'+
        (typeof IDEO!=='undefined' ? IDEO.LIST[p.ideology].n : p.ideology)+'，国民气质「'+p.wlSpirit+'」。';
    }
  }

  /* UI 开局开关暂存：newGame 重建 G 之前先落这里，引擎初始化读取后清空 */
  const PENDING = { roll:false, iron:false, dire:false };

  return { shuffle, applyStart, rng, PENDING };
})();
if(typeof module!=='undefined' && module.exports) module.exports = WORLDLINE;
