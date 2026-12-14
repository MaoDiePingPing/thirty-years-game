/* ============================================================
   三十年 · M58 科技树与时代演进
   三时代：信息革命(2000s) / 新能源·AI(2010s) / 太空·量子(2020s)。
   研发耗国库+PC、须点前置；高一代交战 ×1.5 代差碾压；
   偷师（PC 逆向）/ 购买（国库天价）补课；落后时代每年扣稳定与增速。
   ============================================================ */
const TECH = (function(){
  const CL = (v,a,b)=>{ a=(a===undefined?0:a); b=(b===undefined?100:b); return Math.max(a,Math.min(b,v)); };

  const NODES = [
    {id:'t_internet', era:0, n:'信息高速公路', pre:null,
     cost:{treasury:20, pc:3}, eff:{tech:10},
     desc:'宽带入网，信息流通，经济提速'},
    {id:'t_egov', era:0, n:'电子政务', pre:'t_internet',
     cost:{treasury:15, pc:2}, eff:{corr:-8},
     desc:'线上办事，腐败下潜'},
    {id:'t_green', era:1, n:'新能源体系', pre:'t_internet',
     cost:{treasury:20, pc:3}, eff:{stab:6},
     desc:'清洁能源，恶性环境事件减少'},
    {id:'t_ai', era:1, n:'人工智能', pre:'t_egov',
     cost:{treasury:25, pc:4}, eff:{tech:15, ind:5},
     desc:'算法提效，工业加码'},
    {id:'t_quantum', era:2, n:'量子计算', pre:'t_ai',
     cost:{treasury:35, pc:5}, eff:{tech:20},
     desc:'算力代差，碾压级威慑'},
    {id:'t_space', era:2, n:'深空探索', pre:'t_quantum',
     cost:{treasury:30, pc:5}, eff:{legit:8},
     desc:'国威远播，合法性大涨'},
    /* M75 核武：2020s 量子计算之后，研成即拥核，紧张度飙升 */
    {id:'t_nuke', era:2, n:'核武器研发', pre:'t_quantum',
     cost:{treasury:40, pc:8}, eff:{nuke:1},
     desc:'蘑菇云威慑，全球紧张度立刻拉响警报'}
  ];

  function tree(c){ c.techTree = c.techTree || {}; return c.techTree; }
  function unlocked(c, id){ return !!(c.techTree && c.techTree[id]); }
  function node(id){ return NODES.find(n=>n.id===id) || null; }

  /* 时代层级：已点亮节点的最高时代，-1=未入门 */
  function eraTier(c){
    let t = -1;
    NODES.forEach(n=>{ if(unlocked(c,n.id) && n.era > t) t = n.era; });
    return t;
  }
  /* 全局时代：按年份推进 */
  function currentEra(G){
    const y = G.year || 2000;
    return y > 2020 ? 2 : (y > 2010 ? 1 : 0);
  }
  /* a 对 b 的时代差：正=领先一代以上 */
  function gap(a, b){ return eraTier(a) - eraTier(b); }

  function availNodes(G, c){
    return NODES.filter(n=> !unlocked(c,n.id) && (!n.pre || unlocked(c,n.pre)) );
  }
  function lockedNodes(c){
    return NODES.filter(n=> !unlocked(c,n.id) && n.pre && !unlocked(c,n.pre));
  }

  function research(G, c, id){
    const n = node(id);
    if(!n) return {ok:false, msg:'未知科技'};
    if(unlocked(c,id)) return {ok:false, msg:'「'+n.n+'」已点亮'};
    if(n.pre && !unlocked(c,n.pre)) return {ok:false, msg:'前置「'+node(n.pre).n+'」未研发'};
    /* M75 核武门控：2020s（currentEra=2）才谈得上蘑菇云 */
    if(id==='t_nuke' && currentEra(G) < 2) return {ok:false, msg:'核武器研发要到 2020s 才解锁'};
    /* M69 通胀涨价：研发成本等比放大 */
    const rT = (typeof TRAITS!=='undefined') ? TRAITS.priceScale(G, n.cost.treasury) : n.cost.treasury;
    const rPC = (typeof TRAITS!=='undefined') ? TRAITS.priceScale(G, n.cost.pc) : n.cost.pc;
    if((c.treasury||0) < rT) return {ok:false, msg:'国库不足（需 '+rT+'）'};
    if((c.politicalCapital||0) < rPC) return {ok:false, msg:'政治资本不足（需 '+rPC+'）'};
    c.treasury -= rT;
    c.politicalCapital -= rPC;
    /* M61 义务教育法乘区：已立法则研发科技收益 ×1.2；M68 工业奇迹 ×1.3 */
    const eduMul = (c.laws && c.laws.education) ? 1.2 : 1;
    const mirMul = (typeof TRAITS!=='undefined') ? TRAITS.researchMul(c) : 1;
    const scaled = {};
    Object.keys(n.eff).forEach(k=>{ scaled[k] = k==='tech' ? n.eff[k]*eduMul*mirMul : n.eff[k]; });
    applyEff(c, scaled);
    tree(c)[id] = true;
    /* M75 拥核：库存+1，世界紧张度 +20；签过 NPT 又偷核，五常记恨 */
    if(id==='t_nuke'){
      c.nukes = (c.nukes||0)+1;
      G.worldTension = Math.min(100, (G.worldTension||0)+20);
      if(typeof UN!=='undefined'){
        const signed = UN.P5.some(pid=>UN.getTreaty(G,c.id,pid));
        if(signed) UN.nptViolation(G,c);
      }
    }
    if(typeof addLog === 'function' && G && G.year) addLog(G.year,'good','【科技】研成「'+n.n+'」。');
    return {ok:true, msg:'研成「'+n.n+'」：'+n.desc};
  }

  /* 偷师：6 PC 逆向最便宜的可研发节点，国库半价 */
  function steal(G, c){
    const avail = availNodes(G,c).sort((a,b)=>a.cost.treasury-b.cost.treasury);
    if(!avail.length) return {ok:false, msg:'没有可偷师的节点'};
    if((c.politicalCapital||0) < 6) return {ok:false, msg:'偷师需 6 政治资本'};
    const n = avail[0];
    const half = Math.ceil(n.cost.treasury/2);
    if((c.treasury||0) < half) return {ok:false, msg:'国库不足（逆向需 '+half+'）'};
    c.politicalCapital -= 6;
    c.treasury -= half;
    applyEff(c, n.eff);
    tree(c)[n.id] = true;
    if(typeof addLog === 'function' && G && G.year) addLog(G.year,'good','【科技】偷师逆成「'+n.n+'」。');
    return {ok:true, msg:'偷师逆成「'+n.n+'」（PC−6，国库半价）'};
  }

  /* 购买：国库 40 + 2 PC，直接买任一未锁节点（含前置未点的） */
  function buy(G, c, id){
    const n = node(id);
    if(!n) return {ok:false, msg:'未知科技'};
    if(unlocked(c,id)) return {ok:false, msg:'「'+n.n+'」已点亮'};
    if((c.treasury||0) < 40) return {ok:false, msg:'外购需国库 40'};
    if((c.politicalCapital||0) < 2) return {ok:false, msg:'外购需 2 政治资本'};
    c.treasury -= 40; c.politicalCapital -= 2;
    applyEff(c, n.eff);
    tree(c)[id] = true;
    if(typeof addLog === 'function' && G && G.year) addLog(G.year,'good','【科技】外购「'+n.n+'」落户。');
    return {ok:true, msg:'外购「'+n.n+'」（国库−40，PC−2）'};
  }

  function applyEff(c, eff){
    Object.keys(eff).forEach(k=>{
      c[k] = CL((c[k]||0) + eff[k]);
    });
  }

  /* 落后倒逼：时代落后一档以上，每年稳定 −2、GDP 增速打折 */
  function annualBackward(G, c){
    if(!c || !c.alive) return;
    const back = currentEra(G) - eraTier(c);
    if(back <= 0) return;
    c.stab = CL(c.stab - 2*back);
    c.gdp *= (1 - 0.02*back);
    c.tech = CL(c.tech - back);
  }

  return {NODES, eraTier, currentEra, gap, availNodes, lockedNodes,
          research, steal, buy, unlocked, annualBackward};
})();
