const DIPLO_EVENTS = [
  {
    id: 'envoy_exchange',
    name: '互派使节',
    text: '两国在第三地签署互设使馆的备忘录，首批十二名外交人员于月底到任，双方同意暂不公开会谈细节。',
    when: { relAbove: -40, chance: 0.25 },
    effect: { rel: 10, stab: 1, legit: 1 }
  },
  {
    id: 'trade_pact',
    name: '签署贸易协定',
    text: '双方代表在港口城市交换贸易协定文本，涉及谷物、化肥与机械三类商品，首年关税下调幅度定为百分之六。',
    when: { relAbove: -20, myOpenAbove: 40, chance: 0.2 },
    effect: { rel: 12, gdpPct: 0.8, theirGdpPct: 0.6 }
  },
  {
    id: 'border_demarcation',
    name: '边界划界',
    text: '两国测绘队在界山完成最后一段界桩埋设，全长约四十公里的争议地带就此划定，双方约定半年后联合巡查。',
    when: { relAbove: 0, chance: 0.15 },
    effect: { rel: 15, stab: 2 }
  },
  {
    id: 'joint_relief',
    name: '联合救灾',
    text: '上游连降暴雨，两国沿河村庄同时被淹，救援队首次共用同一套调度频率，三日内转移居民两千余人。',
    when: { relAbove: -30, chance: 0.2 },
    effect: { rel: 8, stab: 2, legit: 1 }
  },
  {
    id: 'culture_year',
    name: '文化交流年',
    text: '为期一年的文化交流活动在两国六座城市轮流举办，展出器物一百二十件，双方还互派了十名学生进修。',
    when: { relAbove: -10, myOpenAbove: 35, chance: 0.18 },
    effect: { rel: 9, legit: 1 }
  },
  {
    id: 'summit_visit',
    name: '高层互访',
    text: '一方的代表团乘专机抵达对方首都，会谈持续两小时，会后发表的联合声明仅用四段文字，未提及争议议题。',
    when: { relAbove: 10, chance: 0.2 },
    effect: { rel: 14, legit: 2, theirStab: 1 }
  },
  {
    id: 'joint_epidemic',
    name: '共同抗疫',
    text: '边境两侧同时出现同类病例，两国卫生部门建立直报通道，共享病毒样本与隔离方案，两周内疫情趋于平稳。',
    when: { relAbove: -25, chance: 0.22 },
    effect: { rel: 7, stab: 1, theirStab: 1 }
  },
  {
    id: 'border_clash',
    name: '边境摩擦',
    text: '两国边防部队在争议地带对峙六小时，双方各有一人受轻伤，随后各自撤回营地，全程未开一枪。',
    when: { relBelow: -30, chance: 0.35 },
    effect: { rel: -12, stab: -1 }
  },
  {
    id: 'diplomat_expulsion',
    name: '驱逐外交官',
    text: '一方以从事与身份不符的活动为由，宣布两名对方外交官为不受欢迎的人，限四十八小时内离境，对方当日对等回应。',
    when: { relBelow: -20, chance: 0.3 },
    effect: { rel: -14, legit: 1 }
  },
  {
    id: 'spy_case',
    name: '破获间谍案',
    text: '安全部门通报破获一起渗透案，称涉案人员在港口测绘设施附近活动三年，对方否认指控，并要求公开全部证据。',
    when: { relBelow: -10, chance: 0.25 },
    effect: { rel: -16, stab: -2 }
  },
  {
    id: 'fishing_clash',
    name: '渔船冲突',
    text: '十余艘渔船在争议海域作业时相遇，双方船员用水炮互相喷射，两船受损，一方扣押了另一方的三艘渔船。',
    when: { relBelow: -25, chance: 0.3 },
    effect: { rel: -10, stab: -1, warRisk: 5 }
  },
  {
    id: 'drill_standoff',
    name: '军演对峙',
    text: '一方在边境百公里内举行实弹演习，另一方随即宣布同期军演，两支部队相距不足三十公里，演习持续了五天。',
    when: { relBelow: -40, myMilAbove: 50, chance: 0.3 },
    effect: { rel: -15, warRisk: 10, stab: -1 }
  },
  {
    id: 'media_war',
    name: '媒体舆论战',
    text: '两国主要报纸连续一周在头版刊登对方负面报道，电视台跟进制作专题片，双方民意调查中的互信评分下降明显。',
    when: { relBelow: -15, chance: 0.35 },
    effect: { rel: -9, legit: -1 }
  },
  {
    id: 'air_link_cut',
    name: '中断直航',
    text: '一方以安全审查未通过为由，暂停两国间全部直飞航班，约四千名旅客滞留中转城市，对方称此举缺乏依据。',
    when: { relBelow: -35, chance: 0.25 },
    effect: { rel: -11, gdpPct: -0.6 }
  },
  {
    id: 'evacuation',
    name: '紧急撤侨',
    text: '边境局势恶化后，一方派出三架包机接回本国侨民，首批撤离六百余人，仍有部分人员因通行证问题滞留在口岸。',
    when: { relBelow: -45, chance: 0.3 },
    effect: { rel: -13, stab: -2, legit: 1 }
  },
  {
    id: 'aid_rivalry',
    name: '援助竞争',
    text: '两国先后向同一受援地区提供粮食与药品，援助车队在公路上擦肩而过，受援方婉拒了其中一方的附带条件。',
    when: { relBelow: -10, chance: 0.28 },
    effect: { rel: -7, theirStab: -1 }
  },
  {
    id: 'tariff_war',
    name: '关税战升级',
    text: '一方宣布对另一方的钢材与农产品加征关税，税率最高上调至三成，对方在十日内公布反制清单，涉及商品逾两百项。',
    when: { relBelow: -15, chance: 0.3 },
    effect: { rel: -12, gdpPct: -1.2, theirGdpPct: -1 }
  },
  {
    id: 'tech_embargo',
    name: '技术禁运',
    text: '一方收紧高端设备出口许可，涉及精密机床与芯片制造环节，多家企业订单被搁置，对方称将加快本土替代进程。',
    when: { relBelow: -25, chance: 0.25 },
    effect: { rel: -10, gdpPct: -1.5 }
  },
  {
    id: 'energy_pipeline',
    name: '能源管道',
    text: '跨境输气管道谈判重启，双方在过境费与定价公式上分歧明显，会谈延长两日仍无结果，管道输气量暂时维持原水平。',
    when: { relAbove: -40, chance: 0.2 },
    effect: { rel: -4, gdpPct: -0.8, theirGdpPct: -0.5 }
  },
  {
    id: 'currency_devaluation',
    name: '货币贬值竞争',
    text: '一方央行意外下调本币汇率，出口商品价格优势扩大，对方随即干预汇市，两国货币在两周内交替贬值四次。',
    when: { relBelow: -20, chance: 0.25 },
    effect: { rel: -8, gdpPct: 0.6, theirGdpPct: -0.9 }
  },
  {
    id: 'debt_restructuring',
    name: '债务重组',
    text: '一方就到期主权债务提出展期方案，要求对方减免部分利息，谈判在第三国进行，双方对重组期限仍存较大分歧。',
    when: { relAbove: -50, chance: 0.18 },
    effect: { rel: -5, gdpPct: 0.9, theirGdpPct: -0.4 }
  },
  {
    id: 'investment_screening',
    name: '投资审查',
    text: '一方以国家安全为由，叫停对方企业在港口与通信领域的两项收购，涉及金额约九亿，对方表示将诉诸争端解决机制。',
    when: { relBelow: -20, chance: 0.22 },
    effect: { rel: -9, gdpPct: -0.7, theirGdpPct: -0.8 }
  },
  {
    id: 'refugee_influx',
    name: '难民涌入',
    text: '邻国局势动荡，数周内约两万人越过边界涌入，一方在口岸临时搭建安置点，粮食与药品储备仅够支撑十日。',
    when: { myStabBelow: 60, chance: 0.3 },
    effect: { stab: -5, gdpPct: -0.8, legit: -2 }
  },
  {
    id: 'diaspora_stranded',
    name: '侨民受困',
    text: '一方在对方境内的侨民因证件纠纷被限制离境，约三百人聚集在使领馆外，双方就遣返安排进行了三轮磋商。',
    when: { relBelow: -30, chance: 0.28 },
    effect: { rel: -10, stab: -2, legit: -2 }
  },
  {
    id: 'cross_border_crime',
    name: '跨境犯罪',
    text: '两国警方联合通报，一个跨边界走私团伙被捣毁，查获伪造证件与现金若干，团伙在两地活动已超过两年。',
    when: { chance: 0.25 },
    effect: { stab: -3, corr: 3, rel: -4 }
  },
  {
    id: 'epidemic_import',
    name: '疫情输入',
    text: '一方口岸检出多例输入性病例，基因序列与邻国流行株高度一致，防疫部门随即收紧入境检疫，并暂停两条客运通道。',
    when: { chance: 0.28 },
    effect: { stab: -4, gdpPct: -1, rel: -5 }
  },
  {
    id: 'arms_smuggling',
    name: '走私军火',
    text: '海关在一批申报为农机的货物中查获步枪与弹药，线索指向境外军火商，两国执法部门就联合追查交换了情报。',
    when: { relBelow: -20, chance: 0.22 },
    effect: { stab: -3, corr: 4, warRisk: 6 }
  },
  {
    id: 'alliance_proposal',
    name: '军事同盟提议',
    text: '一方通过外交渠道提出缔结军事同盟的构想，附带联合演训与情报共享条款，对方表示需经内部审议，暂未给出答复。',
    when: { relAbove: 40, myMilAbove: 45, chance: 0.2 },
    effect: { rel: 16, legit: 1, theirStab: 1 }
  },
  {
    id: 'defense_treaty',
    name: '共同防御条约',
    text: '两国代表在第三方城市草签共同防御条约，约定一方受攻击时另一方提供支援，条约尚待各自立法机构批准生效。',
    when: { relAbove: 55, chance: 0.18 },
    effect: { rel: 18, theirStab: 2 }
  },
  {
    id: 'ally_abandonment',
    name: '盟友背弃',
    text: '长期盟友在关键时刻拒绝履行支援承诺，转而与对方签署互不侵犯文件，一方召见其大使，措辞罕见强硬。',
    when: { relAbove: 20, chance: 0.15 },
    effect: { rel: -20, stab: -3, warRisk: 8 }
  },
  {
    id: 'neutral_turn',
    name: '中立国转向',
    text: '一贯中立的邻国宣布调整外交取向，与对方举行首次联合演习，并向其开放一处港口补给，一方对此表示关切。',
    when: { relAbove: 30, chance: 0.15 },
    effect: { rel: -15, theirStab: 2, warRisk: 6 }
  },
  {
    id: 'secret_pact_leak',
    name: '秘密协定曝光',
    text: '一份标注密级的双边协定被媒体全文刊出，内容涉及在争议地区的军事部署，双方均未否认文件真实性，各自启动调查。',
    when: { relBelow: -20, chance: 0.18 },
    effect: { rel: -14, legit: -3, warRisk: 9 }
  }
];
