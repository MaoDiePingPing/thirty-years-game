/* ============================================================
   三十年 · 结构性危机
   和随机事件链不同：这几种危机是对前二十年选择的结账。
   - 触发不是抽奖，是到期：年份到了，或者债务到线了，躲不掉
   - 每个选项都要现在付钱，收益在 3~5 年后才出现（延迟反馈）
   - 选完就锁死，写进结局（不可逆）

   两条设计约束：
   1) 同一套规则：玩家面对危机时弹窗选择，AI 国家面对同样的危机，
      按自己的政体与执政路线选一条，走同一个 applyEffects、同一个账单。
      不存在「只有玩家挨打」——那不是难度，那是偏心。
   2) AI 的弱化系数不是免罚，是「它没得选，只能照着国情硬扛」。
      0.55 的力度下，一个本来就在悬崖边的国家照样会掉下去。

   本文件只有数据和几个结算器，渲染复用 #chain 模态框。
   ============================================================ */

const CRISES = [
  {
    id: 'cx_tech',
    name: '路线之争',
    tag: '结构',
    when: { minTurn: 7 },
    steps: [
      {
        text: '技术委员会把两份方案并排放在桌上。左边是制造：机床、材料、产线，五年后或许能做出别人做不出的东西，也可能五年后发现市场换了赛道。右边是平台与服务：轻、快、见钱早，但规则和市场都在别人手里。第三次开会时，有人在白板角落写了一行字：我们没有钱同时押两条。',
        choices: [
          { label: '押制造，赌十年',
            effect: { treasuryPct: -0.10, unrest: 3, mark: '押注制造路线' },
            then: [{ years: 5, kind: 'techBet', data: function(p){ return { route: 'manu', p: 0.10 + p.ind*0.005 + p.open*0.002 }; } }] },
          { label: '押平台，赚快钱',
            effect: { treasuryPct: -0.08, open: 3, mark: '押注平台路线' },
            then: [{ years: 5, kind: 'techBet', data: function(p){ return { route: 'serv', p: 0.08 + p.tech*0.004 + p.open*0.003 }; } }] },
          { label: '两边各投一点',
            effect: { treasuryPct: -0.14, tech: 2, legit: -2, mark: '两条路线都不深' } }
        ]
      }
    ]
  },
  {
    id: 'cx_pop',
    name: '拐点',
    tag: '结构',
    when: { minTurn: 9 },
    steps: [
      {
        text: '社保精算报告第一次出现负数：缴费的人比领钱的人少，缺口逐年扩大。三套方案摆在桌上，没有一套体面。会议室里没人说话，因为每个人都算过：无论选哪条，都要得罪一整代人。',
        choices: [
          { label: '延迟退休，压住抚养比',
            effect: { legit: -5, unrest: 6, popRate: -0.0010, mark: '延迟退休' },
            then: [{ years: 4, kind: 'popBill', data: { route: 'aging' } }] },
          { label: '有限开放移民',
            effect: { coh: -7, open: 4, unrest: 5, popRate: 0.0030, mark: '移民补缺' },
            then: [{ years: 4, kind: 'popBill', data: { route: 'migration' } }] },
          { label: '机器换人',
            effect: { treasuryPct: -0.14, tech: 4, ind: 2, unrest: 4, popRate: -0.0015, mark: '机器换人' },
            then: [{ years: 4, kind: 'popBill', data: { route: 'auto' } }] }
        ]
      }
    ]
  },
  {
    id: 'cx_debt',
    name: '到期墙',
    tag: '结构',
    when: { minTurn: 8, debtRatioAbove: 0.85 },
    steps: [
      {
        text: '三笔债在同一季度到期，本金加起来是全年财政收入的四成。借新还旧的窗口已经关上，债主们的律师坐在隔壁房间。财政部长把三份文件推过来，笔放在中间：每一条都要签字，签完就退不回去了。',
        choices: [
          { label: '展期，接受监督条款',
            /* 展期不是免费的：预算被审计后，一块支出被永久锁死（rigid），
               经济也要为「可信度」付一次代价。 */
            effect: { legit: -6, theirRel: -10, debtReset: 0.55, gdpPct: -2.5, rigid: 3, mark: '债务展期' },
            then: [{ years: 3, kind: 'refiBill' }] },
          { label: '紧缩偿还，自己扛',
            effect: { stab: -9, gdpPct: -4, debtReset: 0.18, legit: 4, mark: '紧缩还债' } },
          { label: '主权违约，一次性出清',
            effect: { debtReset: 0.10, gdpPct: -7, theirRel: -25, open: -6, stab: -5, legit: -3, mark: '主权违约' } }
        ]
      }
    ]
  },
  {
    /* 中等收入陷阱：爬到这个收入段才配遇到 */
    id: 'cx_trap',
    name: '陷阱',
    tag: '结构',
    when: { minTurn: 15, gdpAbove: 40, gdpBelow: 130 },
    steps: [
      {
        text: '工资涨上来了，订单开始往更便宜的地方走。想往上做，核心技术在别人手里；想往下守，成本已经回不去。三份提案，每份都写着「必须尽快决定」，每份的附件里都有一份裁撤名单。',
        choices: [
          { label: '往上游挤：砸研发和设备',
            effect: { treasuryPct: -0.14, tech: 6, ind: 4, unrest: 3, mark: '往上游挤' },
            then: [{ years: 4, kind: 'trapBill', data: function(p){ return { route: 'up', p: 0.10 + p.tech*0.004 + p.ind*0.003 }; } }] },
          { label: '守住中低端：压成本、压工资',
            effect: { stab: -5, unrest: 6, gdpPct: 2, open: -2, mark: '守住成本优势' },
            then: [{ years: 4, kind: 'trapBill', data: { route: 'hold' } }] },
          { label: '转向内需：把分配改一改',
            effect: { legit: 5, coh: 4, gdpPct: -3, unrest: -3, mark: '转向内需' },
            then: [{ years: 4, kind: 'trapBill', data: { route: 'home' } }] }
        ]
      }
    ]
  },
  {
    /* 总账：高收入国家的天花板，不是陷阱是账单 */
    id: 'cx_gen',
    name: '总账',
    tag: '结构',
    when: { minTurn: 17, gdpAbove: 120 },
    steps: [
      {
        text: '增速从两位数掉到个位数，第一年没人当回事，第三年所有人都开始算。三份报告放在桌上：一份说继续加杠杆，把周期再拖五年；一份说主动减速，趁还有钱把结构换掉；一份说把增量让给居民，先稳住人。三份都对。三份都要有人付账。',
        choices: [
          { label: '加杠杆，买五年时间',
            effect: { debtPct: 0.35, gdpPct: 3, stab: 2, mark: '用杠杆买时间' },
            then: [{ years: 4, kind: 'genBill', data: { route: 'lever' } }] },
          { label: '主动减速，趁有钱换结构',
            effect: { gdpPct: -4, tech: 5, ind: 4, unrest: 4, mark: '硬着陆换结构' },
            then: [{ years: 4, kind: 'genBill', data: { route: 'land' } }] },
          { label: '分配改革，把增量让出去',
            effect: { legit: 6, coh: 5, gdpPct: -2, unrest: -4, mark: '把增量让给居民' },
            then: [{ years: 4, kind: 'genBill', data: { route: 'dist' } }] }
        ]
      }
    ]
  },
  {
    /* 量出制入：先定支出再摊收入，税外加税的口子从制度顺序里长出来 */
    id: 'cx_fisc',
    name: '摊派',
    tag: '财政',
    when: { minTurn: 8, treasuryRatioBelow: 0.15 },
    steps: [
      {
        text: '财政部把来年的预算先算出来，再把总额摊到各州各县。支出定在前面，收入跟在后面，缺口一出现，加税的口子就开了。会议室里没人反对这个顺序，因为它已经写进章程。',
        choices: [
          { label: '先定支出再摊派，税外加税',
            effect: { treasuryPct: 0.12, corr: 6, stab: -5, gdpPct: -3, mark: '量出制入，税外加税' },
            then: [{ years: 4, kind: 'fiscBill', data: { route: 'extort' } }] },
          { label: '紧缩节流，砍刚性支出',
            effect: { treasuryPct: -0.06, unrest: 5, legit: -3, stab: -4, mark: '紧缩节流' } },
          { label: '借新债补缺口',
            effect: { debtPct: 0.20, treasuryPct: 0.08, legit: -2, mark: '借债续命' },
            then: [{ years: 4, kind: 'fiscBill', data: { route: 'debt' } }] }
        ]
      }
    ]
  },
  {
    /* 信用货币超发：准备金掏空后印新钞，信用是纸币的底子 */
    id: 'cx_currency',
    name: '变钞',
    tag: '财政',
    when: { minTurn: 10, debtRatioAbove: 2.5 },
    steps: [
      {
        text: '准备金早就被军费和工程掏空，印新钞、明定旧钞折价是最快的补窟窿办法。会上有人说纸币靠的是信用，这么搞信用就没了。这句话被记进会议记录，没有被采纳。',
        choices: [
          { label: '发钞兜底，明定折价',
            effect: { treasuryPct: 0.15, unrest: 8, stab: -8, gdpPct: -5, legit: -6, mark: '变钞超发' },
            then: [{ years: 4, kind: 'currencyBill' }] },
          { label: '硬扛紧缩，回收流动性',
            effect: { gdpPct: -4, treasuryPct: -0.06, unrest: 4, stab: -2, mark: '紧缩回收' } },
          { label: '债务重组，谈判延期',
            effect: { debtReset: 0.45, gdpPct: -3, theirRel: -12, open: -3, mark: '债务重组' } }
        ]
      }
    ]
  },
  {
    /* 正规渠道收不上来时：亲信下场、整肃税官、地方自筹，三条路三种后患 */
    id: 'cx_levy',
    name: '税卡',
    tag: '财政',
    when: { minTurn: 10, corrAbove: 65 },
    steps: [
      {
        text: '正规税册收不上来，经手人层层截留。三条路摆在桌上：派自己人绕过税官直接征，整肃税官重建渠道，或者把筹款权下放给地方，设卡抽厘。',
        choices: [
          { label: '派亲信绕过税官直接征敛',
            effect: { treasuryPct: 0.10, legit: -5, corr: 6, mark: '亲信下场收税' },
            then: [{ years: 4, kind: 'levyBill', data: { route: 'court' } }] },
          { label: '整肃税官，重建正规渠道',
            effect: { corr: -10, treasuryPct: -0.05, unrest: 3, legit: 3, mark: '整肃税官' } },
          { label: '放权地方就地筹款，设卡抽厘',
            effect: { treasuryPct: 0.08, corr: 5, mark: '地方自筹抽厘' },
            then: [{ years: 4, kind: 'levyBill', data: { route: 'local' } }] }
        ]
      }
    ]
  },
  {
    /* 强制收兑：库存见底时名义币改，实质收割有储蓄的基本盘 */
    id: 'cx_seize',
    name: '收兑',
    tag: '财政',
    when: { minTurn: 13, treasuryRatioBelow: 0.15 },
    steps: [
      {
        text: '国库见底，账面上的硬通货只剩零头。一份币改方案把民间持有的金银外汇列入限期兑换，名义是稳定币值，期限一到不换即没收。城市里有储蓄的人最先算账。',
        choices: [
          { label: '名义币改，强制收兑民间硬通货',
            effect: { treasuryPct: 0.20, legit: -12, unrest: 10, stab: -9, mark: '强制收兑民间硬通货' },
            then: [{ years: 4, kind: 'seizeBill' }] },
          { label: '继续印钞稀释存量',
            effect: { debtPct: 0.18, treasuryPct: 0.08, unrest: 6, stab: -4, gdpPct: -3, mark: '印钞稀释' } },
          { label: '公开承认财政破产，重组账目',
            effect: { legit: 4, debtReset: 0.30, gdpPct: -5, theirRel: -20, open: -5, mark: '公开财政破产' } }
        ]
      }
    ]
  },
  /* M68 左翼革命专属事件树 */
  {
    id: 'cx_labor',
    name: '工运风暴',
    tag: '意识形态',
    when: { minTurn: 5, ideology: 'left' },
    steps: [
      {
        text: '工厂里的排班表被贴满了小字报。工人要求八小时、要求涨薪，车间主任压不住，工会代表把请愿书拍在办公桌上。门外越聚越多，街道上已经有人举着旗子。',
        choices: [
          { label: '弹压罢工，抓带头的',
            effect: { unrest: -6, legit: 3, corr: 2, mark: '弹压工运' } },
          { label: '答应八小时，让利福利',
            effect: { treasuryPct: -0.08, unrest: -4, ind: -2, mark: '让步福利' } },
          { label: '放任自流，让工运自己发酵',
            effect: { unrest: 6, ind: 2, mark: '工运失控' } }
        ]
      }
    ]
  },
  {
    id: 'cx_meal',
    name: '大锅饭危机',
    tag: '意识形态',
    when: { minTurn: 7, ideology: 'left' },
    steps: [
      {
        text: '干多干少一个样，食堂的大锅饭越熬越稀。老师傅躺平了，年轻人往外跑，账本上产量一年比一年虚。委员会里吵翻了天，平均主义这口锅，到底掀不掀。',
        choices: [
          { label: '保住平均，财政补贴硬撑',
            effect: { treasuryPct: -0.10, stab: 3, ind: -3, mark: '补贴大锅饭' } },
          { label: '砸锅分灶，计件奖勤罚懒',
            effect: { ind: 4, unrest: 5, legit: 2, mark: '计件改革' } },
          { label: '放任混日子，集体磨洋工',
            effect: { ind: -4, gdpShock: -0.03, unrest: 3, mark: '集体磨洋工' } }
        ]
      }
    ]
  },
  /* M69 时代专属事件窗口 */
  {
    id: 'cx_dotcom',
    name: '互联网热潮',
    tag: '时代·2000s',
    when: { minTurn: 3, era: 1 },
    steps: [
      {
        text: '屏幕那头忽然冒出一个叫「互联网」的东西。咖啡馆里人人在谈 .com，风投排着队往网址里砸钱。会议室里摆着三条路：押注扶持、稳健监管，或者干脆看着别人玩。',
        choices: [
          { label: '大力扶持，砸钱换科技暴涨',
            effect: { treasuryPct: -0.12, tech: 6, mark: '押注互联网' },
            then: [{ years: 4, kind: 'bubbleCrash' }] },
          { label: '稳健监管，平稳发展',
            effect: { tech: 2, stab: 2, mark: '稳健监管互联网' } },
          { label: '错失良机，冷眼旁观',
            effect: { tech: -2, mark: '错失互联网' } }
        ]
      }
    ]
  },
  {
    id: 'cx_shale',
    name: '页岩气与移动浪潮',
    tag: '时代·2010s',
    when: { minTurn: 8, era: 2 },
    steps: [
      {
        text: '压裂技术让地下燃气抽了出来，另一边掌心大小的手机装下了整个网络。旧能源和新终端同时敲门，押哪一头，决定未来十年的家底。',
        choices: [
          { label: '押页岩气，能源独立',
            effect: { ind: 3, gdpShock: 0.02, mark: '押注页岩气' } },
          { label: '押移动互联网，软件超车',
            effect: { tech: 4, gdpShock: 0.03, mark: '押注移动互联网' } },
          { label: '观望，两头不沾',
            effect: { mark: '观望浪潮' } }
        ]
      }
    ]
  },
  {
    id: 'cx_plague',
    name: '大流行考验',
    tag: '时代·2020s',
    when: { minTurn: 12, era: 3 },
    steps: [
      {
        text: '一种新病从边境传了进来。封城则工厂停摆、国库吃紧；放开则人命与医疗一起被挤兑。内阁吵了一整夜，账单总得有人签。',
        choices: [
          { label: '封城管控，经济停摆换平安',
            effect: { gdpPct: -8, unrest: -3, mark: '封城管控' } },
          { label: '放开通行，死伤惨重保运转',
            effect: { unrest: 8, pop: -2, tech: 2, mark: '放开通行' } }
        ]
      }
    ]
  }
];

const CRISIS = (function(){

  /* AI 的力度系数：它没得选，只能硬扛；但不是不扛 */
  const AI_SCALE = 0.55;

  /* ---------- 每局的到期时间在开局时定好，同一局内不变 ----------
     AI 的区间比玩家更宽：世界不该在同一年集体撞上同一堵墙。 */
  function planFor(spread){
    const w = spread || 0;
    return {
      cx_tech: 7 + Math.floor(Math.random()*(4+w)),    // 玩家 7~10，AI 7~13
      cx_pop:  10 + Math.floor(Math.random()*(5+w)),   // 玩家 10~14，AI 10~18
      cx_debt: 0,                                      // 条件触发，看债务
      cx_trap: 14 + Math.floor(Math.random()*(5+w)),   // 玩家 14~18，AI 14~23
      cx_gen:  17 + Math.floor(Math.random()*(4+w)),  // 玩家 17~20，AI 17~24
      cx_fisc:  6 + Math.floor(Math.random()*(3+w)),
      cx_currency: 9 + Math.floor(Math.random()*(4+w)),
      cx_levy:  10 + Math.floor(Math.random()*(4+w)),
      cx_seize: 13 + Math.floor(Math.random()*(4+w))
    };
  }

  function init(G){
    if(G.crisisPlan) return;
    G.crisisPlan = planFor(0);
    /* AI 国家也各有一份到期表：世界不是围着玩家转的 */
    G.countries.forEach(function(c){
      if(c.ai && !c.crisisPlan) c.crisisPlan = planFor(6);
    });
  }

  function byId(id){
    for(let i=0;i<CRISES.length;i++) if(CRISES[i].id === id) return CRISES[i];
    return null;
  }

  function condOk(ch, p, G){
    const w = ch.when || {};
    if(w.debtRatioAbove !== undefined && p.debt/Math.max(30,p.gdp) < w.debtRatioAbove) return false;
    if(w.gdpAbove !== undefined && p.gdp < w.gdpAbove) return false;
    if(w.gdpBelow !== undefined && p.gdp > w.gdpBelow) return false;
    if(w.techAbove !== undefined && p.tech < w.techAbove) return false;
    if(w.corrAbove !== undefined && p.corr < w.corrAbove) return false;
    if(w.unrestAbove !== undefined && p.unrest < w.unrestAbove) return false;
    if(w.treasuryRatioBelow !== undefined && p.treasury/Math.max(30,p.gdp) >= w.treasuryRatioBelow) return false;
    if(w.ideology && typeof IDEO !== 'undefined' && IDEO.of(p) !== w.ideology) return false;
    if(w.era !== undefined && typeof ERA !== 'undefined' && G && ERA.ofYear(G.year) !== w.era) return false;
    return true;
  }

  /* 到点就挂起，不等随机数 */
  function maybe(G){
    const p = G.countries[0];
    if(!p || !p.alive || G.pendingChain) return false;
    if(!G.crisisPlan) init(G);
    G.usedCrises = G.usedCrises || [];

    for(let i=0;i<CRISES.length;i++){
      const ch = CRISES[i];
      if(G.usedCrises.indexOf(ch.id) >= 0) continue;
      const due = G.crisisPlan[ch.id] || 0;
      if(G.turn < due) continue;
      if(G.turn < (ch.when.minTurn || 0)) continue;
      if(!condOk(ch, p, G)) continue;
      /* M61 环境保护法：恶性事件触发概率 ×0.7（三成概率被环评拦下） */
      if(p.laws && p.laws.environment && Math.random() > 0.7) continue;

      G.pendingChain = { id: ch.id, step: 0, crisis: true };
      G.usedCrises.push(ch.id);
      return true;
    }
    return false;
  }

  /* ---------- AI 国家面对同一批危机 ----------
     它不弹窗，它按政体与执政路线选。选完走同一条 applyEffects、
     同一个延迟账单。玩家看到的只是「某国发生了某件事」。 */
  function pickChoice(c, ch){
    if(ch.id === 'cx_tech'){
      if(c.aiDoctrine === 'traditional') return 2;              // 谁也不得罪，两边各投一点
      if(c.aiDoctrine === 'hard') return 0;                     // 强硬派信制造
      return (c.open > c.ind) ? 1 : 0;                          // 改革派看比较优势
    }
    if(ch.id === 'cx_pop'){
      if(c.aiDoctrine === 'reform') return 1;                   // 改革派敢开口谈移民
      if(c.gdp > 90) return 2;                                  // 有钱就机器换人
      return 0;                                                 // 没钱只能延退
    }
    if(ch.id === 'cx_debt'){
      if(c.regime === '失败国家') return 2;                      // 违约
      if(c.regime === '军政府' || c.aiDoctrine === 'hard') return 1;    // 紧缩
      return 0;                                                 // 展期
    }
    if(ch.id === 'cx_trap'){
      if(c.aiDoctrine === 'reform') return 0;                   // 往上游挤
      if(c.regime === 'unitary_syncretic' || c.regime === '军政府') return 1;    // 守成本
      return 2;                                                 // 内需
    }
    if(ch.id === 'cx_gen'){
      if(c.aiDoctrine === 'hard') return 0;                     // 加杠杆
      if(c.aiDoctrine === 'reform') return 1;                   // 减速换结构
      return 2;                                                 // 分配
    }
    if(ch.id === 'cx_fisc'){
      if(c.aiDoctrine === 'hard') return 0;                      // 强硬派信摊派
      if(c.aiDoctrine === 'reform') return 1;                   // 改革派砍刚性
      return 2;                                                 // 其余借债
    }
    if(ch.id === 'cx_currency'){
      if(c.regime === '失败国家') return 0;                      // 发钞兜底
      if(c.aiDoctrine === 'hard') return 1;                     // 硬扛紧缩
      return 2;                                                 // 重组
    }
    if(ch.id === 'cx_levy'){
      if(c.regime === 'unitary_syncretic' || c.regime === '军政府') return 0;  // 亲信下场
      if(c.aiDoctrine === 'reform') return 1;                   // 整肃税官
      return 2;                                                 // 地方自筹
    }
    if(ch.id === 'cx_seize'){
      if(c.regime === '失败国家') return 0;                      // 强制收兑
      if(c.aiDoctrine === 'hard') return 1;                     // 印钞稀释
      return 2;                                                 // 公开破产
    }
    return Math.floor(Math.random()*ch.steps[0].choices.length);
  }

  /* 世界新闻：只报大国的结构性事件，且一年最多一条。
     世界要让人觉得在动，但不能把玩家的日志挤满别国的账单。
     玩家读长文，别人读一句话——同一件事，不同的信息密度。 */
  function say(c, cls, long, short){
    if(typeof addLog !== 'function' || typeof G === 'undefined') return;
    const isMe = c.id === G.countries[0].id;
    if(isMe){ addLog(G.year, cls, long); return; }
    let rank = 0;
    G.countries.forEach(function(x){ if(x.alive && x.gdp > c.gdp) rank++; });
    if(rank >= 5) return;
    if(G._cxNewsYear === G.year) return;      // 本年已经报过一条
    G._cxNewsYear = G.year;
    addLog(G.year, cls, '【' + c.name + '】' + (short || long));
  }

  function stepAI(G){
    if(typeof CHAIN_RUN === 'undefined' || !CHAIN_RUN.applyEffects) return;
    G.countries.forEach(function(c){
      if(!c.alive || !c.ai) return;
      if(!c.crisisPlan) c.crisisPlan = planFor(0);
      c.usedCrises = c.usedCrises || [];

      for(let i=0;i<CRISES.length;i++){
        const ch = CRISES[i];
        if(c.usedCrises.indexOf(ch.id) >= 0) continue;
        const due = c.crisisPlan[ch.id] || 0;
        if(G.turn < due) continue;
        if(G.turn < (ch.when.minTurn || 0)) continue;
        if(!condOk(ch, c, G)) continue;

        c.usedCrises.push(ch.id);
        const choice = ch.steps[0].choices[pickChoice(c, ch)];
        CHAIN_RUN.applyEffects(c, choice.effect, G, AI_SCALE, { mark: false });
        (choice.then || []).forEach(function(t){
          /* M71 AI 公平：AI 的泡沫破裂也进全球延迟队列，四年后一样爆 */
          if(t.kind === 'bubbleCrash' && typeof scheduleMod === 'function'){
            scheduleMod(G, t.years || 4, { gdpPct: -45, treasuryPct: -0.25, unrest: 10, mark: '互联网泡沫破裂' }, c.id);
            return;
          }
          const data = (typeof t.data === 'function') ? t.data(c) : (t.data || null);
          queue(c, t.years || 3, t.kind, data);
        });
        /* 不播报「它选了什么」——只播报四年后的结果。
           选择本身不是新闻，代价才是。 */
        break;   // 一年最多结一次账
      }
    });
  }

  /* ---------- 延迟账单：技术路线揭晓 ---------- */
  PENDING.techBet = function(c, d){
    if(!d) return;
    const win = Math.random() < d.p;
    const route = (d.route === 'manu' ? '制造' : '平台');
    if(win){
      c.tech = clamp(c.tech + 7);
      c.gdp = c.gdp * 1.05;
      c.legit = clamp(c.legit + 3);
      say(c, 'good',
        '五年前押的「' + route + '」路线成了。订单开始排队，'
        + '当初投票反对的人现在说「我早就看好」。没有人提那五年是怎么熬过来的。',
        '五年前押的「' + route + '」路线成了，订单开始排队。');
    } else {
      c.tech = clamp(c.tech - 5);
      c.gdp = c.gdp * 0.97;
      c.treasury = Math.max(0, c.treasury - c.gdp*0.05);
      c.unrest = clamp(c.unrest + 4);
      say(c, 'bad',
        '五年前押的「' + route + '」路线错了。产线还在，市场没了。'
        + '当初写可行性报告的人已经调走，签字的那一页被归档。',
        '五年前押的「' + route + '」路线错了，产线还在，市场没了。');
      if(c.id === G.countries[0].id){
        c.marksLog = c.marksLog || [];
        c.marksLog.push('一次押错的产业路线（' + route + '）');
      }
    }
  };

  /* ---------- 延迟账单：人口方案的代价 ---------- */
  PENDING.popBill = function(c, d){
    const route = (d && d.route) || 'aging';
    if(route === 'aging'){
      c.stab = clamp(c.stab - 3);
      c.treasury = Math.max(0, c.treasury - c.gdp*0.07);
      c.unrest = clamp(c.unrest + 2);
      say(c, 'bad',
        '延退落地的第四年，医院的走廊里排起了队，企业开始劝退五十岁以上的人。'
        + '社保缺口补上了一半，另一半挪给了医保。',
        '延退落地第四年，缺口补上一半，另一半挪给了医保。');
    } else if(route === 'migration'){
      c.unrest = clamp(c.unrest + 5);
      c.coh = clamp(c.coh - 2);
      c.gdp = c.gdp * 1.012;
      say(c, 'neutral',
        '移民补上了工厂的缺口，也补上了街区的摩擦。第二代开始上学，'
        + '课本里加了三种语言的家长通知。',
        '移民补上了工厂的缺口，也补上了街区的摩擦。');
    } else {
      c.gdp = c.gdp * 1.035;
      c.unrest = clamp(c.unrest + 7);
      c.agr = clamp(c.agr - 2);
      say(c, 'bad',
        '机器换人见了效，产量上去了，人也下来了。三个县的劳务市场挤满了四十岁以上的技工，'
        + '招聘启事上写着「三十五岁以下」。',
        '机器换人见了效，产量上去了，四十岁以上的技工挤满了劳务市场。');
    }
  };

  /* ---------- 延迟账单：展期后的监督条款 ---------- */
  PENDING.refiBill = function(c){
    c.treasury = Math.max(0, c.treasury - c.gdp*0.05);
    c.open = clamp(c.open + 3);
    c.legit = clamp(c.legit - 2);
    say(c, 'neutral',
      '展期条款开始执行：预算要先过债主的审计，三个部委的支出被退回重编。'
      + '财政部长在内部会上说，我们现在是替别人管钱。',
      '展期条款生效，预算从此要先过债主的审计。');
  };

  /* ---------- 延迟账单：陷阱里的四条路 ---------- */
  PENDING.trapBill = function(c, d){
    const route = (d && d.route) || 'hold';
    if(route === 'up'){
      const win = Math.random() < (d.p || 0.4);
      if(win){
        c.tech = clamp(c.tech + 8);
        c.ind = clamp(c.ind + 4);
        c.gdp = c.gdp * 1.05;
        c.legit = clamp(c.legit + 2);
        say(c, 'good',
          '四年前砸下去的研发线，第一批国产替代品出库了。'
          + '报价比进口低两成，售后还要再学三年——但门是自己推开的。',
          '四年前砸的研发线出成果了，第一批国产替代品出库。');
      } else {
        c.tech = clamp(c.tech - 4);
        c.gdp = c.gdp * 0.98;
        c.treasury = Math.max(0, c.treasury - c.gdp*0.06);
        c.unrest = clamp(c.unrest + 4);
        say(c, 'bad',
          '四年前砸下去的研发线，做出来的东西没人买。设备还在折旧，团队被挖走了一半。'
          + '审计报告写：路线正确，执行偏差。',
          '四年前砸的研发线，做出来的东西没人买。');
        if(c.id === G.countries[0].id){
          c.marksLog = c.marksLog || [];
          c.marksLog.push('一次没挤上去的产业升级');
        }
      }
    } else if(route === 'hold'){
      c.gdp = c.gdp * 0.985;
      c.stab = clamp(c.stab - 2);
      c.unrest = clamp(c.unrest + 3);
      c.open = clamp(c.open - 2);
      say(c, 'bad',
        '订单还是走了。厂子没倒，只是从三班倒改成两班，再改成一班。'
        + '县里说这是「腾笼换鸟」，笼子空了两年，鸟还没来。',
        '订单还是走了，厂子从三班倒改成两班，再改成一班。');
    } else {
      c.gdp = c.gdp * 1.02;
      c.stab = clamp(c.stab + 3);
      c.legit = clamp(c.legit + 2);
      c.corr = clamp(c.corr + 2);
      say(c, 'good',
        '内需起来了：县城开了第一家电影院，家电下乡的补贴发到第三轮。'
        + '既得利益也开始反噬，但这一次民意站在改革这边。',
        '内需起来了，居民消费第一次跑赢投资。');
    }
  };

  /* ---------- 延迟账单：总账 ---------- */
  PENDING.genBill = function(c, d){
    const route = (d && d.route) || 'lever';
    if(route === 'lever'){
      c.gdp = c.gdp * 0.95;
      c.debt = Math.max(0, c.debt + c.gdp*0.12);
      c.unrest = clamp(c.unrest + 5);
      c.stab = clamp(c.stab - 3);
      say(c, 'bad',
        '借来的五年用完了。利息已经吃掉新增财政收入的一半，'
        + '再借一笔的利率比上一笔高两个点。没人再提「周期会自己回来」。',
        '借来的五年用完了，利息吃掉新增财政收入的一半。');
      if(c.id === G.countries[0].id){
        c.marksLog = c.marksLog || [];
        c.marksLog.push('一次靠加杠杆买来的时间');
      }
    } else if(route === 'land'){
      c.gdp = c.gdp * 1.03;
      c.tech = clamp(c.tech + 5);
      c.ind = clamp(c.ind + 3);
      c.unrest = clamp(c.unrest + 2);
      say(c, 'good',
        '减速的第三年，增速稳在低个位数，但增量换了地方：'
        + '一台设备的利润顶过去十吨原料。当初骂「自废武功」的人，现在改口叫「提前出清」。',
        '减速第三年，增速稳在低个位数，但增量的质量换了。');
    } else {
      c.stab = clamp(c.stab + 4);
      c.legit = clamp(c.legit + 3);
      c.gdp = c.gdp * 1.02;
      c.corr = clamp(c.corr + 3);
      c.unrest = clamp(c.unrest - 2);
      say(c, 'good',
        '分配改完的第四年，居民消费第一次跑赢投资。'
        + '代价是三个垄断部门的利润表难看了一整年，董事会上有人拍了桌子。',
        '分配改完第四年，居民消费第一次跑赢投资。');
    }
  };

  /* ---------- 延迟账单：摊派的两种后患 ---------- */
  PENDING.fiscBill = function(c, d){
    const route = (d && d.route) || 'extort';
    if(route === 'extort'){
      c.gdp = c.gdp * 0.97;
      c.treasury = Math.max(0, c.treasury - c.gdp*0.06);
      c.unrest = clamp(c.unrest + 3);
      c.corr = clamp(c.corr + 3);
      say(c, 'bad',
        '摊派的第四年，税基被刮薄了。在册的人跑了一半，留下的把账做平，新征的税抵不上流失的户。',
        '摊派第四年，税基刮薄，在册人户流失。');
    } else {
      c.debt = Math.max(0, c.debt + c.gdp*0.10);
      c.stab = clamp(c.stab - 2);
      c.unrest = clamp(c.unrest + 3);
      say(c, 'bad',
        '借来的第四年，利息吃掉新增财政收入的一半，再借一笔的利率又高了两个点。',
        '借债第四年，利息吃掉新增收入一半。');
    }
  };

  /* ---------- 延迟账单：变钞后的信用崩塌 ---------- */
  PENDING.currencyBill = function(c){
    c.gdp = c.gdp * 0.95;
    c.unrest = clamp(c.unrest + 6);
    c.stab = clamp(c.stab - 4);
    c.open = clamp(c.open - 3);
    c.treasury = Math.max(0, c.treasury - c.gdp*0.05);
    say(c, 'bad',
      '新钞的第四年，店铺开始拒收纸币，交易退回以物易物。账面上的收入还在，市面上的信用没了。',
      '新钞第四年，信用崩塌，交易退回以物易物。');
  };

  /* ---------- 延迟账单：税卡的两条路 ---------- */
  PENDING.levyBill = function(c, d){
    const route = (d && d.route) || 'court';
    if(route === 'court'){
      c.legit = clamp(c.legit - 3);
      c.corr = clamp(c.corr + 4);
      c.gdp = c.gdp * 0.99;
      say(c, 'bad',
        '亲信收税的第四年，税基没养回来，路上的人看见收税的就关门。正规渠道的账册彻底没人认。',
        '亲信收税第四年，正规渠道账册失效。');
    } else {
      c.corr = clamp(c.corr + 6);
      c.unrest = clamp(c.unrest + 4);
      if(c.id === G.countries[0].id){
        c.marksLog = c.marksLog || [];
        c.marksLog.push('财权随筹款权下移地方');
      }
      say(c, 'bad',
        '地方抽厘的第四年，关卡越设越多，货从上游到下游要被剥几十层皮。钱在谁手里，兵就在谁手里，中央事后只能伸手要。',
        '地方抽厘第四年，关卡林立，财权下移。');
    }
  };

  /* ---------- 延迟账单：收兑后的基本盘流失 ---------- */
  PENDING.seizeBill = function(c){
    c.legit = clamp(c.legit - 8);
    c.unrest = clamp(c.unrest + 6);
    c.stab = clamp(c.stab - 4);
    c.gdp = c.gdp * 0.96;
    if(c.id === G.countries[0].id){
      c.marksLog = c.marksLog || [];
      c.marksLog.push('基本盘被收割，中产流失');
    }
    say(c, 'bad',
      '收兑的第四年，交过硬通货的人倾了家，城市里再没有愿意储蓄的人。通胀雪崩之后，留下的只有一纸收据。',
      '收兑第四年，中产流失，城市储蓄见底。');
  };

  return { init, maybe, stepAI, byId, condOk, pickChoice, LIST: CRISES };
})();
