/* ============================================================
   三十年 · 真实世界历史事件库（1996—2026）
   ------------------------------------------------------------
   · 仅供游戏推演，文案为中性档案体，不评价任何现实政体或立场。
   · effect 可用键：gdpMul / gdpAdd / stab / legit / unrest / corr /
     open / tech / ind / agr / mil / treasury / debt / coh / pop。
   · scope: 'cn' 主要影响乾国玩家；'world' 全球事件。
   · when: 触发条件，c 为玩家国家对象，G 为全局（含 G.year）。
   ============================================================ */
const REAL_EVENTS = [
  {
    id: 'asia_crisis_1997', year: 1997, name: '亚洲金融风暴', tag: '经济', scope: 'world',
    text: '一场始于区域货币市场的抛售迅速蔓延，多国本币对美元急跌，股市与地产同步下挫。资本外流迫使央行要么消耗储备护盘，要么放手贬值。港口集装箱吞吐量与外债偿付表被同时摆上桌面，决策必须在出口竞争力与金融稳定之间取舍。',
    when: function(c, G){ return G.year === 1997; },
    choices: [
      { label: '让本币贬值，保出口竞争力', effect: {gdpMul:0.94, ind:3, open:4, debt:8, stab:-3}, note: '出口回暖，但外债的本币成本上升，金融体系承压。' },
      { label: '动用外汇储备捍卫汇率', effect: {gdpMul:0.97, treasury:-18, stab:2, legit:2, open:-3}, note: '币值暂时稳住，储备见底，下一轮冲击的缓冲变薄。' },
      { label: '接受国际援助并实施紧缩', effect: {gdpMul:0.90, debt:-15, stab:-6, unrest:6, corr:2}, note: '短期阵痛明显，结构问题被迫暴露，民众不满上升。' }
    ]
  },
  {
    id: 'russia_default_1998', year: 1998, name: '俄罗斯债务违约', tag: '经济', scope: 'world',
    text: '八月，一纸延期偿付公告让短期国债价格崩塌，本币在数周内大幅走低，银行间市场停摆。进口商品价格跳升，工资与养老金拖欠扩大。财政部在印钞、重组与紧缩三条路之间徘徊，每一条都意味着不同群体承担代价。',
    when: function(c, G){ return G.year === 1998; },
    choices: [
      { label: '债务重组，谈判延期偿付', effect: {debt:-20, gdpMul:0.92, corr:4, stab:-4}, note: '账面债务减轻，融资信誉受损，未来借款成本抬升。' },
      { label: '增发货币兜底银行体系', effect: {gdpMul:0.88, treasury:-10, unrest:8, stab:-6, ind:-3}, note: '银行暂时止血，通胀与储蓄缩水引发广泛不满。' },
      { label: '财政紧缩换取外部援助', effect: {debt:-25, gdpMul:0.94, stab:-5, legit:-3, open:3}, note: '援助到位，但削减支出加深了经济收缩与社会压力。' }
    ]
  },
  {
    id: 'euro_launch_1999', year: 1999, name: '欧元启动', tag: '经济', scope: 'world',
    text: '年初，首批十一国货币以固定汇率锁定，一种新的共同货币进入账本与合同。跨境报价、结算与债券发行开始重排，各国央行的利率权限随之收拢。对于环伺其外的经济体，是靠近这一货币锚，还是保持本币政策的独立，成为年度金融议题。',
    when: function(c, G){ return G.year === 1999; },
    choices: [
      { label: '推进本币与欧元挂钩改革', effect: {open:5, tech:2, gdpMul:1.02, stab:2, ind:2}, note: '贸易结算更便利，货币政策空间相应收窄。' },
      { label: '保持独立货币政策', effect: {gdpMul:0.99, open:-2, stab:1, legit:2}, note: '保留调控自主权，但跨境融资成本相对上升。' },
      { label: '加快金融业对标与开放', effect: {open:8, gdpMul:1.03, corr:-3, unrest:3, ind:3}, note: '资本流入增加，监管滞后带来新的风险敞口。' }
    ]
  },
  {
    id: 'nato_yugoslavia_1999', year: 1999, name: '北约空袭南联盟', tag: '战争', scope: 'world',
    text: '三月起，持续数十天的空中打击越过国界展开，避难车队与停火谈判同时出现在新闻画面中。各国在是否参战、是否调停、如何定位自身角色上出现明显分歧。军事资源、国际关系与国内舆论被同时牵动。',
    when: function(c, G){ return G.year === 1999; },
    choices: [
      { label: '参与多国军事行动', effect: {mil:4, stab:-2, legit:-3, open:2, treasury:-8}, note: '强化了与安全组织的关系，国内反战声音上升。' },
      { label: '主张外交调停停火', effect: {legit:3, open:3, stab:1, mil:-1}, note: '赢得斡旋声誉，但未能阻止战事延续。' },
      { label: '公开反对但不直接介入', effect: {legit:2, open:-4, stab:-2, coh:3}, note: '国内凝聚增强，与部分国家关系趋冷。' }
    ]
  },
  {
    id: 'dotcom_burst_2000', year: 2000, name: '互联网泡沫破裂', tag: '经济', scope: 'world',
    text: '春天之后，科技股连续下挫，上市融资窗口收窄，大批依赖风险资本的初创公司停摆。电信与设备订单被取消，写字楼空置率上升。决策者面对的是救市、出清还是借机重构产业的不同路径。',
    when: function(c, G){ return G.year === 2000; },
    choices: [
      { label: '注资救市，稳住科技融资', effect: {treasury:-20, tech:3, gdpMul:0.97, debt:10}, note: '企业存活率提高，公共资金被套牢的风险上升。' },
      { label: '顺势出清过剩产能', effect: {gdpMul:0.93, tech:-4, ind:-3, debt:-10, stab:-4}, note: '低效资产被淘汰，短期失业与增长下滑明显。' },
      { label: '补贴科技转型与基础设施', effect: {treasury:-15, tech:5, ind:4, gdpMul:0.99, debt:8}, note: '为下一轮增长铺路，财政负担同步累积。' }
    ]
  },
  {
    id: 'nine_eleven_2001', year: 2001, name: '九一一事件', tag: '灾难', scope: 'world',
    text: '九月十一日，数架客机被劫持后撞击地标建筑，伤亡规模空前。机场一度全面停飞，边境与金融系统进入高度戒备。各国在加强国内安全、开展境外行动与维持社会开放之间，面临几乎无法同时满足的要求。',
    when: function(c, G){ return G.year === 2001; },
    choices: [
      { label: '全面强化国内安全体系', effect: {stab:4, open:-6, corr:5, treasury:-12, legit:2}, note: '安全感回升，边境与民间往来显著放缓。' },
      { label: '发起境外反恐行动', effect: {mil:5, stab:2, open:-3, treasury:-18, legit:-2}, note: '展示了行动能力，长期军费与外交代价上升。' },
      { label: '克制处理，维持社会开放', effect: {open:4, gdpMul:0.98, stab:-4, legit:-3}, note: '开放得以延续，安全漏洞带来的风险仍然高悬。' }
    ]
  },
  {
    id: 'afghan_war_2001', year: 2001, name: '阿富汗战争', tag: '战争', scope: 'world',
    text: '十月起，针对庇护武装组织的军事行动展开，山地国家的通信与交通节点接连被打击。同盟体系被迅速动员，而战后秩序如何安排几乎无人有清晰方案。出兵、有限支援或置身事外，各有权衡。',
    when: function(c, G){ return G.year === 2001; },
    choices: [
      { label: '出兵参与作战', effect: {mil:6, treasury:-20, stab:-2, legit:-3, open:-2}, note: '军事影响力扩大，开支与社会分歧随之上升。' },
      { label: '仅提供情报与后勤支援', effect: {mil:2, treasury:-6, stab:1, open:1, legit:1}, note: '承担有限成本，也只获得有限的话语权。' },
      { label: '不参与，保持距离', effect: {stab:2, open:2, legit:2, mil:-2}, note: '避免卷入消耗，同盟内的份量有所下降。' }
    ]
  },
  {
    id: 'china_wto_2001', year: 2001, name: '加入世界贸易组织', tag: '外交', scope: 'cn',
    text: '十二月，历时多年的谈判落定，乾国正式成为世界贸易组织成员。关税清单与服务业准入表被逐项翻开，沿海工厂迎来订单，农业与部分国企感到压力。开放的速度，成为当年最需要拿捏的分寸。',
    when: function(c, G){ return G.year === 2001 && c.en === 'China'; },
    choices: [
      { label: '全面履行开放承诺', effect: {open:10, gdpMul:1.04, ind:5, agr:-4, unrest:5, corr:-2}, note: '出口与投资快速增长，部分部门的调整阵痛明显。' },
      { label: '分阶段渐进开放', effect: {open:5, gdpMul:1.02, ind:3, agr:-2, stab:2}, note: '节奏更稳，融入全球分工的速度相应放慢。' },
      { label: '争取更长的过渡期', effect: {open:2, gdpMul:1.00, ind:1, stab:3, legit:2}, note: '保护了脆弱部门，也推迟了效率提升的机会。' }
    ]
  },
  {
    id: 'iraq_war_2003', year: 2003, name: '伊拉克战争', tag: '战争', scope: 'world',
    text: '三月，以大规模杀伤性武器为由的军事行动爆发，首都很快易手，但后续搜寻与占领远比预想漫长。盟友名单与反对声浪同样醒目，石油与重建合同成为另一条暗线。是否参战、如何站位，牵动国际关系与国内民意。',
    when: function(c, G){ return G.year === 2003; },
    choices: [
      { label: '加入军事行动', effect: {mil:5, treasury:-22, stab:-3, legit:-4, open:-2}, note: '同盟关系更紧密，战争成本与国内争议同步上升。' },
      { label: '公开反对军事行动', effect: {legit:3, coh:3, open:-3, stab:2, mil:-1}, note: '凝聚了国内共识，与主要盟国关系一度降温。' },
      { label: '保持中立，专注经贸', effect: {open:3, gdpMul:0.99, stab:1, legit:1}, note: '贸易通道得以维持，国际话语权受到限制。' }
    ]
  },
  {
    id: 'sars_2003', year: 2003, name: '非典型肺炎疫情', tag: '社会', scope: 'world',
    text: '春夏之交，一种未知呼吸道传染病在多座城市扩散，医院与交通系统承受压力，会议与航班被取消。信息发布的速度直接影响公众行为与市场信心。透明通报、保增长还是跨国协作，构成当年最现实的三角。',
    when: function(c, G){ return G.year === 2003; },
    choices: [
      { label: '透明通报并严格隔离', effect: {stab:-3, gdpMul:0.96, open:-4, legit:4, tech:3}, note: '疫情较快受控，国际往来与短期增长付出代价。' },
      { label: '优先保增长与人员流动', effect: {gdpMul:1.00, stab:-5, unrest:6, legit:-4, open:2}, note: '经济数据尚可，扩散风险与信任损失随后显现。' },
      { label: '寻求国际医疗协作', effect: {gdpMul:0.97, open:4, tech:4, stab:-2, legit:2}, note: '科研与信息渠道拓宽，协调成本不容低估。' }
    ]
  },
  {
    id: 'indian_ocean_tsunami_2004', year: 2004, name: '印度洋海啸', tag: '灾难', scope: 'world',
    text: '年末海底强震引发横跨印度洋的海啸，沿岸数国的渔村与旅游设施被摧毁，伤亡数字持续攀升。救援船队、空中运力与医疗物资成为稀缺品。是否远征援助、如何建设预警体系，摆在各国决策桌上。',
    when: function(c, G){ return G.year === 2004; },
    choices: [
      { label: '派出大规模国际救援', effect: {treasury:-12, legit:5, open:4, stab:2, gdpMul:0.99}, note: '国际形象提升，财政与后勤压力随之增加。' },
      { label: '有限援助，聚焦本国防灾', effect: {treasury:-3, gdpMul:1.00, legit:-2, stab:1}, note: '资源留在国内，国际社会的期待落空。' },
      { label: '主导区域预警体系建设', effect: {treasury:-8, tech:4, legit:3, open:3, stab:2}, note: '长期风险下降，前期投入与技术协调难度较高。' }
    ]
  },
  {
    id: 'katrina_2005', year: 2005, name: '卡特里娜飓风', tag: '灾难', scope: 'world',
    text: '八月末，强飓风登陆后堤防决口，大片城区被淹，疏散与安置同时失灵。救援调度、保险理赔与重建资金的缺口成为焦点。是强力政府主导重建，还是交给市场与保险，争论在灾后持续发酵。',
    when: function(c, G){ return G.year === 2005; },
    choices: [
      { label: '政府全力救灾与重建', effect: {treasury:-20, debt:12, stab:2, legit:3, ind:-2}, note: '秩序较快恢复，财政赤字明显扩大。' },
      { label: '依赖市场保险与私营力量', effect: {treasury:-5, stab:-6, unrest:7, legit:-4, corr:3}, note: '公共支出有限，理赔纠纷与社会不满上升。' },
      { label: '借重建之机迁建与升级', effect: {treasury:-18, tech:3, ind:2, stab:-2, unrest:3}, note: '城市标准提高，原住居民安置引发争议。' }
    ]
  },
  {
    id: 'gfc_2008', year: 2008, hintYear: 2006, endYear: 2012,
    name: '全球金融危机', tag: '经济', scope: 'world',
    text: '秋季，大型金融机构接连倒下，信贷市场冻结，贸易与就业数据迅速恶化。各国在注资、刺激与坚守财政纪律之间做出不同选择。银行资产负债表与家庭债务被同时摊开，取舍决定危机如何传导。',
    hint: '信贷扩张见顶，外需订单开始回落。银行间的拆借期限在悄悄缩短。',
    failText: '余波拖过了期限。刺激派的债务还在滚，紧缩派街道上的队伍还没散。',
    stages: [
      {from:2006, label:'预警 · 信贷见顶'},
      {from:2008, label:'爆发 · 信贷冻结'},
      {from:2010, label:'余波 · 账单到来'}
    ],
    progress: {
      metric: function(c, G){
        var dr = c.debt / Math.max(60, c.gdp);
        return 30 + c.stab*0.5 - Math.min(40, dr*35);
      }
    },
    decisions: [
      { label:'提前收紧信贷窗口', effect:{debt:-6, ind:-3, gdpMul:0.99},
        note:'危机来时手里有余粮，但产业扩张先慢了一拍。' },
      { label:'继续放水保增长', effect:{ind:4, debt:12, gdpMul:1.01},
        note:'账面好看，债务在危机爆发时一并到期。' }
    ],
    shock: {gdpMul:0.97, stab:-3, unrest:2},
    when: function(c, G){ return G.year >= 2008; },
    choices: [
      { label: '大规模财政货币刺激', effect: {debt:25, gdpMul:0.97, stab:3, ind:2, legit:2}, note: '衰退被缓冲，债务与未来的利息负担上升。' },
      { label: '稳健紧缩，控制公共债务', effect: {debt:-10, gdpMul:0.90, stab:-8, unrest:8, legit:-4}, note: '财政保持稳健，经济收缩与社会压力更剧烈。' },
      { label: '参与国际协同救市', effect: {treasury:-15, debt:12, gdpMul:0.96, open:4, stab:2}, note: '全球市场企稳，本国承担相应的分摊成本。' }
    ]
  },
  {
    id: 'beijing_olympics_2008', year: 2008, name: '北京奥运会', tag: '社会', scope: 'cn',
    text: '八月，奥运会开幕，数十亿观众通过转播观看赛事，城市基础设施与安保投入在进入尾声前已全部就位。这场盛会既是一次展示，也是一笔需要核算的账。高规格、压缩规模或借势推进长期建设，方向并不相同。',
    when: function(c, G){ return G.year === 2008 && c.en === 'China'; },
    choices: [
      { label: '高规格办赛，全面展示', effect: {treasury:-18, ind:4, open:5, legit:5, stab:3, debt:8}, note: '国际关注度达到高点，赛后维护成本同样高企。' },
      { label: '压缩规模，量力而行', effect: {treasury:-5, gdpMul:1.00, legit:2, stab:2, open:1}, note: '财政更从容，展示效应相应减弱。' },
      { label: '借势推进基建与城市治理', effect: {treasury:-14, ind:6, tech:3, corr:-2, stab:-2, debt:10}, note: '交通与环境改善明显，施工期的社会成本上升。' }
    ]
  },
  {
    id: 'h1n1_2009', year: 2009, name: '甲型H1N1流感', tag: '社会', scope: 'world',
    text: '春季，新型流感毒株跨洲传播，学校停课与边境检疫陆续出现，疫苗产能成为各国争抢的对象。疫情的毒力与传播速度存在不确定性，决策需要在停工、接种与维持运转间寻找平衡。',
    when: function(c, G){ return G.year === 2009; },
    choices: [
      { label: '全民接种并适度停工', effect: {gdpMul:0.94, stab:3, legit:3, tech:3, open:-3}, note: '重症与传播得到控制，经济活动明显降温。' },
      { label: '温和应对，维持社会运转', effect: {gdpMul:0.99, stab:-4, unrest:5, legit:-2}, note: '增长受影响较小，医疗系统承受较大压力。' },
      { label: '共享毒株与监测数据', effect: {gdpMul:0.97, open:4, tech:4, stab:2, legit:2}, note: '疫苗研发加快，数据与主权让渡引发讨论。' }
    ]
  },
  {
    id: 'euro_debt_2010', year: 2010, name: '欧洲主权债务危机', tag: '经济', scope: 'world',
    text: '年初起，部分国家的国债收益率持续攀升，评级下调引发连锁反应，救助方案附带严格的财政条件。紧缩与增长之争在议会与街头同时上演。接受救助、自行融资还是推动区域共同安排，每条路代价不同。',
    when: function(c, G){ return G.year === 2010; },
    choices: [
      { label: '接受救助并实施紧缩', effect: {debt:-20, gdpMul:0.93, stab:-7, unrest:8, legit:-4, open:3}, note: '违约风险下降，衰退与抗议活动同步加深。' },
      { label: '拒绝紧缩，自行融资', effect: {debt:20, gdpMul:0.96, stab:-4, legit:2, corr:3}, note: '保住政策自主，融资成本持续走高。' },
      { label: '推动区域共同债券安排', effect: {debt:-10, gdpMul:0.98, open:5, stab:-2, legit:2}, note: '风险被分散，谈判漫长且需要让渡部分主权。' }
    ]
  },
  {
    id: 'arab_spring_2011', year: 2011, name: '阿拉伯之春', tag: '政治', scope: 'world',
    text: '年内，多国街头抗议此起彼伏，一些政权迅速倒台，另一些陷入长期冲突。石油与航运通道的稳定性、侨民安全与难民流向，使远处的局势与各国切身利益相关。支持变革、优先稳定或中立斡旋，各有权衡。',
    when: function(c, G){ return G.year === 2011; },
    choices: [
      { label: '公开支持变革浪潮', effect: {open:5, stab:-4, legit:3, mil:-2, unrest:5}, note: '道义立场鲜明，地区动荡反噬的风险上升。' },
      { label: '稳定优先，限制外溢', effect: {stab:3, open:-5, corr:4, legit:1, unrest:-3}, note: '本土秩序稳固，与变革力量的关系趋于紧张。' },
      { label: '保持中立并斡旋', effect: {open:2, legit:2, stab:-1, treasury:-5}, note: '保住了各方沟通渠道，影响力有限。' }
    ]
  },
  {
    id: 'fukushima_2011', year: 2011, name: '福岛核事故', tag: '灾难', scope: 'world',
    text: '三月，强震与海啸导致核电站冷却系统失效，放射性物质外泄，周边居民被疏散。核能的性价比被重新计算，能源安全与公众接受度同时受到冲击。全面退出、强化后继续运行或暂停评估，成为分岔口。',
    when: function(c, G){ return G.year === 2011; },
    choices: [
      { label: '全面审视并退出核电', effect: {tech:3, ind:-4, gdpMul:0.97, stab:-4, legit:3, open:2}, note: '公众信任回升，电力成本与进口依赖上升。' },
      { label: '强化安全标准后继续运行', effect: {ind:2, gdpMul:0.99, stab:-2, legit:-3, tech:2}, note: '能源供给稳定，反核声音持续存在。' },
      { label: '暂停审批，等待独立评估', effect: {ind:-2, gdpMul:0.98, stab:-2, legit:1, tech:3}, note: '争取了时间，投资与就业的不确定性增加。' }
    ]
  },
  {
    id: 'binladen_killed_2011', year: 2011, name: '本拉登被击毙', tag: '战争', scope: 'world',
    text: '五月，历时多年的追捕在异国院落结束，消息公布后各地出现不同反应。反恐行动的合法性、后续报复风险与地区关系被重新评估。高调纪念、低调处理或推动地区和解，是当时可选的三种姿态。',
    when: function(c, G){ return G.year === 2011; },
    choices: [
      { label: '高调纪念并强化反恐', effect: {mil:3, stab:3, legit:3, open:-3, treasury:-6}, note: '国内情绪得到回应，报复性风险随之上升。' },
      { label: '低调处理，避免刺激', effect: {stab:2, open:2, legit:-2, mil:-1}, note: '地区局势未进一步升温，部分民众觉得交代不足。' },
      { label: '借势推动地区和解', effect: {open:4, legit:2, stab:1, treasury:-4}, note: '外交空间有所扩大，进展取决于各方配合。' }
    ]
  },
  {
    id: 'euro_low_2012', year: 2012, name: '欧债危机低谷', tag: '经济', scope: 'world',
    text: '危机进入最紧张的阶段，失业率攀升，银行与政府之间的风险互相传导，欧元区是否解体成为严肃议题。财政整固与增长刺激之争白热化。继续紧缩、转向投资还是等待外部条件改善，决定社会承受的痛感。',
    when: function(c, G){ return G.year === 2012; },
    choices: [
      { label: '坚持紧缩整固', effect: {debt:-18, gdpMul:0.92, stab:-8, unrest:9, legit:-5}, note: '债务逐步可控，失业与抗议达到高点。' },
      { label: '转向增长与就业投资', effect: {debt:15, gdpMul:0.97, ind:3, stab:2, legit:2}, note: '短期就业改善，财政空间被进一步压缩。' },
      { label: '等待外部条件改善', effect: {gdpMul:0.95, stab:-4, debt:5, legit:-2}, note: '避免了仓促决策，也错失了主动调整的窗口。' }
    ]
  },
  {
    id: 'snowden_2013', year: 2013, name: '斯诺登泄密', tag: '科技', scope: 'world',
    text: '六月，一名情报承包商人员携大量机密文件离境，多国监控项目的规模被逐条披露。外交照会、盟友间的监听争议与国内立法辩论同步展开。加强安全、限制监控权限或庇护披露者，分别指向不同的价值排序。',
    when: function(c, G){ return G.year === 2013; },
    choices: [
      { label: '强化监控与数据安全体系', effect: {corr:5, tech:3, stab:2, open:-5, legit:-3}, note: '情报能力增强，公民隐私与对外关系受到质疑。' },
      { label: '立法限制监控权限', effect: {open:5, legit:4, corr:-4, stab:-2, tech:1}, note: '制度约束更清晰，情报部门认为手脚被束缚。' },
      { label: '庇护披露者并公开档案', effect: {open:6, legit:-4, stab:-5, corr:-3, tech:2}, note: '透明度大幅提升，外交与安全代价同样显著。' }
    ]
  },
  {
    id: 'syria_wmd_2013', year: 2013, name: '叙利亚化学武器危机', tag: '战争', scope: 'world',
    text: '八月，疑似化学武器袭击的影像与核查争议占据国际议程，是否实施军事打击一度箭在弦上。俄罗斯提出的销毁方案提供了另一条路径。参战、外交解决或保持距离，牵动地区格局与国内民意。',
    when: function(c, G){ return G.year === 2013; },
    choices: [
      { label: '参与有限军事打击', effect: {mil:4, treasury:-12, stab:-2, legit:-3, open:-2}, note: '展示了干预意愿，地区冲突升级的风险上升。' },
      { label: '推动外交销毁化武', effect: {open:4, legit:3, stab:2, treasury:-4}, note: '避免了直接参战，核查与执行依赖各方配合。' },
      { label: '不介入，保留自身判断', effect: {stab:1, legit:-2, open:-2, mil:-1}, note: '规避风险，国际影响力相应下降。' }
    ]
  },
  {
    id: 'crimea_2014', year: 2014, name: '克里米亚危机', tag: '外交', scope: 'world',
    text: '三月，半岛局势急转直下，公投、部队调动与制裁声明接连出现，欧洲安全框架受到冲击。能源供应与金融制裁成为博弈工具，各国在原则、经贸利益与安全之间重新计算。表态的措辞本身就是一种选择。',
    when: function(c, G){ return G.year === 2014; },
    choices: [
      { label: '承认并为局势背书', effect: {mil:3, coh:4, open:-6, stab:3, legit:2, gdpMul:0.98}, note: '国内凝聚上升，与多国经贸关系明显收紧。' },
      { label: '推动制裁与外交孤立', effect: {open:-4, gdpMul:0.96, stab:-3, legit:3, mil:2}, note: '立场鲜明，能源与贸易成本同步上升。' },
      { label: '保持中立，维护经贸往来', effect: {open:2, gdpMul:0.99, stab:1, legit:1, mil:-1}, note: '经济受冲击较小，安全上的话语权受限。' }
    ]
  },
  {
    id: 'ebola_2014', year: 2014, name: '西非埃博拉疫情', tag: '社会', scope: 'world',
    text: '春夏起，西非数国的埃博拉疫情失控，跨境传播风险引发警报，医疗队与防护物资严重不足。机场筛查与边境管制陆续启动。大规模援助、封锁边境还是优先保障本国医疗，取决于对风险与责任的判断。',
    when: function(c, G){ return G.year === 2014; },
    choices: [
      { label: '派出大规模医疗援助', effect: {treasury:-10, open:3, legit:4, stab:2, tech:2}, note: '疫情源头得到控制，援外支出与人员风险增加。' },
      { label: '封锁交通与边境', effect: {open:-6, gdpMul:0.97, stab:2, legit:-2, unrest:4}, note: '输入风险降低，贸易与人员往来受挫。' },
      { label: '优先保障本国医疗体系', effect: {treasury:-3, stab:1, legit:-3, open:-2}, note: '资源留在国内，国际社会的批评随之而来。' }
    ]
  },
  {
    id: 'paris_agreement_2015', year: 2015, name: '巴黎气候协定', tag: '外交', scope: 'world',
    text: '年末，近两百方在巴黎达成新的气候协议，各国提交自主减排贡献，能源结构与产业路径被重新审视。承诺的深度直接关联到工业成本与国际声誉。深度减排、低目标签约或退出谈判，代价分布并不相同。',
    when: function(c, G){ return G.year === 2015; },
    choices: [
      { label: '签署并承诺深度减排', effect: {tech:4, ind:-4, gdpMul:0.98, open:4, legit:4, stab:-2}, note: '国际声誉提升，高耗能产业承担转型压力。' },
      { label: '签署但设定较低目标', effect: {tech:2, ind:-1, gdpMul:0.99, legit:1, open:2}, note: '成本可控，承诺力度受到外界质疑。' },
      { label: '退出谈判，优先保产业', effect: {ind:3, gdpMul:1.00, open:-4, legit:-4, stab:-2}, note: '短期产业受益，外交空间被压缩。' }
    ]
  },
  {
    id: 'refugee_crisis_2015', year: 2015, name: '欧洲难民危机', tag: '社会', scope: 'world',
    text: '夏季起，经由多条路线抵达欧洲的避难申请人数激增，口岸与安置设施超负荷，社会分歧加深。人口结构、劳动力需求与公共财政同时被摆上台面。开放接收、严格限额或关闭边境，各有支持者与代价。',
    when: function(c, G){ return G.year === 2015; },
    choices: [
      { label: '开放接收并妥善安置', effect: {treasury:-14, open:5, legit:3, stab:-5, unrest:6, pop:1}, note: '人道形象与劳动力补充提升，公共服务压力加大。' },
      { label: '设定严格接收限额', effect: {gdpMul:0.99, stab:2, legit:-2, open:-3, unrest:-2}, note: '社会秩序较稳，国际承诺受到质疑。' },
      { label: '关闭边境并加快遣返', effect: {open:-8, stab:3, legit:-4, coh:3, unrest:-3}, note: '国内压力缓解，对外关系与贸易环境恶化。' }
    ]
  },
  {
    id: 'brexit_2016', year: 2016, name: '英国脱欧公投', tag: '政治', scope: 'world',
    text: '六月，公投结果出乎多数民调预料，英国与欧盟的关系进入漫长的重新谈判。贸易壁垒、金融牌照与边境安排成为核心议题。强硬谈判、软性脱欧或推动二次公投，指向三种截然不同的未来。',
    when: function(c, G){ return G.year === 2016; },
    choices: [
      { label: '强硬谈判，优先收回主权', effect: {open:-5, gdpMul:0.97, coh:4, stab:-3, legit:2}, note: '规则自主权提高，单一市场准入受到限制。' },
      { label: '软脱欧，保留市场准入', effect: {open:3, gdpMul:0.99, stab:2, legit:1, coh:-3}, note: '经济冲击较小，主权与控制力的诉求未被满足。' },
      { label: '推动二次公投', effect: {open:2, stab:-5, legit:-4, coh:-5, gdpMul:0.98}, note: '试图重新确认民意，政治撕裂进一步加深。' }
    ]
  },
  {
    id: 'nk_crisis_2017', year: 2017, name: '朝核危机升级', tag: '战争', scope: 'world',
    text: '年内多次导弹试射与核试验让半岛局势紧绷，相关国家的军事演习与制裁措施不断加码。对话窗口时开时闭，误判风险随之上升。军事准备、极限施压或重返谈判桌，是当时并存的几条路径。',
    when: function(c, G){ return G.year === 2017; },
    choices: [
      { label: '加强军事准备与威慑', effect: {mil:5, stab:-3, gdpMul:0.98, legit:2, open:-4}, note: '安全姿态强化，地区紧张与军费同步上升。' },
      { label: '极限施压与扩大制裁', effect: {open:-4, gdpMul:0.98, stab:1, legit:2, mil:2}, note: '谈判筹码增加，周边国家的经贸也受波及。' },
      { label: '重返对话与协议', effect: {open:4, gdpMul:1.00, stab:2, legit:2, mil:-2}, note: '紧张有所缓和，协议能否执行仍存疑问。' }
    ]
  },
  {
    id: 'us_cn_trade_2018', year: 2018, name: '中美贸易摩擦', tag: '经济', scope: 'cn',
    text: '春季起，双方相继公布加征关税清单，涉及机械、电子与农产品，谈判与反制交替进行。全球供应链的排产与订单被迫调整，市场预期反复波动。对等反制、谈判让步或加速内需转型，是当时并存的应对思路。',
    when: function(c, G){ return G.year === 2018 && c.en === 'China'; },
    choices: [
      { label: '对等反制加征关税', effect: {gdpMul:0.97, ind:2, open:-6, stab:-3, legit:3, agr:-2}, note: '谈判筹码增加，出口与农业部门承受冲击。' },
      { label: '谈判换取关税豁免', effect: {gdpMul:0.99, open:2, tech:-2, ind:-2, legit:-2}, note: '外部压力缓解，部分产业让出了谈判条件。' },
      { label: '加速内需与技术替代', effect: {ind:5, tech:4, gdpMul:0.98, open:-3, treasury:-10, stab:1}, note: '自主能力增强，转型投入与短期增速相互牵制。' }
    ]
  },
  {
    id: 'hk_2019', year: 2019, name: '南海金融中心波动', tag: '经济', scope: 'cn',
    text: '作为区域金融与贸易枢纽，南海金融港的资本流动、零售客流与旅游收入出现波动，联系汇率与融资活动承压。跨境结算与贸易融资的节点作用，使外部需求变化被迅速放大，决策需要在稳定金融与回应社会预期之间取舍。',
    when: function(c, G){ return G.year === 2019 && c.en === 'China'; },
    choices: [
      { label: '维持联系汇率与自由港制度', effect: {gdpMul:0.98, open:3, stab:-4, legit:-2, corr:-2}, note: '金融制度保持稳定，社会层面的压力未能缓解。' },
      { label: '加强区域融合与产业分流', effect: {gdpMul:0.99, ind:2, open:2, stab:2, legit:2, coh:2}, note: '经济腹地扩大，枢纽功能的调整需要时间。' },
      { label: '扩大住房与民生供给', effect: {treasury:-12, stab:4, legit:3, unrest:-4, gdpMul:0.99}, note: '社会预期有所改善，财政支出明显增加。' }
    ]
  },
  {
    id: 'argentina_debt_2019', year: 2019, name: '阿根廷债务压力', tag: '经济', scope: 'world',
    text: '比索大幅贬值，通胀高企，主权债务的偿付安排再度成为焦点。外汇储备与 IMF 贷款条款交织，工资与养老金的实际购买力下降。重组、紧缩或资本管制，每一种方案都把成本分配给不同的群体。',
    when: function(c, G){ return G.year === 2019; },
    choices: [
      { label: '推动主权债务重组', effect: {debt:-25, gdpMul:0.94, open:-4, stab:-6, unrest:7}, note: '偿付负担减轻，国际融资渠道收窄。' },
      { label: '接受紧缩并争取新融资', effect: {debt:-10, gdpMul:0.96, stab:-7, unrest:8, legit:-4}, note: '资金暂时到位，经济衰退与社会不满加深。' },
      { label: '资本管制并事实违约', effect: {debt:-30, open:-10, gdpMul:0.92, stab:-8, corr:5}, note: '账面债务出清，长期信用与贸易关系受损。' }
    ]
  },
  {
    id: 'covid_2020', year: 2020, name: '新冠疫情全球大流行', tag: '社会', scope: 'world',
    text: '年初，一种新的冠状病毒迅速跨洲传播，世卫组织先后宣布国际关注的突发公共卫生事件与大流行。机场停飞、学校停课与医疗挤兑在不同国家上演。严格管控、温和缓解或依托国际协作，构成三条现实路径。',
    when: function(c, G){ return G.year === 2020; },
    choices: [
      { label: '严格管控与大规模检测', effect: {gdpMul:0.94, stab:3, legit:3, tech:3, open:-6, unrest:-3}, note: '传播链较快切断，经济与人员往来付出明显代价。' },
      { label: '温和缓解，维持经济运转', effect: {gdpMul:0.98, stab:-5, unrest:7, legit:-4, open:2}, note: '经济下滑较浅，医疗系统承压与信任损失上升。' },
      { label: '推动国际协作与疫苗共享', effect: {gdpMul:0.96, open:4, tech:4, stab:2, legit:2}, note: '研发与分配加快，协调成本与主权让渡并存。' }
    ]
  },
  {
    id: 'afghan_withdrawal_2021', year: 2021, name: '阿富汗撤军与喀布尔变局', tag: '战争', scope: 'world',
    text: '夏季，外国部队按计划撤离，局势在数周内急转，喀布尔于八月中旬易手，机场撤离行动持续到月底。二十年军事投入的结局引发广泛复盘。按计划撤出、延迟维持秩序或优先撤侨，抉择十分艰难。',
    when: function(c, G){ return G.year === 2021; },
    choices: [
      { label: '按计划有序撤离', effect: {mil:-3, treasury:-8, stab:2, legit:-2, open:2}, note: '承诺得以兑现，局势恶化的责任争议持续。' },
      { label: '延迟撤军以维持秩序', effect: {mil:3, treasury:-14, stab:-3, legit:-3, unrest:5}, note: '短暂稳住局面，长期投入与伤亡继续累积。' },
      { label: '优先撤侨与人员安置', effect: {treasury:-10, stab:2, legit:3, open:2, mil:-2}, note: '本国公民安全得到保障，盟友与当地伙伴被留在后面。' }
    ]
  },
  {
    id: 'ukraine_war_2022', year: 2022, name: '俄乌战争爆发', tag: '战争', scope: 'world',
    text: '二月二十四日起，大规模军事行动在多方向展开，欧洲的安全与能源版图随之改写。制裁、军援与中立立场之间出现深刻分歧，粮食与化肥出口也受到影响。是否选边、如何保障本国利益，成为年度核心议题。',
    when: function(c, G){ return G.year === 2022; },
    choices: [
      { label: '实施制裁并提供军援', effect: {mil:3, open:-5, gdpMul:0.97, stab:2, legit:3, treasury:-15}, note: '立场清晰，能源与军费成本明显上升。' },
      { label: '保持中立，不选边', effect: {open:2, gdpMul:0.98, stab:1, legit:1, mil:-1}, note: '避免直接卷入，外交影响力受到限制。' },
      { label: '优先保障本国能源与粮食', effect: {ind:3, agr:3, gdpMul:0.98, open:-2, stab:2}, note: '基本供给稳定，对外部的承诺相应减少。' }
    ]
  },
  {
    id: 'energy_crisis_2022', year: 2022, name: '全球能源危机', tag: '经济', scope: 'world',
    text: '随着供应路线重组，欧洲天然气与电力价格大幅波动，化肥与工业用能成本随之抬升。寻找替代来源、补贴终端价格或让高耗能产业外迁，成为各国能源与产业政策的分岔。每一条路都改变着财政与产业布局。',
    when: function(c, G){ return G.year === 2022; },
    choices: [
      { label: '加速能源替代与投资', effect: {tech:4, ind:3, gdpMul:0.98, treasury:-12, stab:2}, note: '长期依赖下降，转型期的投资与电价压力显著。' },
      { label: '价格补贴保障民生', effect: {treasury:-18, debt:10, stab:3, legit:2, gdpMul:0.99}, note: '社会稳定得以维持，财政赤字进一步扩大。' },
      { label: '推动高耗能产业外迁', effect: {ind:-4, gdpMul:0.95, stab:-4, open:3, treasury:5}, note: '能耗压力缓解，本土制造业与就业受到冲击。' }
    ]
  },
  {
    id: 'genai_2023', year: 2023, name: '生成式人工智能爆发', tag: '科技', scope: 'world',
    text: '自前一年底对话式模型发布后，2023 年生成式 AI 迅速进入办公、编程与设计流程，算力和数据成为新的竞争焦点。效率提升的预期与就业、版权、安全的担忧同时上升。全力投入、审慎监管或观望，决定产业位置。',
    when: function(c, G){ return G.year === 2023; },
    choices: [
      { label: '全力投入研发与算力', effect: {tech:8, ind:4, gdpMul:1.02, treasury:-15, unrest:3, corr:2}, note: '技术领先扩大，算力投入与就业结构压力同步上升。' },
      { label: '审慎监管，保障就业', effect: {tech:4, gdpMul:1.00, stab:2, legit:3, ind:1, open:-2}, note: '社会冲击较缓，创新节奏可能落后于竞争对手。' },
      { label: '观望，等待技术路径清晰', effect: {tech:1, gdpMul:0.99, stab:1, ind:-2, open:2}, note: '避免盲目投资，也错过了早期标准与生态的窗口。' }
    ]
  },
  {
    id: 'red_sea_2024', year: 2024, name: '红海航运受阻', tag: '外交', scope: 'world',
    text: '年初起，也门胡塞武装对过往商船的袭击促使多家航运公司绕行好望角，苏伊士运河通行量大幅下降，运费与保险费率上涨。护航、绕行还是斡旋复航，关系到贸易成本与卷入地区冲突的风险。',
    when: function(c, G){ return G.year === 2024; },
    choices: [
      { label: '武装护航，保障航线', effect: {mil:3, treasury:-10, gdpMul:0.99, stab:2, open:2}, note: '航道安全提升，军事卷入与开支风险上升。' },
      { label: '绕行观望，避免卷入', effect: {gdpMul:0.97, ind:-2, stab:1, mil:-1, open:1}, note: '安全风险较低，运输时间与成本明显增加。' },
      { label: '外交斡旋恢复通航', effect: {open:4, legit:3, gdpMul:0.98, treasury:-5, stab:2}, note: '贸易成本回落，斡旋成效取决于各方意愿。' }
    ]
  },
  {
    id: 'taiwan_2024', year: 2024, name: '台海供应链扰动', tag: '经济', scope: 'cn',
    text: '台海周边航运与半导体供应链的不确定性上升，保险费率与交期波动传导至区域制造业，电子与机械订单的排产被打乱。对高度依赖外部市场的经济体而言，如何在两岸经贸往来与供应链备份之间取舍，成为年度议题。',
    when: function(c, G){ return G.year === 2024 && c.en === 'China'; },
    choices: [
      { label: '推进供应链多元化', effect: {ind:4, tech:3, gdpMul:0.99, treasury:-10, open:1, stab:2}, note: '抗风险能力增强，重复布局推高了成本。' },
      { label: '增加关键物资战略储备', effect: {treasury:-12, ind:2, stab:3, gdpMul:0.98, open:-2}, note: '短期保障提升，资金被占用且面临保值风险。' },
      { label: '维持既有经贸往来', effect: {gdpMul:1.01, open:4, ind:1, stab:-2, legit:-1}, note: '贸易红利延续，对突发扰动仍缺乏缓冲。' }
    ]
  },
  {
    id: 'us_tariffs_2025', year: 2025, name: '美国普遍加征关税', tag: '经济', scope: 'world',
    text: '四月起，美国宣布对广泛贸易伙伴加征关税，并逐项调整税率与豁免清单，多边贸易体系承压。各国在反制、谈判与产业转移之间做出不同回应，全球供应链再度重排。应对方式直接牵动出口与市场信心。',
    when: function(c, G){ return G.year === 2025; },
    choices: [
      { label: '对等反制加征关税', effect: {gdpMul:0.96, ind:2, open:-8, stab:-4, legit:3, agr:-3}, note: '谈判筹码增强，出口与消费价格同步承压。' },
      { label: '谈判争取关税豁免', effect: {gdpMul:0.98, open:2, tech:-2, legit:-2, ind:-2}, note: '外部压力缓和，谈判中让出了部分条件。' },
      { label: '推动产业转移与转口', effect: {gdpMul:0.97, ind:3, open:2, treasury:-8, stab:-2}, note: '贸易结构重新布局，短期成本与不确定性上升。' }
    ]
  },
  {
    id: 'ai_governance_2026', year: 2026, name: '人工智能治理与智能体普及', tag: '科技', scope: 'world',
    text: '（趋势性推演）随着智能体在科研与生产中普及，多国围绕 AI 安全标准、算力分配与跨境数据规则展开协调。技术迭代带来的效率与合作空间，同监管、就业与算力成本的压力并存，决策者需在引领规则与控制风险之间选择。',
    when: function(c, G){ return G.year === 2026; },
    choices: [
      { label: '主导国际标准与开放合作', effect: {tech:6, open:5, gdpMul:1.02, legit:3, corr:-2, stab:2}, note: '规则话语权扩大，技术外溢与监管协调成本上升。' },
      { label: '跟进行业自律', effect: {tech:4, gdpMul:1.00, stab:2, open:2, legit:1}, note: '风险较为可控，标准的制定权让给了先行者。' },
      { label: '严格限制与自主可控', effect: {tech:3, ind:3, gdpMul:0.99, open:-5, stab:3, legit:2, corr:-3}, note: '安全与自主增强，创新速度和国际合作受限。' }
    ]
  },
  /* ---------- 新经济冲击：同一种东西，不同政体吃到完全不同的账 ----------
     byStance 映射：embrace(自由放任/技术官僚) / regulate(民主/君主) /
     reject(统合型/神权/军政府/失败国家)。不是所有国家都在同一张牌桌上。 */
  {
    id: 'ico_bubble_2017', year: 2017, name: '代币融资狂热', tag: '经济', scope: 'world',
    text: '一份几页纸的说明就能募到足以建厂的钱，估值曲线每天翻着跟头。有人在里面看见了新融资方式，有人只看见击鼓传花。监管者面对的难题是：管早了掐死创新，管晚了接盘的是普通人。',
    when: function(c, G){ return G.year === 2017; },
    shock: {gdpMul:0.99, unrest:1},
    byStance: {
      embrace: { choices:[
        { label:'放任融资创新', effect:{treasury:5, tech:3, unrest:4, corr:4}, note:'热钱进来得快，纠纷和笑话也来得快。' },
        { label:'设信息披露门槛', effect:{treasury:2, tech:2, stab:1}, note:'筛掉最离谱的那批，剩下的还得看运气。' }
      ]},
      regulate: { choices:[
        { label:'按证券规则监管', effect:{treasury:4, tech:1, open:-1, stab:2}, note:'边界清楚了，一部分创新转去了别处。' },
        { label:'只发风险警告，不立法', effect:{tech:2, unrest:2, legit:-1}, note:'说话算不算数，要等下一轮跌完才知道。' }
      ]},
      reject: { choices:[
        { label:'一刀切禁止', effect:{stab:3, tech:-4, corr:4, open:-3}, note:'风险清零，渠道转入地下，审查成本上升。' },
        { label:'只禁公开发行、允许私募', effect:{stab:1, tech:-2, unrest:1}, note:'留了一条缝，也留了一批说不清的账。' }
      ]}
    }
  },
  {
    id: 'crypto_crash_2022', year: 2022, name: '加密平台连环崩塌', tag: '经济', scope: 'world',
    text: '几家最大的交易平台在几周内相继停摆，客户资产和公司账目被混在同一个池子里。挤兑的画面循环播放，问题不再是从业者信不信，而是普通人信不信。救与不救，都写在明天的头条上。',
    when: function(c, G){ return G.year === 2022; },
    shock: {gdpMul:0.99, stab:-2},
    byStance: {
      embrace: { choices:[
        { label:'兜底中小投资者', effect:{treasury:-8, debt:5, stab:4, legit:3}, note:'信任保住了，账单推给了下一届。' },
        { label:'不救，让市场出清', effect:{stab:-5, unrest:5, tech:-2, corr:-3}, note:'规矩立住了，代价由最晚进场的人付。' }
      ]},
      regulate: { choices:[
        { label:'强化托管与审计', effect:{treasury:-3, stab:3, tech:1, corr:-2}, note:'制度补上了窟窿，纳税人承担了审计费。' },
        { label:'只追责不兜底', effect:{stab:-2, legit:2, treasury:1}, note:'有人进去了，钱没回来，但规则站住了。' }
      ]},
      reject: { choices:[
        { label:'趁势取缔一切加密活动', effect:{stab:4, tech:-5, open:-4, corr:5}, note:'街上安静了，转入地下的部分没人敢报数。' },
        { label:'冻结本国平台、境外不管', effect:{stab:2, tech:-3, open:-2}, note:'边界守住了，跨境的那部分继续跑。' }
      ]}
    }
  }
];
