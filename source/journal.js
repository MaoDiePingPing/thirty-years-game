/* ============================================================
   三十年 · 事件条（Journal Entries）
   参考《维多利亚3》的做法：长期可见的条目 + 条件 + 分支抉择。
   和随机弹窗的区别——玩家提前知道「有事要来」，看着它酝酿，
   到点了自己决定怎么接。这是代入感的来源。
   ============================================================ */

const JOURNAL = (function(){

  var LOCKED = 0, AVAILABLE = 1, ONGOING = 2, RESOLVED = 3;

  /* ---------- M28 情报与内廷：唐/明/清三朝原型事件池 ----------
     仅现实模式（G.realistic）开启。历史内核：
     唐·宫市（宦官代商抽税）、明·权臣黑材料/危局哭穷/忠臣整顿、
     清·吏员假报表糊弄。court 字段把人物挂进内廷计数，由 leaders.js 的
     COURT.step 每年放血；debuff 字段挂永久标签。 */
  var M28_EVENTS = [
    {
      id: 'm28_tang_gongshi', year: 1998, name: '宫市之议', tag: '内廷', scope: 'world',
      text: '宠臣递来一条路子：不必走衙门，派内廷宦官直接入市采买、代商抽税，钱直接进内帑。德宗朝就是这么收的，市人怨声载道，国库倒是快。',
      when: function(c, G){ return !!G.realistic && (c.court && c.court.favoured >= 0); },
      choices: [
        { label: '准了，派宦官出宫置宫市', effect: {treasury:18, corr:6, unrest:8, court:{favoured:1}}, note: '内帑充盈，市井怨声沸腾，正经商人被挤走。' },
        { label: '驳回，不许内廷插手商税', effect: {legit:2, treasury:-6}, note: '宠臣面上无光，内帑少了一条快钱路。' }
      ]
    },
    {
      id: 'm28_ming_heiliao', year: 1999, name: '权臣献黑材料', tag: '内廷', scope: 'world',
      text: '内阁心腹连夜递来一摞黑账：几位异己的把柄、亏空、私通，样样坐实。意思很明白——你点头，他替你清洗；你不点头，这些纸迟早落到别人案头。',
      when: function(c, G){ return !!G.realistic; },
      choices: [
        { label: '准奏，按黑账清洗异己', effect: {corr:8, unrest:6, legit:-4, court:{powerful:1}}, note: '朝堂安静了，可干净的位置都换成了他的人，腐败更深。' },
        { label: '留中不发，把黑账压下', effect: {legit:-2, court:{powerful:0}}, note: '权臣记下了这次犹豫，下次递来的东西会更重。' }
      ]
    },
    {
      id: 'm28_ming_qiongku', year: 2001, name: '危局哭穷', tag: '内廷', scope: 'world',
      text: '库藏见底，要办的事堆成山。满朝文武齐刷刷哭穷：家里也紧、地方也难，周奎式的人物把钱箱锁得死死的，只等你先松口。',
      when: function(c, G){ return !!G.realistic && c.treasury < c.gdp*0.15; },
      choices: [
        { label: '强令摊派，哭穷也得掏', effect: {treasury:12, unrest:10, corr:3, court:{weather:1}}, note: '钱挤出来了，人心也散了，有人连夜把家产往海外转。' },
        { label: '宽限一年，再想想别的法子', effect: {treasury:-10, unrest:4}, note: '眼前松一口气，可该办的事又拖了一年。' }
      ]
    },
    {
      id: 'm28_ming_zhengguo', year: 2000, name: '直臣请整顿', tag: '内廷', scope: 'world',
      text: '清流直臣冒死上疏：吏治烂到根上，该核账、该裁冗、该把吃空饷的揪出来。他话没说错，可崇祯朝越整顿越没钱，最后无人可用，也是真的。',
      when: function(c, G){ return !!G.realistic && c.corr >= 45; },
      choices: [
        { label: '准整顿，核账裁冗', effect: {corr:-10, treasury:-14, gdpMul:0.98, legit:3, court:{loyal:1}}, note: '腐败清下去一截，可动了太多人的饭碗，财政更紧。' },
        { label: '不听，维持现状', effect: {corr:3, legit:-2}, note: '直臣闭口了，衙门照旧混日子。' }
      ]
    },
    {
      id: 'm28_qing_hunbao', year: 1999, name: '吏员假报表', tag: '内廷', scope: 'world',
      text: '地方送来的账册一笔糊涂账，经办书办一句“系统故障、税没收上来”就把年头搪塞过去。你空降下来看不懂本地的陈年流水，底下人说什么就是什么。',
      when: function(c, G){ return !!G.realistic; },
      choices: [
        { label: '不追查，认了这份报表', effect: {treasury:-8, corr:4, court:{slacker:1}}, note: '账平了，税少收了，地方胆子越来越大。' },
        { label: '派员下去核查', effect: {treasury:6, unrest:3, corr:-3, court:{slacker:0}}, note: '糊弄被戳穿，地方面上服软，心里记恨。' }
      ]
    }
  ];

  /* 同一个冲击，不同政体的反应不一样。不是所有人都能吃到同一份加成。 */
  var REGIME_STANCE = {
    '自由放任':'embrace', '技术官僚':'embrace',
    '民主宪政':'regulate', '世袭君主':'regulate',
    'unitary_syncretic':'reject', '神权国家':'reject',
    '军政府':'reject', '失败国家':'reject'
  };
  function stanceOf(c){ return REGIME_STANCE[c.regime] || 'regulate'; }
  function choicesFor(e, c){
    if(e.byStance){
      var g = e.byStance[stanceOf(c)] || e.byStance.regulate;
      if(g && g.choices) return g.choices;
    }
    return e.choices || [];
  }
  var MAX_PENDING = 3;          // M47 提高并发待决：一年三条，事件高频反馈，不再全卡在「酝酿中」

  /* ---------- 效果应用：所有事件分支共用一个出口 ---------- */
  var ADD_KEYS = ['stab','legit','unrest','corr','open','tech','ind','agr','mil','coh'];
  var RAW_KEYS = ['treasury','debt','pop'];

  function applyEffect(c, fx, scale){
    if(!c || !fx) return;
    scale = (typeof scale === 'number') ? scale : 1;

    // 27 条事件分布在 30 年，持续型冲击会叠成每年 -6% 的永久拖累。
    // 改成一次性的小冲击：当年疼一下，不累积、不拖尾。
    if(typeof fx.gdpMul === 'number'){
      c.gdp = Math.max(15, c.gdp*(1+(fx.gdpMul-1)*scale*0.35));
    }
    if(typeof fx.gdpAdd === 'number') c.gdp = Math.max(15, c.gdp+fx.gdpAdd*scale);

    ADD_KEYS.forEach(function(k){
      if(typeof fx[k] === 'number') c[k] = clamp(c[k] + fx[k]*scale);
    });
    RAW_KEYS.forEach(function(k){
      if(typeof fx[k] === 'number'){
        c[k] = Math.max(k==='pop' ? 3 : 0, c[k] + fx[k]*scale);
      }
    });

    // M28 内廷：court 计数挂进人物池，debuff 挂永久标签
    if(fx.court){
      c.court = c.court || {favoured:0,powerful:0,weather:0,loyal:0,slacker:0};
      Object.keys(fx.court).forEach(function(k){
        c.court[k] = (c.court[k]||0) + fx.court[k]*scale;
      });
    }
    if(typeof fx.debuff === 'string') c.debuff = fx.debuff;

    // 事件可能一次改很多字段，统一归一
    ADD_KEYS.forEach(function(k){ c[k] = clamp(c[k]); });
  }

  /* ---------- 初始化 ---------- */
  function init(G){
    G.journal = [];
    var pool = (typeof REAL_EVENTS !== 'undefined' && REAL_EVENTS.length) ? REAL_EVENTS : [];
    pool = pool.concat(M28_EVENTS);
    pool.forEach(function(e){
      G.journal.push({
        id: e.id,
        state: LOCKED,
        year: null,
        choice: null,
        note: '',
        progress: 0,      // 0-100，事件定义的 metric 每年写入
        stage: '',        // 当前阶段标签（预警/爆发/余波）
        outcome: ''       // 'failed' 表示期限内没稳住
      });
    });
    return G.journal;
  }

  function normalize(j){
    if(typeof j.progress !== 'number') j.progress = 0;
    if(typeof j.stage !== 'string')    j.stage = '';
    if(typeof j.outcome !== 'string')  j.outcome = '';
    return j;
  }

  function ensure(G){
    if(!G.journal) init(G);
    // 兼容旧存档：缺字段补齐，中途新增的事件也补进去
    if(typeof REAL_EVENTS !== 'undefined'){
      var known = {};
      G.journal.forEach(function(j){ known[j.id] = normalize(j); });
      REAL_EVENTS.forEach(function(e){
        if(!known[e.id]) G.journal.push({
          id:e.id, state:LOCKED, year:null, choice:null, note:'',
          progress:0, stage:'', outcome:''
        });
      });
      M28_EVENTS.forEach(function(e){
        if(!known[e.id]) G.journal.push({
          id:e.id, state:LOCKED, year:null, choice:null, note:'',
          progress:0, stage:'', outcome:''
        });
      });
    }
  }

  function byId(G, id){
    ensure(G);
    for(var i=0;i<G.journal.length;i++) if(G.journal[i].id === id) return G.journal[i];
    return null;
  }

  function eventById(id){
    if(typeof REAL_EVENTS !== 'undefined'){
      for(var i=0;i<REAL_EVENTS.length;i++) if(REAL_EVENTS[i].id === id) return REAL_EVENTS[i];
    }
    for(var j=0;j<M28_EVENTS.length;j++) if(M28_EVENTS[j].id === id) return M28_EVENTS[j];
    return null;
  }

  /* ---------- 触发门槛 ---------- */
  function scopeOK(e, c){
    if(!e.scope) return true;
    var s = e.scope;
    if(s === 'cn') return c.en === 'China';
    if(s === 'world') return true;
    // 允许按国家英文名指定多个
    if(s instanceof Array) return s.indexOf(c.en) >= 0;
    return true;
  }

  function gate(e, c, G){
    if(!scopeOK(e, c)) return false;
    if(typeof e.year === 'number' && G.year < e.year) return false;
    if(typeof e.endYear === 'number' && G.year > e.endYear) return false;
    if(typeof e.when === 'function'){
      try{ if(!e.when(c, G)) return false; }catch(err){ return false; }
    }
    return true;
  }

  /* ---------- 年度推进 ---------- */
  function step(G){
    ensure(G);
    var c = G.countries[0];
    if(!c || !c.alive) return;

    var pending = 0;
    G.journal.forEach(function(j){ if(j.state === ONGOING) pending++; });

    G.journal.forEach(function(j){
      if(j.state === RESOLVED || j.state === ONGOING) return;
      var e = eventById(j.id);
      if(!e) return;

      if(gate(e, c, G)){
        if(pending < MAX_PENDING){
          j.state = ONGOING;
          j.year = G.year;
          pending++;
          addLog(G.year, 'neutral', '事件条开启：' + e.name);
        } else {
          j.state = AVAILABLE;      // 门槛到了，但排队等着
        }
      } else {
        var hint = (typeof e.hintYear === 'number') ? e.hintYear : e.year - 3;
        if(typeof hint === 'number' && G.year >= hint) j.state = AVAILABLE;
      }
    });

    // 腾出空位后，把 AVAILABLE 的按顺序放进来
    G.journal.forEach(function(j){
      if(pending >= MAX_PENDING) return;
      if(j.state !== AVAILABLE) return;
      var e = eventById(j.id);
      if(e && gate(e, c, G)){
        j.state = ONGOING;
        j.year = G.year;
        pending++;
        addLog(G.year, 'neutral', '事件条开启：' + e.name);
      }
    });

    // 超期未决：不是自动放过，而是留下失败标记
    G.journal.forEach(function(j){
      if(j.state !== ONGOING) return;
      var e = eventById(j.id);
      if(!e) return;
      if(typeof e.endYear === 'number'){
        if(G.year > e.endYear) settleEvent(G, e.id);
        return;
      }
      /* 没有 endYear 的事件也要有期限：一直不决，就是一直压着，
         后面的条目全被堵死——那不叫不兜底，那叫卡死。
         三年不表态，按失败结账。 */
      if(j.choice === null || j.choice === undefined){
        if(G.year - (j.year || G.year) >= 3) settleEvent(G, e.id);
      }
    });

    // 进度条与阶段：玩家看见的是一条在动的条目，不是一张静态卡片
    G.journal.forEach(function(j){
      if(j.state === RESOLVED) return;
      var e = eventById(j.id);
      if(!e) return;
      if(e.progress && typeof e.progress.metric === 'function'){
        try{ j.progress = clamp(Math.round(e.progress.metric(c, G))); }catch(err){}
      }
      if(e.stages && e.stages.length){
        var idx = 0;
        for(var i=0;i<e.stages.length;i++){
          if(G.year >= (e.stages[i].from || 0)) idx = i;
        }
        j.stage = e.stages[idx].label || '';
      }
    });
  }

  /* 熬过去是有回报的。
     之前「稳住」只写一行日志、一个数值都不动，结果是处理事件纯亏、
     装看不见反而最赚。事件条不该是一张税单，它得能挣到东西。
     默认回报很小：一次危机处理得好，换来一点合法性和一点稳定。 */
  function payoff(G, e){
    var r = e.reward || { legit: 0.8, stab: 0.5 };
    applyEffect(G.countries[0], r, 1);
  }

  /* ---------- 结账与决议 ---------- */
  /* 选过但没稳住 = failed；选过且稳住 = stable；没选就过期 = failed。 */
  function settleEvent(G, id){
    var j = byId(G, id), e = eventById(id);
    if(!j || !e || j.state === RESOLVED) return {ok:false};
    j.state = RESOLVED;
    var chose = (j.choice !== null && j.choice !== undefined);
    j.outcome = (chose && j.progress >= 40) ? 'stable' : 'failed';
    if(!j.note) j.note = j.outcome === 'failed' ? '未能稳住' : '熬过了余波';

    /* 不表态不是没有代价。
       之前这里只记一笔「未能稳住」，一个数值都不动——结果是：
       认真处理事件反而吃亏，装看不见反而最赚。那是反着的。
       没人处理的危机不会自己消失，它会按自己的力度落下来。 */
    if(!chose){
      var fx = e.shock;
      if(!fx && e.choices && e.choices.length){
        fx = {};
        var n = e.choices.length;
        ADD_KEYS.concat(RAW_KEYS).forEach(function(k){
          var sum = 0, has = false;
          e.choices.forEach(function(ch){
            var v = ch.effect && ch.effect[k];
            if(typeof v === 'number'){ sum += v; has = true; }
          });
          if(has) fx[k] = sum / n;
        });
        var muls = e.choices.map(function(ch){ return ch.effect && ch.effect.gdpMul; })
                            .filter(function(v){ return typeof v === 'number'; });
        if(muls.length){
          muls.sort(function(a,b){ return a-b; });
          fx.gdpMul = muls[Math.floor(muls.length/2)];
        }
      }
      /* 犹豫比选错更贵：选错的折扣是 0.55，不选按 0.9 落 */
      if(fx) applyEffect(G.countries[0], fx, 0.9);
    } else if(j.outcome === 'stable'){
      payoff(G, e);
    }

    addLog(G.year, j.outcome === 'failed' ? 'bad' : 'good',
      '【'+e.name+'】'+(j.outcome === 'failed'
        ? (e.failText || '局势没能在期限内稳住，代价被留给了后来人。')
        : '余波过去，局面稳住了。但当时的账，还记在那儿。'));
    return {ok:true};
  }
  function fail(G, id){ return settleEvent(G, id); }

  function applyDecision(G, id, decisionIndex){
    var j = byId(G, id), e = eventById(id);
    if(!j || !e) return {ok:false, msg:'事件不存在'};
    var d = e.decisions && e.decisions[decisionIndex];
    if(!d) return {ok:false, msg:'无效决议'};
    j.decisions = j.decisions || [];
    if(j.decisions.indexOf(decisionIndex) >= 0) return {ok:false, msg:'已执行过该决议'};
    applyEffect(G.countries[0], d.effect, 0.55);
    j.decisions.push(decisionIndex);
    addLog(G.year, 'neutral', '【'+e.name+'】'+d.label);
    return {ok:true, msg:d.label};
  }

  /* ---------- 玩家抉择 ---------- */
  function choose(G, id, choiceIndex){
    ensure(G);
    var j = byId(G, id);
    var e = eventById(id);
    if(!j || !e || j.state !== ONGOING) return {ok:false, msg:'该事件不可抉择'};
    if(j.choice !== null && j.choice !== undefined)
      return {ok:false, msg:'已经做出抉择，等待余波结算'};
    var list = choicesFor(e, G.countries[0]);
    var ch = list[choiceIndex];
    if(!ch) return {ok:false, msg:'无效选项'};

    var c = G.countries[0];
    applyEffect(c, ch.effect, 0.55);
    j.choice = choiceIndex;
    j.note = ch.label;
    // 多阶段事件：选完不结束，进余波，到 endYear 才按进度结账
    var multi = (typeof e.endYear === 'number' && e.stages && e.stages.length);
    if(!multi){
      /* 单阶段事件：选了就是选了，当场了结。
         没有进度条的条目不该被判定为「没稳住」——它本来就没有余波。 */
      j.state = RESOLVED;
      j.outcome = 'stable';
      payoff(G, e);
    }

    // 外交外溢：事件可以带 dip 字段，对全部国家关系施加变化
    if(ch.dip && typeof DIPLO !== 'undefined'){
      G.countries.forEach(function(b){
        if(b.id === c.id || !b.alive) return;
        DIPLO.add(G, c, b, ch.dip);
      });
    }

    addLog(G.year, 'neutral', '【' + e.name + '】' + ch.label);
    return {ok:true, msg:ch.label, note:ch.note || ''};
  }

  /* ---------- 读取 ---------- */
  function pendingList(G){
    ensure(G);
    return G.journal.filter(function(j){ return j.state === ONGOING; })
      .map(function(j){
        var e = eventById(j.id);
        if(!e) return null;
        return {j:j, e:e, choices:choicesFor(e, G.countries[0])};
      })
      .filter(Boolean);
  }

  function all(G){
    ensure(G);
    return G.journal.map(function(j){
      var e = eventById(j.id);
      if(!e) return null;
      return {j:j, e:e};
    }).filter(Boolean);
  }

  function nextHint(G, j, e){
    if(j.state === LOCKED){
      if(typeof e.year === 'number') return e.year + ' 年';
      return '条件未明';
    }
    if(j.state === AVAILABLE) return '酝酿中';
    if(j.state === ONGOING)  return (j.choice !== null && j.choice !== undefined) ? '余波中' : '待决';
    return j.note || '已了结';
  }

  function summary(G, c){
    ensure(G);
    var p = pendingList(G).length;
    if(p > 0) return p + ' 项事件待决';
    return '暂无待决事件';
  }

  /* ---------- 事件条对世界的真实冲击（AI 国家也吃） ----------
     真实大事件不只影响玩家。2008 危机不会只砸乾国。
     这里给 AI 国家一份弱化版冲击，由 JOURNAL.worldShock 调用。 */
  function worldShock(G, e){
    if(!e || e.scope === 'cn') return;        // 乾国视角事件不外溢
    var fx = e.shock;
    // 事件库没写 shock 时，从各选项的效果里取均值再减半，作为 AI 的弱化冲击。
    // 真实大事件不会只砸玩家一个国家。
    if(!fx && e.choices && e.choices.length){
      fx = {};
      var keys = ADD_KEYS.concat(['treasury','debt']);
      var n = e.choices.length;
      keys.forEach(function(k){
        var sum = 0, has = false;
        e.choices.forEach(function(ch){
          var v = ch.effect && ch.effect[k];
          if(typeof v === 'number'){ sum += v; has = true; }
        });
        if(has) fx[k] = Math.round((sum/n)*0.5*10)/10;
      });
      // 乘数类取最接近中性的那个，避免全球 GDP 集体腰斩
      var muls = (e.choices||[]).map(function(ch){ return ch.effect && ch.effect.gdpMul; })
                          .filter(function(v){ return typeof v === 'number'; });
      if(muls.length){
        var mid = muls.slice().sort(function(a,b){ return a-b; })[Math.floor(muls.length/2)];
        fx.gdpMul = 1 + (mid-1)*0.4;
      }
    }
    if(!fx) return;
    G.countries.forEach(function(c){
      if(!c.alive) return;
      if(c.id === G.countries[0].id) return;   // 玩家已经通过抉择承受了
      applyEffect(c, fx);
    });
  }

  return {
    LOCKED:LOCKED, AVAILABLE:AVAILABLE, ONGOING:ONGOING, RESOLVED:RESOLVED,
    init:init, ensure:ensure, step:step, choose:choose, fail:fail,
    applyDecision:applyDecision, stanceOf:stanceOf, choicesFor:choicesFor,
    applyEffect:applyEffect, pendingList:pendingList, all:all,
    nextHint:nextHint, summary:summary, worldShock:worldShock
  };
})();
