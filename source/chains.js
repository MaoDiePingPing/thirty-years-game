const CHAINS = [
  {
    id: 'debt_spiral',
    name: '债务螺旋',
    tag: '经济',
    when: { minYear: 4, debtRatioAbove: 1.0, chance: 0.3 },
    steps: [
      {
        text: '财政部送来一份内部测算：按现有增速，三年后利息支出将超过教育预算。测算用了三套口径，最保守的一套也显示，五年内债务将吞掉全部新增税收。文件末页有一行手写批注——「先不要外传，等换届再说」。',
        choices: [
          { label: '立即紧缩，削减开支', effect: { stab: -6, gdpPct: -1.5, debt: -25, legit: 3 } },
          { label: '继续借债，赌增长', effect: { debt: 30, gdpPct: 0.8, stab: 2 } },
          { label: '债务重组，与债主谈判', effect: { legit: -4, debt: -40, theirRel: -8 } }
        ]
      },
      {
        text: '半年后，债主们要求重新议价。谈判桌上，对方提出以港口经营权作抵押，并附条件：审计权归他们。财政部长低声说，不接受，下个月工资就发不出；接受，等于把命脉交出去。',
        choices: [
          { label: '接受抵押，换取喘息', effect: { debt: -20, treasury: 25, theirRel: -10, legit: -3 } },
          { label: '拒绝条件，硬扛违约', effect: { debt: 10, stab: -7, legit: 4, gdpPct: -2 } },
          { label: '公开谈判，寻求多方', effect: { theirRel: 6, debt: -12, stab: -3, legit: -2 } }
        ]
      }
    ]
  },
  {
    id: 'data_revision',
    name: '统计口径',
    tag: '政治',
    when: { corrAbove: 50, minYear: 5, chance: 0.35 },
    steps: [
      {
        text: '省里报上来的数据是增长 6.2%，但用电量同比下降了 3%。统计口径改了两次，没人解释为什么。一份被退回的原始报表显示，三个县的工业产值被重复计算。你拿到这份报表时，距离公布只剩两天。',
        choices: [
          { label: '如实公布，承认偏差', effect: { legit: -5, stab: -4, corr: -3, gdpPct: -0.5 } },
          { label: '沿用旧数，压下报表', effect: { legit: 3, corr: 6, stab: 2, unrest: 3 } },
          { label: '推迟发布，内部核查', effect: { corr: -4, legit: -2, stab: -2, treasury: -4 } }
        ]
      },
      {
        text: '报表最终还是公布了。三个月后，一家评级机构下调了本币展望，理由是「数据可信度存疑」。省里派人来问，是谁把原始报表送出去的。与此同时，两个县的教师工资已经拖欠了四十天。',
        choices: [
          { label: '追查泄密，封锁消息', effect: { open: -8, corr: 5, legit: -4, stab: 2 } },
          { label: '补发工资，公开致歉', effect: { treasury: -18, legit: 3, stab: 3 } },
          { label: '甩锅给县里，切割责任', effect: { corr: 4, legit: -6, stab: -3, coh: -5 } }
        ]
      }
    ]
  },
  {
    id: 'old_plants',
    name: '老厂冗员',
    tag: '经济',
    when: { minYear: 6, gdpBelow: 120, chance: 0.3 },
    steps: [
      {
        text: '一份关于老工业基地的调研报告放在桌上：八家大型厂矿，在职职工十一万，实际在岗不足四万。其余的人照领工资，厂里管这叫「稳定成本」。报告算了一笔账：这部分支出，占全年财政的百分之十七。',
        choices: [
          { label: '财政兜底，维持现状', effect: { treasury: -22, stab: 4, debt: 12, ind: -3 } },
          { label: '限期改制，分批分流', effect: { stab: -5, ind: 4, treasury: 8, unrest: 6 } },
          { label: '先试点一家，观望', effect: { stab: -1, ind: 1, treasury: -4, legit: -2 } }
        ]
      },
      {
        text: '厂里的老工人堵在门口，举着三十年前的劳模奖状。他们不闹，只是站着。厂长说，改制方案一公布，这八家厂至少要裁掉六万人；不公布，明年财政连利息都还不上。两边都在等一句话。',
        choices: [
          { label: '一次性买断工龄', effect: { treasury: -25, stab: -4, ind: 5, unrest: 4 } },
          { label: '拖延公布，等风头过', effect: { stab: 3, ind: -4, debt: 15, legit: -3 } },
          { label: '把厂子卖给外资', effect: { ind: 6, theirRel: 8, legit: -5, unrest: 7 } }
        ]
      }
    ]
  },
  {
    id: 'land_finance',
    name: '土地财政',
    tag: '经济',
    when: { minYear: 5, debtRatioAbove: 0.7, chance: 0.3 },
    steps: [
      {
        text: '土地出让金占去年财政收入的百分之四十一。一份内部简报指出，可出让的存量地块只够再卖三年，而新区规划已经把未来十年的地都画进了图纸。有人提议，把农用地转性的口子再放宽一些。',
        choices: [
          { label: '继续卖地，填财政窟窿', effect: { treasury: 22, debt: -15, ind: -2, stab: -4 } },
          { label: '收紧供地，转向产业税', effect: { treasury: -12, gdpPct: -0.8, ind: 3, legit: 2 } },
          { label: '放宽农地转性，扩源', effect: { treasury: 15, stab: -6, unrest: 5, gdpPct: -0.5 } }
        ]
      },
      {
        text: '口子放宽后，两个县的耕地被征走，补偿款按三年前的标准发放。失地农民聚集在县政府门口，要求按现价补差。与此同时，新拍出的地块无人竞价，土地市场第一次流拍。',
        choices: [
          { label: '按现价补差，平息事态', effect: { treasury: -20, stab: 5, unrest: -6 } },
          { label: '依法维持原标准', effect: { stab: -5, unrest: 7, legit: -3, corr: -2 } },
          { label: '暂停征地，重新评估', effect: { gdpPct: -1.2, stab: 2, treasury: -8 } }
        ]
      }
    ]
  },
  {
    id: 'pension_gap',
    name: '养老金缺口',
    tag: '社会',
    when: { minYear: 8, chance: 0.28 },
    steps: [
      {
        text: '社保基金的精算报告显示，按现行缴费率，养老金将在十二年后穿底。报告建议延迟退休年龄，从六十岁逐步提到六十五岁。草案流出后，工会代表送来一份联署信，签名的人里，有四十多个是退休老干部。',
        choices: [
          { label: '按草案延迟退休', effect: { stab: -6, legit: -4, treasury: 12, unrest: 5 } },
          { label: '提高缴费率，不动年龄', effect: { treasury: 8, ind: -3, stab: -3, gdpPct: -0.6 } },
          { label: '动用储备，先拖十年', effect: { treasury: -18, debt: 10, stab: 2 } }
        ]
      },
      {
        text: '方案最终折中：延迟三年，同时提高高收入者的缴费基数。企业主联合会随即表示，将把新增成本转嫁到用工上。三个月后，青年失业率上升了零点八个百分点。没有人再提那份精算报告。',
        choices: [
          { label: '成本由企业承担', effect: { ind: -4, gdpPct: -0.8, stab: -2 } },
          { label: '财政补贴一半', effect: { treasury: -15, ind: 2, stab: 3 } },
          { label: '放开外劳补充', effect: { gdpPct: 0.5, stab: -4, unrest: 5, theirRel: -4 } }
        ]
      }
    ]
  },
  {
    id: 'hukou_gate',
    name: '落户门槛',
    tag: '社会',
    when: { minYear: 3, chance: 0.3 },
    steps: [
      {
        text: '沿海三个城市的常住人口里，有近四成没有本地户籍。他们的孩子不能在本地参加升学考试，医保报销要回原籍办理。一份智库报告估算，若全面放开落户，五年内城市公共支出将增加约百分之九。报告没有给出结论，只在末尾列了三种方案。',
        choices: [
          { label: '全面放开落户', effect: { gdpPct: 0.6, stab: 4, treasury: -12, unrest: -5 } },
          { label: '维持现状，逐步放宽', effect: { stab: -2, unrest: 3, legit: -1 } },
          { label: '设置积分门槛', effect: { open: 4, stab: -3, corr: 3, gdpPct: 0.2 } }
        ]
      }
    ]
  },
  {
    id: 'medical_dispute',
    name: '医患纠纷',
    tag: '社会',
    when: { stabBelow: 65, chance: 0.3 },
    steps: [
      {
        text: '一家县医院发生纠纷：一名患者在手术后死亡，家属围住门诊楼，要求院方当场答复。院方称手术记录完整，但关键的术前告知书签名栏是空的。卫生局来人后，第一句话是「先把人劝走，别的再说」。',
        choices: [
          { label: '公开调查，追究责任', effect: { legit: 4, corr: -4, stab: -4, unrest: 4 } },
          { label: '赔钱了事，压下风波', effect: { treasury: -10, stab: 2, corr: 4, legit: -3 } },
          { label: '先统一口径，再处理', effect: { corr: 5, open: -4, legit: -4, stab: 1 } }
        ]
      },
      {
        text: '事情压了半个月，又被另一家医院的同类纠纷点燃。有人把两家的事并在一起发到网上，标题写着「一样的死法，一样的答复」。卫生局连夜开会，讨论的不是怎么查，而是怎么统一口径。',
        choices: [
          { label: '公开全部病历', effect: { open: 6, legit: 3, stab: -3, corr: -3 } },
          { label: '封锁消息，追查发帖人', effect: { open: -8, stab: 3, legit: -5, unrest: 5 } },
          { label: '借机整顿医疗系统', effect: { corr: -6, treasury: -12, stab: -2, legit: 2 } }
        ]
      }
    ]
  },
  {
    id: 'anti_corruption_list',
    name: '反腐名单',
    tag: '政治',
    when: { corrAbove: 55, minYear: 4, chance: 0.3 },
    steps: [
      {
        text: '反腐小组提交第一批名单，共三十七人，其中十一人的亲属在关键行业任职。名单送到你手上时，附了一份「情况说明」，建议其中五人「暂缓处理」，理由写得很含糊，只说「影响面较大」。',
        choices: [
          { label: '全部立案，不留例外', effect: { corr: -10, stab: -5, legit: 5, unrest: 5 } },
          { label: '接受暂缓，稳住大局', effect: { corr: 3, stab: 3, legit: -5, coh: -4 } },
          { label: '先查外围，最后动核心', effect: { corr: -5, legit: 1, stab: -2, treasury: -6 } }
        ]
      },
      {
        text: '被暂缓的五人里，有一人是你上台时的财政支持者。处理他，反腐的公信力能立住，但一批人会在暗处转身；不处理，名单上另外三十二人的案子，办得再漂亮也像做戏。会议室里没人说话，都在等你先开口。',
        choices: [
          { label: '拿下此人，杀一儆百', effect: { corr: -8, legit: 6, stab: -6, coh: -5 } },
          { label: '交易：让他体面退场', effect: { corr: -3, stab: 2, legit: -3, coh: 3 } },
          { label: '搁置名单，转向经济', effect: { corr: 6, legit: -4, gdpPct: 0.4, coh: -4 } }
        ]
      }
    ]
  },
  {
    id: 'border_outpost',
    name: '边境哨所',
    tag: '外部',
    when: { minYear: 6, chance: 0.3 },
    steps: [
      {
        text: '邻国在边境百公里内集结了两个师，宣布举行「例行演习」。你的总参谋部评估：对方兵力不足以发动进攻，但足以制造一场你无法忽视的危机。外交部建议克制，军方则递上一份「对等回应」的方案，要求征召预备役。',
        choices: [
          { label: '对等军演，针锋相对', effect: { mil: 6, stab: -4, treasury: -15, theirRel: -12 } },
          { label: '外交抗议，保持克制', effect: { legit: -3, stab: 1, theirRel: 2, mil: -2 } },
          { label: '暗中增兵，不公开', effect: { mil: 4, open: -4, theirRel: -6, corr: 3 } }
        ]
      },
      {
        text: '你选择了克制。三周后，对方演习结束，但留下一个前沿哨所，位置比你方认定的边界线内推了八百米。边民开始自发撤离。军方再次请示：是推回去，还是就这么算了。距离下一轮谈判还有四个月。',
        choices: [
          { label: '派兵推回哨所', effect: { mil: 3, stab: -6, theirRel: -15, legit: 3 } },
          { label: '默认现状，等谈判', effect: { stab: 2, legit: -5, theirRel: -4, mil: -3 } },
          { label: '国际申诉，拉第三方', effect: { theirRel: -3, legit: 2, treasury: -8, open: 4 } }
        ]
      }
    ]
  },
  {
    id: 'tech_substitution',
    name: '技术替代',
    tag: '技术',
    when: { techAbove: 45, minYear: 5, chance: 0.28 },
    steps: [
      {
        text: '对方收紧了精密设备的出口许可，涉及你方三条生产线。本土替代方案已经立项三年，良品率停在百分之六十一，而进口设备是百分之九十四。项目负责人说，再给两年和一笔钱，能做到八十五；不给，就只能继续买，或者停线。',
        choices: [
          { label: '追加投入，咬牙自研', effect: { tech: 6, treasury: -20, gdpPct: -0.8, legit: 2 } },
          { label: '继续进口，放弃自研', effect: { tech: -3, treasury: -10, theirRel: 4, gdpPct: 0.3 } },
          { label: '停线，转向低端', effect: { ind: -5, gdpPct: -1.2, stab: -3, treasury: 5 } }
        ]
      },
      {
        text: '两年后，替代线的良品率到了百分之七十九，没到承诺的数，但已经能用。代价是这三年的研发投入挤占了教育和医疗的增量。一份内部审计指出，项目里有近三成经费去向不明。负责人已经调走，没人接手解释。',
        choices: [
          { label: '追查经费，整顿项目', effect: { corr: -6, tech: -2, stab: -2, legit: 3 } },
          { label: '维持项目，不追旧账', effect: { tech: 4, corr: 4, treasury: -10 } },
          { label: '引进外资合资', effect: { tech: 3, theirRel: 8, open: 5, legit: -3 } }
        ]
      }
    ]
  },
  {
    id: 'capital_flight',
    name: '资本外流',
    tag: '外部',
    when: { openBelow: 60, minYear: 4, chance: 0.3 },
    steps: [
      {
        text: '三家外资工厂在同一个月宣布停产，涉及工人一万四千。官方说法是「全球产能调整」，但一家工厂的离职通知上，日期比公告早了十七天。外汇储备连续六周下降，央行内部已经在讨论资本管制的预案。',
        choices: [
          { label: '放任汇率，保外资', effect: { theirRel: 6, gdpPct: -1.5, treasury: -10, open: 5 } },
          { label: '资本管制，稳住储备', effect: { open: -8, stab: 3, theirRel: -8, gdpPct: -0.6 } },
          { label: '补贴挽留，谈判续约', effect: { treasury: -22, theirRel: 5, ind: 2, stab: 1 } }
        ]
      },
      {
        text: '资本管制落地后，黑市汇率一夜之间高出官价四成。做外贸的中小企业主开始把订单转到境外结算，理由是「不想再等批文」。一位银行行长私下说，管得住的都走了，留下的都是走不了的。',
        choices: [
          { label: '放松管制，接受贬值', effect: { open: 6, gdpPct: -0.8, stab: -3, treasury: 8 } },
          { label: '加严管制，打击黑市', effect: { open: -6, corr: 4, stab: 2, unrest: 4 } },
          { label: '默认双轨，睁只眼闭只眼', effect: { corr: 6, open: 2, legit: -4, gdpPct: 0.3 } }
        ]
      }
    ]
  },
  {
    id: 'drought_harvest',
    name: '旱情测产',
    tag: '环境',
    when: { minYear: 3, chance: 0.3 },
    steps: [
      {
        text: '主产粮区连续七十天无有效降水。农业部门的测产报告把夏粮减产定在百分之十二，但水利部门的一份内部记录显示，三座大型水库的蓄水量已低于死水位。两个部门用的不是同一套统计时点。',
        choices: [
          { label: '如实通报，启动抗旱', effect: { stab: -3, treasury: -15, legit: 3, gdpPct: -0.6 } },
          { label: '淡化减产，稳住粮价', effect: { stab: 2, corr: 4, legit: -4, unrest: 4 } },
          { label: '先调水，后补测产', effect: { treasury: -10, stab: -1, corr: -2, legit: 1 } }
        ]
      },
      {
        text: '粮价开始上涨，城市里的低收入家庭最先感到压力。有人提议动用储备粮平抑价格，但储备粮的账实是否相符，已经三年没有盘点。同时，邻国表示愿意赊销一批粮食，条件是开放一个农产品市场。',
        choices: [
          { label: '开仓放粮，平抑价格', effect: { treasury: -20, stab: 5, unrest: -5, gdpPct: -0.4 } },
          { label: '接受赊销，开放市场', effect: { theirRel: 10, ind: -3, legit: -4, open: 4 } },
          { label: '限量配给，管制价格', effect: { stab: 3, open: -6, unrest: 5, corr: 4 } }
        ]
      }
    ]
  },
  {
    /* 抽象自大型能源设施泄漏事故：不写现实国名与年份 */
    id: 'nuclear_mishap',
    name: '设施泄漏',
    tag: '安全',
    when: { minYear: 6, chance: 0.25 },
    steps: [
      {
        text: '一座大型能源设施发生泄漏，周边监测值连续超标。报告摆在桌上：压下消息，工程队连夜处置；公开通报，周边二十万人要疏散，经济停摆半年。',
        choices: [
          { label: '封锁消息，内部处置', effect: { corr: 6, infoAsym: 12, maskRate: 0.05, legit: 3, stab: 2 } },
          { label: '公开通报，疏散处置', effect: { treasury: -25, legit: 2, stab: -3, open: 3, unrest: 4 } },
          { label: '请外部专家介入', effect: { theirRel: 8, open: 4, treasury: -12, legit: -2 } }
        ]
      },
      {
        text: '三个月后，泄漏点周边的井水开始变味，上访的人堵在管委会门口。当初压下的监测记录，现在成了追责的把柄。',
        choices: [
          { label: '追查泄密，继续封锁', effect: { open: -10, corr: 5, infoAsym: 10, legit: -5, stab: 2 } },
          { label: '赔偿搬迁，公开认错', effect: { treasury: -30, legit: 4, stab: 3, unrest: -4 } },
          { label: '甩锅给技术部门', effect: { corr: 4, legit: -6, coh: -5, unrest: 6 } }
        ]
      }
    ]
  },
  {
    /* 抽象自资源矿区长期欠薪引发的罢工 */
    id: 'miner_strike',
    name: '矿区停工',
    tag: '社会',
    when: { minYear: 5, chance: 0.25, stabBelow: 70 },
    steps: [
      {
        text: '资源型矿区连续半年欠发工资，安全设备老化。矿工放下工具堵在运矿铁路上，要求补发和整改。矿方说，账上现金只够发一个月。',
        choices: [
          { label: '强硬镇压，复工再说', effect: { unrest: 8, legit: -4, mil: 2, stab: -3 } },
          { label: '谈判补发，承诺整改', effect: { treasury: -18, stab: 4, legit: 2, unrest: -3 } },
          { label: '拖延观望，分化领头人', effect: { corr: 5, unrest: 4, legit: -2, stab: -1 } }
        ]
      },
      {
        text: '停工蔓延到相邻三个矿区，铁路货运中断，冶炼厂原料告急。工人代表提出三条：补发、公开安全台账、工人代表进管委会。',
        choices: [
          { label: '全部接受，改组矿务', effect: { treasury: -22, ind: -2, stab: 5, legit: 3 } },
          { label: '只补发，拒绝改组', effect: { treasury: -12, unrest: 6, legit: -3, stab: -2 } },
          { label: '断供生活物资，逼复工', effect: { unrest: 10, legit: -6, coh: -6, stab: -4 } }
        ]
      }
    ]
  },
  {
    /* 抽象自高层强硬派摊牌事件：不写现实国名与年份 */
    id: 'palace_crisis',
    name: '高层摊牌',
    tag: '政治',
    when: { minYear: 8, corrAbove: 45, chance: 0.2 },
    steps: [
      {
        text: '一批高层官员联名上书，要求终止当前路线、改组班子。他们掌握着部分军队和宣传口的关系，最后通牒期限只有七天。',
        choices: [
          { label: '妥协改组，吸收对方', effect: { legit: -3, stab: 2, corr: 3, infoAsym: 6 } },
          { label: '强硬对抗，清洗上书者', effect: { mil: 3, legit: -5, unrest: 6, corr: 5, infoAsym: 8 } },
          { label: '拖延谈判，分化联盟', effect: { legit: -2, stab: -1, corr: 2, infoAsym: 4 } }
        ]
      },
      {
        text: '军队开始在关键节点集结，双方都在等基层站队。这一步走错，不是下台就是流血。',
        choices: [
          { label: '争取军队，公开摊牌', effect: { mil: 4, legit: 4, unrest: -2, stab: 3 } },
          { label: '退守妥协，让出职位', effect: { legit: -6, stab: -3, corr: 4, unrest: 3 } },
          { label: '出走另立，分裂局面', effect: { legit: -8, coh: -8, gdpPct: -3, unrest: 5 } }
        ]
      }
    ]
  },
  {
    /* M25-M27：新技术爆发、旧从业者失业、官僚审核算力死局（抽象，无现实指代） */
    id: 'tech_burst',
    name: '新技术浪潮',
    tag: '经济',
    when: { minYear: 6, techAbove: 40, chance: 0.25 },
    steps: [
      {
        text: '一条新技术路线在邻邦跑通，资本闻风而动。国内旧产线的工人开始打听退路，新产业的招商函已经堆满办公桌。',
        choices: [
          { label: '全力扶持，拥抱爆发', effect: { gdpPct: 3, tech: 3, techBurst: 1, unrest: 4, legit: -2 } },
          { label: '限额审批，先管住再说', effect: { techCrush: 1, corr: 3, stab: 2, legit: 1 } },
          { label: '观望，让市场自己走', effect: { legit: -3, gdpPct: -1, unrest: 2 } }
        ]
      },
      {
        text: '爆发半年，新产业账面暴涨，但旧工艺车间门口排起了失业的队。保守派上书：新产业必须全量审核，一个口子都不能开。',
        choices: [
          { label: '全量审核，一刀切限额', effect: { auditCrush: 1, corr: 4, stab: 2, unrest: 3 } },
          { label: '放任发展，顶住保守派', effect: { legit: -5, tech: 2, unemployment: 10, unrest: 5 } },
          { label: '分类审批，只管高风险', effect: { treasury: -10, tech: 1, stab: 1 } }
        ]
      }
    ]
  },
  {
    /* M23 合成谬误：运动式产业号召，各省盲目上马同一项目，当年虚高次年暴雷 */
    id: 'campaign_frenzy',
    name: '运动式产业号召',
    tag: '经济',
    when: { minYear: 5, chance: 0.12, cooldownKey: 'frenzyCd' },
    steps: [
      {
        text: '上级提出一条产业口号，要求各地限期见效。文件一下去，各省汇报材料里全是同一个项目，没人问本地有没有原料、有没有市场。',
        choices: [
          { label: '全力推进，层层加码', effect: { campaignPush: 1, ind: 4, legit: 3, corr: 2 } },
          { label: '定个指标，谨慎铺开', effect: { ind: 1, corr: 1, stab: 1 } },
          { label: '拒绝跟风，按禀赋办事', effect: { legit: -2, ind: -1, stab: 2 } }
        ]
      },
      {
        text: '半年之内，同一条产线在十几个省同时开工。账面上产值节节高，汇报数字一个比一个漂亮。可仓库里的货已经卖不动了。',
        choices: [
          { label: '继续加码，再上一批', effect: { campaignPush: 1, ind: 3, corr: 4, legit: 2 } },
          { label: '紧急刹车，压减产能', effect: { ind: -3, treasury: -8, stab: 2, unrest: 3 } },
          { label: '听之任之，等市场出清', effect: { legit: -3, corr: 3, unrest: 4 } }
        ]
      }
    ]
  }
];
