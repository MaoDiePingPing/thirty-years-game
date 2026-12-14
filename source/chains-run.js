/* ============================================================
   三十年 · 事件链运行时
   条件筛选 / 挂起 / 应用选项
   ============================================================ */

const CHAIN_RUN = (function(){

  const MAX_STEPS_GUARD = 3;

  /* 判断单条链是否可触发 */
  function eligible(ch, p, turn){
    const w = ch.when || {};
    const dr = p.debt / Math.max(30, p.gdp);
    if(w.minYear !== undefined && turn < w.minYear) return false;
    if(w.maxYear !== undefined && turn > w.maxYear) return false;
    if(w.debtRatioAbove !== undefined && dr < w.debtRatioAbove) return false;
    if(w.corrAbove !== undefined && p.corr < w.corrAbove) return false;
    if(w.stabBelow !== undefined && p.stab > w.stabBelow) return false;
    if(w.legitBelow !== undefined && p.legit > w.legitBelow) return false;
    if(w.gdpBelow !== undefined && p.gdp > w.gdpBelow) return false;
    if(w.techAbove !== undefined && p.tech < w.techAbove) return false;
    if(w.openBelow !== undefined && p.open > w.openBelow) return false;
    if(w.cooldownKey && (p[w.cooldownKey]||0) > 0) return false;   // A4：事件CD
    return true;
  }

  /* 每年调用：可能挂起一条链 */
  function maybe(G){
    if(typeof CHAINS === 'undefined') return;
    const p = G.countries[0];
    if(!p || !p.alive) return;
    if(G.pendingChain) return;

    /* 结构性危机先排队：它不是抽奖，是到期 */
    if(typeof CRISIS !== 'undefined' && CRISIS.maybe(G)) return;

    G.usedChains = G.usedChains || [];

    const pool = CHAINS.filter(function(ch){
      if(G.usedChains.indexOf(ch.id) >= 0) return false;
      return eligible(ch, p, G.turn);
    });
    if(!pool.length) return;

    // 每 2~3 年一次，不要刷屏
    if(G.turn < 2) return;
    if(Math.random() > 0.78) return;

    const ch = pool[Math.floor(Math.random()*pool.length)];
    const w = ch.when || {};
    if(w.chance !== undefined && Math.random() > w.chance) return;

    G.pendingChain = { id: ch.id, step: 0 };
    G.usedChains.push(ch.id);
  }

  /* 找链：普通事件链和结构性危机放在同一个池子里 */
  function findChain(id){
    let ch = null;
    if(typeof CHAINS !== 'undefined') ch = CHAINS.find(function(c){ return c.id === id; });
    if(!ch && typeof CRISES !== 'undefined') ch = CRISES.find(function(c){ return c.id === id; });
    return ch || null;
  }

  /* 当前挂起的链对象 */
  function current(G){
    if(!G.pendingChain) return null;
    const ch = findChain(G.pendingChain.id);
    if(!ch) return null;
    const idx = Math.min(G.pendingChain.step, ch.steps.length-1);
    return { chain: ch, step: ch.steps[idx], stepIndex: idx, total: ch.steps.length };
  }

  /* ---------- 效果落地 ----------
     玩家和 AI 走同一条路：同一份 effect 表，同一个函数。
     scale < 1 只给 AI 用——不是免罚，是「它没得选，只能照着国情硬扛」。 */
  const ADDITIVE = ['stab','legit','corr','open','mil','ind','tech','coh','unrest'];

  function applyEffects(c, f, G, scale, opts){
    if(!f) return;
    scale = (scale === undefined) ? 1 : scale;
    opts = opts || {};
    ADDITIVE.forEach(function(k){
      if(f[k] !== undefined) c[k] = clamp(c[k] + f[k]*scale);
    });
    if(f.gdpPct !== undefined)  c.gdp = Math.max(15, c.gdp * (1 + f.gdpPct*scale/100));
    if(f.debt !== undefined)    c.debt = Math.max(0, c.debt + f.debt*scale);
    if(f.treasury !== undefined) c.treasury = Math.max(0, c.treasury + f.treasury*scale);

    if(f.theirRel !== undefined && typeof DIPLO !== 'undefined' && G && G.rel){
      const others = G.countries.filter(function(x){ return x.id !== c.id && x.alive; });
      if(others.length){
        const t = others[Math.floor(Math.random()*others.length)];
        DIPLO.add(G, c.id, t.id, f.theirRel*scale);
      }
    }

    /* 结构性选项专用：debtReset 按 GDP 比例重设债务，popRate 是永久人口增速修正 */
    /* debtReset 是「按 GDP 比例重设」，不是减量——所以 AI 的弱化必须自己算：
       直接赋值等于给 AI 一次全额债务豁免，那是兜底，不是危机。 */
    if(f.debtReset !== undefined){
      const target = Math.max(0, c.gdp * f.debtReset);
      c.debt = (scale >= 1) ? target : Math.max(0, c.debt + (target - c.debt) * scale);
    }
    if(f.debtPct !== undefined)   c.debt = Math.max(0, c.debt + c.gdp * f.debtPct * scale);
    if(f.treasuryPct !== undefined) c.treasury = Math.max(0, c.treasury + c.gdp * f.treasuryPct * scale);
    if(f.popRate !== undefined)   c.popRate = (c.popRate || 0) + f.popRate*scale;
    if(f.gdpShock !== undefined) c.gdpShock = (c.gdpShock||0) + f.gdpShock*scale;
    if(f.pop !== undefined)      c.pop = Math.max(3, (c.pop||40) + f.pop*scale);
    if(f.rigid !== undefined)     c.rigid = (c.rigid || 0) + f.rigid*scale;

    /* M20-M24 专用效果键：信息不对称、扎堆计数、合成谬误、运动式产业政策 */
    if(f.infoAsym !== undefined)  c.infoAsym = clamp((c.infoAsym||0)+f.infoAsym*scale,0,100);
    if(f.indCampaign !== undefined) c.indCampaign = (c.indCampaign||0)+f.indCampaign*scale;
    if(f.overcapacity !== undefined) c.overcapacity = !!f.overcapacity;
    /* M23 合成谬误：只触发气泡，当年虚高/次年暴雷由 engine settle 状态机处理 */
    if(f.campaignPush){ c.campaignPush = 1; }
    /* M25 技术爆发：短期账面飙涨 + 旧从业者结构性失业 */
    if(f.techBurst){
      c.gdpShock = (c.gdpShock||0) + 0.05*scale;
      c.unemployment = clamp((c.unemployment||0) + 25*scale, 0, 100);
    }
    /* M27 审批杀爆款：配额制压出永久科技天花板 */
    if(f.techCrush){
      c.techCeiling = Math.min(100, (c.tech||50)*0.85);
    }
    /* M26 全量审核一刀切：oversightCost 幂次飙升，吸干国库 */
    if(f.auditCrush){
      c.oversightCost = Math.min(100, (c.oversightCost||0)*1.5||10);
      c.treasury = Math.max(0, c.treasury - c.oversightCost*2*scale);
    }
    if(f.unemployment !== undefined) c.unemployment = clamp((c.unemployment||0)+f.unemployment*scale, 0, 100);
    if(f.mark && opts.mark !== false){
      c.marksLog = c.marksLog || [];
      c.marksLog.push(f.mark);
    }
  }

  /* 应用选项 */
  function choose(G, choiceIndex){
    const cur = current(G);
    if(!cur) return { ok:false };

    const p = G.countries[0];
    const ch = cur.chain;
    const step = cur.step;
    const choice = step.choices[choiceIndex];
    if(!choice) return { ok:false };

    const f = choice.effect || {};
    applyEffects(p, f, G, 1);

    /* 延迟账单：选项当场付钱，账 3~5 年后才来 */
    (choice.then || []).forEach(function(t){
      /* M70 bubbleCrash 走通用延迟修正队列：四年后经济腰斩、国库大跌 */
      if(t.kind === 'bubbleCrash' && typeof scheduleMod === 'function'){
        scheduleMod(G, t.years || 4, { gdpPct: -45, treasuryPct: -0.25, unrest: 10, mark: '互联网泡沫破裂' });
        return;
      }
      const data = (typeof t.data === 'function') ? t.data(p) : (t.data || null);
      queue(p, t.years || 3, t.kind, data);
    });

    // 记录
    addLog(G.year, (f.stab||0) < 0 ? 'bad' : 'neutral',
      '【' + ch.name + '】你选择了「' + choice.label + '」。');

    // 推进
    G.pendingChain.step++;
    if(G.pendingChain.step >= ch.steps.length || G.pendingChain.step >= MAX_STEPS_GUARD){
      G.pendingChain = null;
    }

    return { ok:true, hasNext: !!G.pendingChain };
  }

  return { maybe, current, choose, eligible, applyEffects };
})();
