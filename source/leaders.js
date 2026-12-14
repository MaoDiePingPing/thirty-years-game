/* ============================================================
   三十年 · 领导人
   人在位，制度才转。人会老、会病、会被人做掉。
   接班不是一个数字，是几个人围着一张椅子各自算账。

   规则：
     · 在位越久，体制越僵（rigid 慢慢爬）
     · 老、病、乱，三样叠在一起才会死得快
     · 平稳继位要「法理 + 派系 + 局面」同时够，缺一样就进争夺期
     · 争夺期里每人算自己的账：稳拿的不动，边缘的赌一把
     · 赌赢上位，赌输消失。国家替这场赌局付账
   无依赖，可单独加载。
   ============================================================ */

const LEADERS = (function(){

  const R = Math.round;
  const CL = (v,a,b) => Math.max(a, Math.min(b, v));
  const rnd = (a,b) => a + Math.random()*(b-a);
  const pick = arr => arr[Math.floor(Math.random()*arr.length)];

  /* ---------- 名字池：按文化圈，全部虚构 ---------- */
  const CULT = {
    '美国':'west','英国':'west','加拿大':'west','澳大利亚':'west','德国':'west',
    '法国':'west','波兰':'west',
    '俄罗斯':'slav',
    '日本':'east','韩国':'east',
    '乾国':'cn','越南':'cn','新加坡':'cn',
    '印度':'south','巴基斯坦':'south','印度尼西亚':'south',
    '沙特阿拉伯':'mena','埃及':'mena','伊朗':'mena','土耳其':'mena',
    '南非':'afr','尼日利亚':'afr',
    '巴西':'lat','墨西哥':'lat','阿根廷':'lat'
  };

  const POOL = {
    west:['哈里森','沃勒','贝克','兰兹','格雷夫斯','霍顿','迈尔斯','卡文迪什','迪朗','莫雷尔','施泰纳','布伦纳','奥尔登','福斯特'],
    slav:['苏霍夫','卡列宁','别列佐夫','戈尔恰科夫','罗曼年科','谢尔盖耶夫','杜金','波波夫'],
    east:['前田','石川','松冈','朴正宇','金泰植','李在勋','河野','崔敏浩'],
    cn:['陈立本','许维桢','沈绍光','罗启元','周襄','黄宗宪','阮文忠','林守正','欧阳岐','钟伯钧'],
    south:['拉奥','班纳吉','乔杜里','库马尔','苏里亚','维贾亚','哈桑','梅农'],
    mena:['哈桑','阿卜杜拉','法赫德','纳赛尔','凯末尔','巴尔扎尼','萨利姆','伊斯梅尔'],
    afr:['奥孔科沃','姆贝基','阿德巴约','恩科西','奇迪','塔米','姆万吉'],
    lat:['阿尔瓦雷斯','门多萨','里维拉','索萨','佩雷拉','巴尔德斯','奥利韦拉','基罗加']
  };

  const STYLE_NAME = {
    tech:'技术官僚', army:'军人', biz:'商界', old:'旧官僚',
    rural:'乡土', labor:'工会', intel:'学者'
  };
  const FACTION_NAME = {
    tech:'技术官僚', army:'军部', biz:'工商界', rural:'乡土派',
    labor:'工会议会', old:'旧官僚', intel:'知识界'
  };

  /* ---------- M28 内廷人物池：唐宠臣 / 明权臣·墙头草·直臣 / 清躺平吏员 ----------
     事件（journal.js M28_EVENTS）把人选进 c.court 计数，这里每年放血。
     原型：唐德宗宦官宫市、杨炎杀刘晏；魏忠贤内阁、崇祯借钱满朝哭穷；
     清代本省回避、吏员盘踞、厘金地方自收自支。 */
  const COURT = (function(){
    const ARCH = {
      favoured:{name:'唐式宠臣', tag:'近臣理财', note:'绕开衙门，替内廷直接搞钱，进言最甜'},
      powerful:{name:'明式权臣', tag:'内阁心腹', note:'手里攥着满朝黑材料，用他清洗，腐败更深'},
      weather:{name:'墙头草', tag:'观望派', note:'危局先哭穷，家产先往海外转'},
      loyal:{name:'直臣', tag:'清流', note:'说真话，整顿得罪人，越整越穷'},
      slacker:{name:'躺平吏员', tag:'书办', note:'账看不懂，报表糊弄过去，地方财权下移'}
    };
    function seed(c){
      if(!c.court) c.court = {favoured:0,powerful:0,weather:0,loyal:0,slacker:0};
    }
    function log(G0, msg){
      if(typeof addLog === 'function' && G0 && G0.year) addLog(G0.year, 'bad', msg);
    }
    function step(G0, c){
      if(!c.alive) return;
      seed(c);
      const ct = c.court;
      /* 唐式宠臣：宫市盘剥进内帑，腐败、动乱、合法性一起烂；
         坐满三年 → 神策军专权，内廷掌兵，真实情报被挡在宫外 */
      if(ct.favoured > 0){
        c.corr = CL(c.corr + 0.8*ct.favoured, 0, 100);
        c.legit = CL(c.legit - 0.4*ct.favoured, 0, 100);
        c.treasury += c.gdp * 0.012 * ct.favoured;
        c.unrest = CL(c.unrest + 0.5*ct.favoured, 0, 100);
        if(ct.favoured >= 3 && !ct.favouredDone){
          ct.favouredDone = true;
          c.debuff = 'shence'; c.intelBlocked = true;
          c.armyLoyal = 0; c.mil = CL(c.mil - 8, 0, 100);
          log(G0, '【神策军专权】内廷宦官掌了兵，宫外的真实情报到不了御前。');
        }
      }
      /* 明式权臣：用他 apathy 不立刻涨，腐败却年年深；坐满三年 → 藩镇割据，屏蔽情报 */
      if(ct.powerful > 0){
        c.corr = CL(c.corr + 1.0*ct.powerful, 0, 100);
        c.gridlock = CL((c.gridlock||0) + 0.5*ct.powerful, 0, 100);
        if(ct.powerful >= 3 && !ct.powerfulDone){
          ct.powerfulDone = true;
          c.debuff = 'fanzhen'; c.intelBlocked = true;
          log(G0, '【藩镇割据】权臣坐大，宫外的真实消息被他一层层挡了回去。');
        }
      }
      /* 墙头草：危局哭穷观望，执行率塌，家产暗转外部（M29：逃资累积进 fleeCapital，
         白骑士入场时算进买家资本） */
      if(ct.weather > 0){
        c.unrest = CL(c.unrest + 0.8*ct.weather, 0, 100);
        c.treasury -= c.gdp * 0.01 * ct.weather;
        c.fleeCapital = (c.fleeCapital||0) + c.gdp*0.01*ct.weather;
      }
      /* 直臣：整顿清腐但抽干财政；坐满三年 → 无人可用，肯办事的人一个不剩 */
      if(ct.loyal > 0){
        c.corr = CL(c.corr - 1.2*ct.loyal, 0, 100);
        c.treasury -= c.gdp * 0.02 * ct.loyal;
        c.legit = CL(c.legit + 0.5*ct.loyal, 0, 100);
        if(ct.loyal >= 3 && !ct.loyalDone){
          ct.loyalDone = true;
          c.apathy = CL((c.apathy||0) + 15, 0, 100);
          c.compliance = CL((c.compliance === undefined ? 100 : c.compliance) - 10, 0, 100);
          log(G0, '【无人可用】直臣得罪光了，肯办事的人一个不剩。');
        }
      }
      /* 清式躺平吏员：假报表少收税，地方财权逐年下移；
         攒够六年 → 财权下移，国库压到 gdp×0.04，等白骑士来接 */
      if(ct.slacker > 0){
        c.treasury -= c.gdp * 0.01 * ct.slacker;
        c.localFinance = (c.localFinance||0) + ct.slacker;
        c.compliance = CL((c.compliance === undefined ? 100 : c.compliance) - 1.5*ct.slacker, 0, 100);
        if(c.localFinance >= 6 && !ct.slackerDone){
          ct.slackerDone = true;
          c.debuff = 'local';
          c.gridlock = CL((c.gridlock||0) + 15, 0, 100);
          c.treasury = Math.min(c.treasury, c.gdp * 0.04);
          log(G0, '【财权下移】地方自筹自支，中央指挥不动，只等外部势力来接。');
        }
      }
    }
    /* M29 权臣黑材料：可反复提交（每年一次），清洗异己，腐败与停转加深，
       换两点政治资本。没有权臣或本年已递过则拒。 */
    function submitDirt(G0, c){
      seed(c);
      if(!G0 || !G0.realistic) return {ok:false, msg:'现实模式未开启'};
      if(ct(c).powerful < 1) return {ok:false, msg:'朝中没有可用的权臣'};
      if(c._dirtYear === (G0.year||0)) return {ok:false, msg:'本年已经递过黑材料'};
      c._dirtYear = G0.year||0;
      c.corr = CL(c.corr + 3, 0, 100);
      c.gridlock = CL((c.gridlock||0) + 0.5, 0, 100);
      c.politicalCapital = (c.politicalCapital||0) + 2;
      c.unrest = CL(c.unrest + 1, 0, 100);
      log(G0, '【清洗】权臣递上黑材料，异己落马，朝局更紧，政治资本 +2。');
      return {ok:true, msg:'黑材料已递出：腐败+3，政治资本+2'};
    }
    function ct(c){ return c.court; }
    return {ARCH, step, seed, submitDirt};
  })();

  const fname = c => c.name || c.cn || c.en;

  function cultOf(c){
    const k = c.name || c.cn;
    if(CULT[k]) return CULT[k];
    if(c.en === 'United States of America' || c.en === 'United Kingdom') return 'west';
    return 'west';
  }

  /* ---------- 造一个领导人 ---------- */
  function spawn(c, opts){
    opts = opts || {};
    const cult = cultOf(c);
    const used = {};
    (c.heirs || []).forEach(function(h){ used[h.name] = 1; });

    const age = opts.age !== undefined ? opts.age : R(rnd(46, 71));
    const style = opts.style || pick(['tech','army','biz','old','rural','intel','labor']);

    // 别让新领导人和名单上的人重名，看着像一个人
    const taken = {};
    (c.heirs || []).forEach(function(h){ taken[h.name] = 1; });
    if(c.leader) taken[c.leader.name] = 1;
    let nm = pick(POOL[cult]), guard = 0;
    while(taken[nm] && guard++ < 12) nm = pick(POOL[cult]);

    c.leader = {
      name: opts.name || nm,
      age: age,
      since: opts.since !== undefined ? opts.since : G.year,
      style: style,
      health: R(rnd(62, 92)),
      personal: R(rnd(45, 78)),   // 个人威信，和国家的 legit 分开算
      honeymoon: opts.honeymoon || 0,
      term: 4 + (Math.random() < 0.4 ? 1 : 0),
      alive: true
    };

    if(!c.heirs || !c.heirs.length) c.heirs = makeHeirs(c, R(rnd(2, 4)));
    return c.leader;
  }

  /* ---------- 造一批继承人 ---------- */
  function makeHeirs(c, n){
    const cult = cultOf(c);
    const out = [], used = {};
    if(c.leader) used[c.leader.name] = 1;
    (c.heirs || []).forEach(function(h){ if(h.alive) used[h.name] = 1; });
    for(let i=0;i<n;i++){
      let nm = pick(POOL[cult]), guard = 0;
      while(used[nm] && guard++ < 10) nm = pick(POOL[cult]);
      used[nm] = 1;
      const fac = pick(['tech','army','biz','old','rural','intel','labor']);
      // 有些人是「机关里出来的」：安全、内务、办公厅。平时看不见，动手时最狠
      const secChance = 0.14 + ((c.regime === 'unitary_syncretic' || c.regime === '军政府') ? 0.16 : 0)
                      + ((c.corr || 50) > 55 ? 0.10 : 0);
      out.push({
        id: 'h' + Math.floor(Math.random()*1e9).toString(36),
        name: nm,
        age: R(rnd(36, 63)),
        faction: fac,
        from: Math.random() < secChance ? 'sec' : '',
        claim: R(rnd(32, 92)),      // 法理：血统、指定、资历
        ambition: R(rnd(22, 94)),   // 野心
        patience: R(rnd(28, 92)),   // 耐心
        backing: 30,
        alive: true,
        note: ''
      });
    }
    // 至少留一个法理高的，不然每次都是混战
    out.sort(function(a,b){ return b.claim - a.claim; });
    if(out[0]) out[0].claim = Math.max(out[0].claim, R(rnd(68, 92)));
    return out;
  }

  function crony(c){
    // 秘书长、办公厅主任这类「跟班提上来的」，法理低、野心看人
    const cult = cultOf(c);
    return {
      id: 'c' + Math.floor(Math.random()*1e9).toString(36),
      name: pick(POOL[cult]),
      age: R(rnd(40, 58)),
      faction: pick(['old','tech','biz']),
      claim: R(rnd(18, 40)),
      ambition: R(rnd(45, 88)),
      patience: R(rnd(20, 55)),
      backing: 26,
      alive: true,
      note: '近臣'
    };
  }

  function init(G0){
    G0.countries.forEach(function(c){
      if(!c.leader) spawn(c);
      if(!c.heirs) c.heirs = makeHeirs(c, R(rnd(2, 4)));
      if(c.succ === undefined) c.succ = null;
    });
  }

  /* ---------- 每年：老、病、死 ---------- */
  function yearOf(c){
    const L = c.leader;
    if(!L) return;

    L.age += 1;

    // 健康：过了 55 就往下走，政局乱的时候掉得更快
    const decay = L.age > 55 ? (L.age - 55) * 0.055 : 0;
    const stress = c.unrest > 60 ? 0.9 : (c.unrest > 40 ? 0.3 : 0);
    const care = c.legit > 60 ? 0.5 : 0;
    L.health = CL(L.health - decay - stress + care, 6, 100);

    // 在位越久越僵：这不是领导人的错，是体制的
    if(G.turn - (L.since - 1996) > 10) c.rigid = CL(c.rigid + 0.35, 0, 100);

    if(L.honeymoon > 0) L.honeymoon -= 1;

    // 新君上任头两年：先试水，看有没有人肯替前朝那位说话
    // 1627 那半年就是这么走的，两个月，没人吭声，人就没了
    if(G.year - L.since <= 2 && !L.clearedOld){
      const strong = (c.heirs || []).filter(function(h){
        return h.alive && h.from === 'sec' && h.backing >= 50;
      }).sort(function(a,b){ return b.backing - a.backing; })[0];
      if(strong){
        const pc = (G.year - L.since === 1) ? 0.55 : 0.20;
        if(Math.random() < pc){
          L.clearedOld = true;
          strong.alive = false;
          strong.note = '被新君清掉';
          c.legit = CL(c.legit + 4, 0, 100);
          c.corr = CL(c.corr - 5, 0, 100);
          if(c.factions && c.factions.old){ c.factions.old.mood = CL(c.factions.old.mood + 10, -100, 100); }
          if(typeof addLog === 'function'){
            addLog(G.year, 'neutral', fname(c) + '：新君先把局面压住，然后放几份小官的折子进来。' +
              '整个衙门没有一个人替' + strong.name + '说话。几个月后他被送出城，走到半路就没了。');
          }
        }
      }
    }

    // 死人概率
    let p = deathChance(c);
    let cause = 'ill';

    // 遇刺：社会撕裂 + 知识界离心
    const intelMood = c.factions ? (c.factions.intel ? c.factions.intel.mood : 0) : 0;
    if(c.unrest > 62 || intelMood < -45){
      const pa = 0.006 + Math.max(0, c.unrest - 55)/900 + Math.max(0, -intelMood - 40)/1200;
      if(Math.random() < pa){ p = 1; cause = 'assassinated'; }
    }
    // 政变：军部坐大 + 合法性塌
    if(c.factions && c.factions.army && c.factions.army.power > 72 && c.legit < 42){
      const pc = 0.02 + (c.factions.army.power - 72)/220 + (42 - c.legit)/500;
      if(Math.random() < pc){ p = 1; cause = 'coup'; }
    }

    // 特务头子：黑料在手，所以活得最短。越接近刚上台那几年越危险
    if(L.secretKeeper){
      const tenure = G.year - L.since;
      const pc = tenure < 4 ? 0.16 : 0.07;
      if(Math.random() < pc){
        if(typeof addLog === 'function'){
          addLog(G.year, 'bad', fname(c) + '：' + L.name +
            '被几个原本互相不对付的人联手摁住了。原因不是他做错了什么，' +
            '是他知道所有人的事。');
        }
        die(c, 'purged');
        return;
      }
    }

    if(Math.random() < p){
      if(cause === 'ill'){
        if(L.age >= 80 && L.health < 40) cause = 'age';
        else if(L.health < 30) cause = 'heart';
        else if(Math.random() < 0.12) cause = 'accident';
      }
      die(c, cause);
    }
  }

  function deathChance(c){
    const L = c.leader, a = L.age;
    let p;
    if(a < 50) p = 0.004;
    else if(a < 58) p = 0.009;
    else if(a < 66) p = 0.020;
    else if(a < 74) p = 0.042;
    else if(a < 82) p = 0.080;
    else if(a < 90) p = 0.145;
    else p = 0.26;
    p *= (1.75 - L.health/100);
    p *= 1 + c.unrest/150;
    return Math.min(0.6, p);
  }

  const CAUSE_TEXT = {
    ill: '病故', heart: '心脏病突发', age: '寿终',
    accident: '坠机', assassinated: '遇刺', coup: '被政变推翻', purged: '被同僚联手清除'
  };

  function die(c, cause){
    const L = c.leader;
    L.alive = false;
    L.diedAt = G.year;
    L.deathCause = cause;

    const txt = fname(c) + '：' + L.name + '（' + L.age + ' 岁）' + (CAUSE_TEXT[cause] || '去世') +
                '。在位 ' + Math.max(1, G.year - L.since) + ' 年。';
    if(typeof addLog === 'function') addLog(G.year, cause === 'coup' ? 'bad' : 'neutral', txt);

    // 人走茶凉，但国家不是靠一个人撑着的，别罚太狠
    const hit = cause === 'coup' ? 4 : 2;
    c.legit = CL(c.legit - hit * (0.6 + c.legit/160), 0, 100);

    // 谁能稳住：法理最高者够硬、局面够稳，就直接继位
    const pool = (c.heirs || []).filter(function(h){ return h.alive; });
    if(!pool.length){ c.heirs = makeHeirs(c, 2); }

    const best = pool.slice().sort(function(a,b){ return b.claim - a.claim; })[0];
    const armed = c.factions && c.factions.army ? c.factions.army.power : 0;

    if(cause === 'coup'){
      startContest(c, 'coup');
      return;
    }
    // 民主政体不怕死人，选就是了。这条路上没人需要冒险
    if(electoral(c)){
      const hs2 = pool.filter(function(h){ return h.alive; });
      if(hs2.length){
        hs2.forEach(function(h){ if(!h.backing) h.backing = backingOf(c, h); });
        const win = hs2.slice().sort(function(a,b){
          return (b.backing + b.claim*0.5) - (a.backing + a.claim*0.5);
        })[0];
        if(typeof addLog === 'function'){
          addLog(G.year, 'neutral', fname(c) + '：' + L.name + '之后提前大选，' + win.name + '接过摊子。');
        }
        inherit(c, win, 'election');
        return;
      }
    }
    if(best && best.claim >= 72 && c.stab > 44 && armed < 66 && Math.random() < 0.72){
      inherit(c, best, 'peaceful');
      return;
    }
    startContest(c, cause);
  }

  /* ---------- 争夺期 ---------- */
  function startContest(c, cause){
    // 危机年头会多冒出一个「近臣」
    if(Math.random() < 0.45) c.heirs.push(crony(c));
    c.succ = {open:true, since:G.year, years:0, cause:cause, rounds:[]};
    if(typeof addLog === 'function'){
      addLog(G.year, 'crisis', fname(c) + '：' + c.leader.name + '之后，' +
        c.heirs.filter(function(h){ return h.alive; }).length + ' 个人开始争那把椅子。');
    }
  }

  function backingOf(c, h){
    let pw = 40, mood = 0;
    if(typeof FACTIONS !== 'undefined' && c.factions){
      const f = FACTIONS.get(c, h.faction);
      pw = f.power; mood = f.mood;
    } else if(c.factions && c.factions[h.faction]){
      pw = c.factions[h.faction].power; mood = c.factions[h.faction].mood;
    }
    // 实力 = 派系力量 × 情绪 × 自己的年龄资历
    let b = pw * (0.75 + mood/300) + (h.age - 40) * 0.35;
    b += h.claim * 0.28;
    if(h.note === '近臣') b *= 0.82;
    return CL(R(b), 5, 100);
  }

  /* ---------- 两笔账，不是一个门槛 ----------
     夺位这笔账：赢下 12，输掉 13。多一个「趴着被收拾的概率」派之后，
     不等号变成 p > (12 − 派) / 13，派从 0 涨到 1，门槛只从 92.3% 掉到 84.6%。
     为什么掉不动？因为夺位输了就是死，L=10 那项一直在，派再高也压不下去。
     联手这笔账不一样：输了本来也快死了，损失项等于已经计过，
     式子化简完只剩 肉 + 派 > 1，门槛 = 1 − 派。派 70% 时它就是 30%。
     一个是抢椅子，一个是保命。保命当然便宜。 */
  function throneNeed(c, h){
    const pass = riskPassive(c, h);
    let need = (12 - pass) / 13;            // 0.846 ~ 0.923，档位很窄，这是这笔账的性质
    const ADJ = { 'unitary_syncretic': 0, '民主宪政': 0.02, '自由放任': 0.02,
                  '军政府': -0.22, '神权国家': -0.08, '技术官僚': -0.02, '世袭君主': -0.04 };
    need += (ADJ[c.regime] || 0);
    if(h.faction === 'army') need -= 0.06;   // 手里有枪，成本项低一截
    if(c.legit < 35) need -= 0.08;           // 烂船不怕沉
    if(h.from === 'sec') need += 0.03;       // 他最清楚动一下要死多少人
    return CL(need, 0.42, 0.95);
  }

  /* ---------- 权力形状：三组不对称 ----------
     一个组织不会样样都强。安全机构压过行政，执行力就散；
     威慑压过共识，人心就不服；集权压过协调，命令就传不下去。
     所以「谁接班」不是看谁官大，是看哪根柱子最粗。 */
  function powerShape(c){
    function pw(id){ return (c.factions && c.factions[id]) ? c.factions[id].power : 50; }
    // 安全机关没有单独的派系，它的力量来自「能查谁」：贪得越狠、管得越死，它越粗
    const sec   = R((c.corr === undefined ? 50 : c.corr) * 0.55 +
                    (100 - (c.open === undefined ? 50 : c.open)) * 0.45);
    const exec  = R((pw('old') + pw('biz')) / 2);
    const deter = R((pw('army') * 0.6 + (c.mil || 50) * 0.4));
    const cons  = R(c.coh || 50);
    const cent  = R(100 - (c.open === undefined ? 50 : c.open));
    const coord = R(100 - (c.corr === undefined ? 50 : c.corr));
    let warn = '';
    if(sec > exec + 12) warn = '安全机构比行政还粗。下一个上来的，多半是管档案的人。';
    else if(deter > cons + 15) warn = '枪杆子比人心理直。这种国家靠压，不靠说服。';
    else if(cent > coord + 15) warn = '指令出得去，落不了地。中间那层在空转。';
    return {sec: sec, exec: exec, deter: deter, cons: cons, cent: cent, coord: coord, warn: warn};
  }

  /* ---------- 趴着还安不安全 ----------
     原来「拆班子」写死 30%，是拍出来的。真实逻辑是比两条路：
       趴着：被收拾的概率 P，被收拾就归零，没被收拾就保住现有的一份「肉」。
       联手：成功拿 肉+派，失败直接赔掉。
     两边期望一比，式子化简到最后只剩一个不等式：肉 + 派 > 1。
     派就是「趴着被收拾的概率」。所以 P 涨到 70%，门槛自然掉到 30%。
     门槛不是被谁下调的，是「不动的收益」没了。 */
  function dirtOf(c, h){
    // 别人手里攥着多少你的把柄：经手的事越多、离前任越近，越脏
    const shape = powerShape(c);
    let d = 0;
    if(h.from === 'sec') d += 30;
    if(h.faction === 'old') d += 12;
    if(h.note === '近臣') d += 18;
    d += Math.max(0, (shape.sec - shape.exec) / 2);
    return CL(d, 0, 100);
  }

  function riskPassive(c, h){
    // 危险不是绝对的，是排位：同一张名单里，最脏、法理最软的那个先没
    const pool = ((c && c.heirs) || []).filter(function(x){ return x.alive; });
    const prio = function(x){
      return dirtOf(c, x) + (x.from === 'sec' ? 22 : 0) + (x.note === '近臣' ? 8 : 0)
        + Math.max(0, 70 - (x.claim || 0)) * 0.5;
    };
    const sorted = pool.slice().sort(function(a, b){
      return (prio(b) - prio(a)) || ((a.claim || 0) - (b.claim || 0));
    });
    const n = sorted.length;
    const idx = sorted.indexOf(h);
    const rank = (idx >= 0) ? idx : 0;
    // 排第一的最危险：n=3 时三档分别是 0.50 / 0.33 / 0.17
    const share = n ? (n - rank) / (n * (n + 1) / 2) : 0.33;
    let r = 0.06 + share * 1.7;
    if(c.regime === 'unitary_syncretic' || c.regime === '军政府') r += 0.04;
    return CL(r, 0.06, 0.78);
  }

  // 联手拆他，需要多少胜算：1 − 趴着被收拾的概率
  function joinNeed(c, h){ return CL(1 - riskPassive(c, h), 0.2, 0.9); }

  // 此刻夺位的胜算：看自己攒了多少、对手还剩多少、枪在谁手上
  function grabChance(c, h, heirs){
    const armed = c.factions && c.factions.army ? c.factions.army.power : 45;
    let rivals = 0;
    heirs.forEach(function(o){ if(o !== h) rivals += Math.max(0, o.backing); });
    const shape = powerShape(c);
    let p = 0.30
          + 0.50 * (h.backing / 100)
          + 0.15 * (armed / 100)
          + 0.05 * ((c.unrest || 0) / 100)
          - 0.30 * (rivals / 200)
          + (h.from === 'sec' ? 0.10 : 0)
          + (h.faction === 'intel' ? 0.02 : 0)
          + ((h.ambition - 50) / 400);
    // 安全机关压过行政的时候，管档案的人天然多两成底气
    if(h.from === 'sec') p += 0.15 * Math.max(0, shape.sec - shape.exec) / 100;
    return CL(p, 0.05, 0.97);
  }

  // 拆一个人的班子：代价小，脏也小，门槛随「他趴着有多危险」浮动
  function purgeChance(c, h, target){
    const p = 0.55 + (h.backing - target.backing) / 180 + (h.faction === 'intel' ? 0.10 : 0)
            + Math.max(0, dirtOf(c, target) - 40) / 220;   // 黑材料越多，愿意一起动手的人越多
    return CL(p, 0.10, 0.95);
  }

  function contestStep(c, force){
    const S = c.succ;
    const heirs = (c.heirs || []).filter(function(h){ return h.alive; });
    if(!heirs.length){ c.heirs = makeHeirs(c, 2); return; }

    heirs.forEach(function(h){ h.backing = backingOf(c, h); });
    heirs.sort(function(a,b){ return (b.claim + b.backing) - (a.claim + a.backing); });
    const top = heirs[0];
    S.years += 1;

    heirs.forEach(function(h){
      h.p = grabChance(c, h, heirs);
      h.need = throneNeed(c, h);
    });

    // 一、有人算出来够线了没有
    const bold = heirs.filter(function(h){ return h !== top && h.p >= h.need; })
                      .sort(function(a,b){ return b.p - a.p; })[0];

    if(bold){
      S.rounds.push(bold.name + ' 算过账：胜算 ' + R(bold.p*100) + '%，过了线');
      if(Math.random() < bold.p){
        inherit(c, bold, 'purge');
        return;
      }
      bold.alive = false;
      bold.note = '动手失败';
      c.unrest = CL(c.unrest + 5, 0, 100);
      c.legit = CL(c.legit - 3, 0, 100);
      if(c.factions && c.factions[bold.faction]){
        c.factions[bold.faction].mood = CL(c.factions[bold.faction].mood - 12, -100, 100);
      }
      if(typeof addLog === 'function'){
        addLog(G.year, 'bad', fname(c) + '：' + bold.name + ' 动手了，没成。人被带走以后就没消息了。');
      }
      if(heirs.filter(function(x){ return x.alive; }).length <= 1){
        const rest = heirs.filter(function(x){ return x.alive; });
        if(rest.length) inherit(c, rest[0], 'peaceful');
        else stalemate(c, heirs);
      }
      return;
    }

    // 二、没人敢碰那把椅子，那就先清人。这一步是所有真实剧本的开头
    const mover = heirs.slice().sort(function(a,b){ return b.backing - a.backing; })[0];
    // 谁都怕那个管档案的：他才是第一个被联手清掉的
    const keeper = heirs.filter(function(h){
      return h !== mover && h.from === 'sec' && h.backing >= 30;
    })[0];
    const target = keeper || heirs.filter(function(h){ return h !== mover; })
                        .sort(function(a,b){ return (a.claim + a.backing) - (b.claim + b.backing); })[0];

    if(mover && target){
      const pc = purgeChance(c, mover, target);
      const need = joinNeed(c, target);
      if(pc >= need){
        if(Math.random() < pc){
          target.backing = CL(target.backing - 25, 0, 100);
          target.claim = CL(target.claim - 8, 0, 100);
          mover.backing = CL(mover.backing + 8, 0, 100);
          if(target.backing <= 8 && target.claim <= 12){
            target.alive = false;
            target.note = '被清出局';
          }
          c.unrest = CL(c.unrest + 0.8, 0, 100);
          S.rounds.push(mover.name + ' 清掉了 ' + target.name + ' 的班底（门槛 ' +
            R(need*100) + '%，他有 ' + R(pc*100) + '%）');
          if(typeof addLog === 'function'){
            addLog(G.year, 'neutral', fname(c) + '：' + mover.name +
              ' 动的是' + target.name + '的班底，不是那把椅子。没人说得清哪一步开始的。');
          }
          mover.p = grabChance(c, mover, heirs.filter(function(h){ return h.alive; }));
        } else {
          S.rounds.push(mover.name + ' 想清 ' + target.name + '，没成，反被记了一笔');
          mover.backing = CL(mover.backing - 6, 0, 100);
        }
      } else {
        // 门槛高于他的胜算：趴着还够安全，那就先趴着
        S.rounds.push(target.name + ' 趴着被收拾的概率只有 ' + R(riskPassive(c, target)*100) +
          '%，联手打他没账算（需 ' + R(need*100) + '%）');
      }
    } else {
      S.rounds.push('谁都没动');
    }

    // 三、拖到大家都不想再等，法理最硬的那个自己坐上去
    const alive = heirs.filter(function(h){ return h.alive; });
    if(alive.length <= 1){
      if(alive.length) inherit(c, alive[0], 'peaceful');
      else stalemate(c, heirs);
      return;
    }
    // 法理够硬的，熬两年就够了；法理不硬，就一直耗着看谁先死
    if(S.years >= 2 && top.alive && top.claim >= 68) inherit(c, top, 'peaceful');
    else if(S.years >= 4) stalemate(c, heirs);
    else if(force && S.years >= 3) stalemate(c, heirs);
  }

  function stalemate(c, heirs){
    const win = heirs[0];
    c.unrest = CL(c.unrest + 6, 0, 100);
    c.legit = CL(c.legit - 4, 0, 100);
    c.stab = CL(c.stab - 3, 0, 100);
    c.rigid = CL(c.rigid + 4, 0, 100);
    if(typeof addLog === 'function'){
      addLog(G.year, 'bad', fname(c) + '：椅子空了两年没人坐稳，各地开始自己说了算。');
    }
    inherit(c, win, 'stalemate');
  }

  /* ---------- 上位 ---------- */
  function inherit(c, h, how){
    const old = c.leader;
    c.leader = {
      name: h.name,
      age: h.age,
      since: G.year,
      style: h.faction,
      health: R(rnd(58, 88)),
      personal: R(45 + h.claim*0.3),
      honeymoon: 2,
      alive: true
    };
    h.alive = false;
    h.note = '已上位';

    // M21 重复博弈破裂：记录每次主官任期，连续三次 <3 年触发预期冰封
    if(old && old.since !== undefined){
      c.tenureHistory = c.tenureHistory||[];
      c.tenureHistory.push(G.year - old.since);
      var m21last = c.tenureHistory.slice(-3);
      c.expectationIce = m21last.length===3 && m21last.every(function(t){ return t<3; });
    }

    // 新领导的班底
    const rest = (c.heirs || []).filter(function(x){ return x.alive; });
    if(rest.length < 2) c.heirs = rest.concat(makeHeirs(c, 2 - rest.length));

    if(how === 'election'){
      // 换届不是政绩，别给白送合法性
      c.stab = CL(c.stab + 0.5, 0, 100);
      c.unrest = CL(c.unrest - 1, 0, 100);
    } else if(how === 'peaceful'){
      c.legit = CL(c.legit + 4, 0, 100);
      c.stab  = CL(c.stab + 2, 0, 100);
      c.rigid = CL(c.rigid + 1, 0, 100);
    } else {
      const harsh = how === 'melee' ? 1.25 : (how === 'stalemate' ? 0.7 : 1);
      c.legit = CL(c.legit - 4*harsh, 0, 100);
      c.unrest = CL(c.unrest + 5*harsh, 0, 100);
      c.rigid = CL(c.rigid + 4*harsh, 0, 100);
      c.open = CL(c.open - 2, 0, 100);
      if(h.faction === 'army') c.mil = CL(c.mil + 3, 0, 100);
      // 站错队的派系记仇
      if(c.factions){
        ['tech','army','biz','rural','labor','old','intel'].forEach(function(fid){
          const f = c.factions[fid];
          if(!f) return;
          if(fid === h.faction) f.power = CL(f.power + 8, 0, 100);
          else f.mood = CL(f.mood - 9, -100, 100);
        });
      }
    }

    // 特务头子上位：他手里有每个人的把柄，所以上台第一件事是放人
    if((how === 'purge' || how === 'melee' || how === 'stalemate') &&
       (h.from === 'sec' || h.faction === 'army')){
      c.leader.secretKeeper = true;
      c.legit = CL(c.legit + 4, 0, 100);
      c.unrest = CL(c.unrest - 6, 0, 100);
      c.coh = CL(c.coh + 3, 0, 100);
      if(typeof addLog === 'function'){
        addLog(G.year, 'neutral', fname(c) + '：' + h.name +
          '上台先大赦，把几批人放了出来。看着像开明。可他手里有每个人的把柄，' +
          '所以别人也在等他倒下。');
      }
    }

    // 上位头一年：把前任手上干到一半的事停下来，拿这个换衙门点头
    if(c.rigid > 42 && how !== 'melee'){
      c.rigid = CL(c.rigid - 5, 0, 100);
      c.legit = CL(c.legit + 3, 0, 100);
      if(typeof c.gdp === 'number') c.gdp = c.gdp * 0.995;
      if(c.factions && c.factions.old) c.factions.old.mood = CL(c.factions.old.mood + 8, -100, 100);
      if(typeof addLog === 'function'){
        addLog(G.year, 'neutral', fname(c) + '：那几桩干到一半的工程停了。钱和编制腾出来，' +
          '先分给衙门。这不是善政，是买路钱。');
      }
    }

    // 军人上位，体制往往跟着变
    if(h.faction === 'army' && c.regime !== '军政府' && c.regime !== '世袭君主' && Math.random() < 0.5){
      c.regime = '军政府';
      if(typeof addLog === 'function') addLog(G.year, 'bad', fname(c) + '：军部接管，政体改为军政府。');
    }

    const howText = {peaceful:'顺利继位', purge:'动手夺位', melee:'混战中胜出', stalemate:'僵局中勉强上位', election:'换届上台'};
    if(typeof addLog === 'function'){
      addLog(G.year, how === 'peaceful' ? 'neutral' : 'crisis',
        fname(c) + '：' + h.name + '（' + (STYLE_NAME[h.faction]||h.faction) + '）' + (howText[how]||'上位') + '。');
    }

    c.succ = null;
  }

  /* ---------- 玩家出手：扶谁 ---------- */
  function back(G0, heirId){
    const c = G0.countries[0];
    if(!c.succ || !c.succ.open) return {ok:false, msg:'现在没有继承之争'};
    const h = (c.heirs||[]).filter(function(x){ return x.id === heirId && x.alive; })[0];
    if(!h) return {ok:false, msg:'这个人已经不在了'};
    if(c.legit < 12) return {ok:false, msg:'你的合法性太低，说话没人听'};

    h.backing = CL(h.backing + 18, 0, 100);
    h.claim = CL(h.claim + 8, 0, 100);
    c.legit = CL(c.legit - 4, 0, 100);
    if(c.factions){
      Object.keys(c.factions).forEach(function(fid){
        c.factions[fid].mood = CL(c.factions[fid].mood + (fid === h.faction ? 10 : -4), -100, 100);
      });
    }
    if(typeof addLog === 'function'){
      addLog(G.year, 'neutral', fname(c) + '：你公开表态支持 ' + h.name + '。有人松了口气，有人记下了。');
    }
    return {ok:true};
  }

  /* ---------- M71/M72 强制政变：合法性塌、动乱滔天，军部掀桌（成败二元结局） ---------- */
  function coupCheck(G0, c){
    c = c || G0.countries[0];
    if(!c || !c.alive) return;
    if(c.succ && c.succ.open) return;
    if(c._coupDone) return;
    if(!(c.legit < 20 && c.unrest > 70)) return;
    c._coupDone = true;
    const armed = c.factions && c.factions.army ? c.factions.army.power : 40;
    const success = Math.random() < 0.35 + armed/200 + c.unrest/400;
    if(success){
      c.regime = '军政府';
      c.legit = CL(c.legit + 15, 0, 100);
      c.unrest = CL(c.unrest - 15, 0, 100);
      c.mil = CL(c.mil + 8, 0, 100);
      if(typeof addLog === 'function') addLog(G0.year, 'bad',
        '【政变成功】'+c.name+' 军部掀桌，军政府上台。枪杆子说了算。');
    } else {
      c.defeated = true;
      c.cause = 'coup';
      if(typeof addLog === 'function') addLog(G0.year, 'bad',
        '【政变失败】'+c.name+' 军部哗变，镇压失败，政权彻底崩盘。');
    }
  }

  /* ---------- 换届：民主政体按任期换人 ---------- */
  function electoral(c){
    return c.regime === '民主宪政' || c.regime === '自由放任';
  }

  function turnover(c){
    const heirs = (c.heirs || []).filter(function(h){ return h.alive; });
    if(!heirs.length){ c.heirs = makeHeirs(c, 2); return; }
    heirs.forEach(function(h){ h.backing = backingOf(c, h); });
    const score = heirs.map(function(h){ return h.backing + h.claim*0.5 + rnd(0, 32); });
    let bi = 0;
    for(let i=1;i<heirs.length;i++) if(score[i] > score[bi]) bi = i;
    c.leader.alive = false;
    c.leader.note = '任期届满';
    inherit(c, heirs[bi], 'election');
  }

  /* ---------- 每年推进 ---------- */
  function step(G0){
    G0.countries.forEach(function(c){
      if(!c.alive) return;
      COURT.step(G0, c);
      if(!c.leader){ spawn(c); return; }
      if(c.succ && c.succ.open){
        // 争夺期：玩家国家等玩家表态，AI 自己算
        if(c.ai) contestStep(c);
        return;
      }
      if(c.leader.alive){
        // 民主政体按任期走，别人是终身制
        if(electoral(c) && G0.year - c.leader.since >= (c.leader.term || 5)) turnover(c);
        else yearOf(c);
      }
    });

    // 玩家国家：拖到第三年还没解决，替玩家做个了断
    const p = G0.countries[0];
    if(p.succ && p.succ.open && G0.year - p.succ.since >= 3){
      contestStep(p, true);
    }

    /* M71 玩家强制政变：合法性塌、动乱滔天，军部掀桌（成败二元结局） */
    coupCheck(G0);
    /* M72 AI 政变：AI 国家合法性极低、动乱高一样被军部掀桌，世界更动荡 */
    G0.countries.forEach(function(c){ if(c.ai && c.alive) coupCheck(G0, c); });
  }

  /* ---------- 给 UI 的卡片 ---------- */
  function card(c){
    const L = c.leader;
    if(!L) return null;
    const hs = (c.heirs||[]).filter(function(h){ return h.alive; });
    if(hs.length){
      hs.forEach(function(h){ h.backing = backingOf(c, h); });
      hs.forEach(function(h){
        h.p = grabChance(c, h, hs);
        h.need = throneNeed(c, h);
      });
    }
    return {
      name: L.name,
      age: L.age,
      since: L.since,
      years: Math.max(1, G.year - L.since),
      style: STYLE_NAME[L.style] || L.style,
      faction: L.faction || L.style,
      health: R(L.health),
      personal: R(L.personal),
      alive: L.alive,
      keeper: !!L.secretKeeper,
      shape: powerShape(c),
      cause: L.deathCause ? (CAUSE_TEXT[L.deathCause]||'') : '',
      heirs: hs.map(function(h){
        return {
          id: h.id, name: h.name, age: h.age,
          faction: FACTION_NAME[h.faction] || h.faction,
          claim: R(h.claim), ambition: R(h.ambition), patience: R(h.patience),
          backing: R(h.backing || 0), note: h.note || '',
          sec: h.from === 'sec',
          p: Math.round((h.p || 0) * 100), need: Math.round((h.need || 0.923) * 100),
          danger: Math.round(riskPassive(c, h) * 100),
          dirt: Math.round(dirtOf(c, h)),
          bold: (h.p || 0) >= (h.need || 0.923)
        };
      }),
      contest: c.succ && c.succ.open ? {
        since: c.succ.since,
        years: c.succ.years,
        cause: c.succ.cause,
        rounds: (c.succ.rounds||[]).slice()
      } : null
    };
  }

  function pending(G0){
    const c = G0.countries[0];
    if(!c.succ || !c.succ.open) return null;
    return card(c);
  }

  return {init, step, spawn, card, pending, back, contestStep, coupCheck,
          STYLE_NAME, FACTION_NAME, CAUSE_TEXT, COURT};
})();