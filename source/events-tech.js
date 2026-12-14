/* ============================================================
   三十年 · 技术路线分歧事件（2009—2026）
   ------------------------------------------------------------
   这几件事的共同点：技术本身不分好坏，但它落在不同政体上会长出不同的东西。
   同样是比特币，在一个管得松的国家是投机泡沫，在一个管得紧的国家是地下钱庄，
   在一个通胀失控的国家是救命稻草。所以选项不是「对/错」，是「你打算让它长成什么」。
   本文件只往 REAL_EVENTS 里追加，不修改别人的事件库。
   ============================================================ */
(function(){
  if(typeof REAL_EVENTS === 'undefined' || !REAL_EVENTS.push) return;

  var MINE = [
    {
      id: 'crypto_2009', year: 2009, name: '一串没人认领的代码', tag: '科技', scope: 'world',
      text: '一份九页的匿名论文在密码学邮件组里流传，随后有人跑出了第一个区块。它不认国界，不需要央行，也不需要许可。最初只在极小的圈子里被当成玩具，但它提出了一个让所有财政部门都不舒服的问题：如果钱可以自己记账，那发钞这件事还算不算主权。',
      when: function(c, G){ return G.year >= 2009 && G.year <= 2018; },
      choices: [
        { label: '不管它，让它自己长', effect: {tech:3, open:3, corr:1, unrest:1}, note: '技术圈活跃起来，几年后你会发现自己既收不到税，也关不掉它。' },
        { label: '定性为非法支付手段', effect: {tech:-1, open:-4, corr:3, stab:2}, note: '交易转入地下，监管看起来干净了，实际只是看不见了。' },
        { label: '让国有机构先研究，暂不表态', effect: {tech:2, treasury:-4, corr:1}, note: '不多说话，先摸清楚它怎么运转。这个选项在十年后最值钱。' }
      ]
    },
    {
      id: 'crypto_2013', year: 2013, name: '价格第一次失控', tag: '科技', scope: 'world',
      text: '一枚虚拟币的价格在几个月里翻了二十倍，然后又跌回去。交易所出现在写字楼里，矿机开始吃电，普通人第一次听说这个词是在被骗之后。财政部门面临一个很实际的问题：这东西要么收编，要么掐死，中间状态最难维持。',
      when: function(c, G){ return G.year >= 2013 && G.year <= 2018; },
      choices: [
        { label: '承认它是资产，开始征税', effect: {treasury:10, tech:2, open:2, corr:-2, unrest:2}, note: '税收进来了，也等于承认它合法。此后它会长在你身上。' },
        { label: '禁止银行与交易所往来', effect: {tech:-2, open:-5, corr:2, stab:1, treasury:-3}, note: '境内交易所关门，交易转到境外和私下。' },
        { label: '睁一只眼，抓大放小', effect: {corr:3, treasury:4, stab:-1, unrest:1}, note: '管得住明面上的，管不住地下的。灰色地带自己会长出秩序。' }
      ]
    },
    {
      id: 'chips_2018', year: 2018, name: '一颗芯片的账', tag: '科技', scope: 'world',
      text: '一家通信设备商被列入限制清单，供应链上的一颗芯片忽然变成了战略物资。整条产业链被迫重新算账：设计、制造、封装、材料，每一环都可能被人掐住。自主可控这四个字从口号变成了预算科目，而预算只有一份。',
      when: function(c, G){ return G.year >= 2018 && G.year <= 2022; },
      choices: [
        { label: '砸钱做全链条自主', effect: {tech:5, ind:4, treasury:-22, gdpMul:0.97, corr:3, legit:3}, note: '十年后可能真的做成了，也可能养出一批只会写报告的所。' },
        { label: '只攻几个关键环节', effect: {tech:4, ind:2, treasury:-10, gdpMul:0.99, open:1}, note: '资源集中，成功的概率更高，但被卡的环节还是会被卡。' },
        { label: '继续买，靠市场和库存周转', effect: {gdpMul:1.01, tech:1, open:3, mil:-3, legit:-2}, note: '短期最省钱，长期把命门留在别人手里。' }
      ]
    },
    {
      id: 'platform_2021', year: 2021, name: '平台大到不能拆', tag: '科技', scope: 'world',
      text: '几家平台公司掌握了一个国家大部分的流量、支付和小商户的生计。它们不算垄断，因为定义里没有这一条。但它们决定了谁能被看见。监管者第一次意识到，自己手里的工具是为工厂时代设计的，对付不了这种形态。',
      when: function(c, G){ return G.year >= 2021 && G.year <= 2025; },
      choices: [
        { label: '强拆分，按传统反垄断办', effect: {corr:-4, open:2, tech:-3, gdpMul:0.97, legit:4, unrest:2}, note: '秩序恢复了，创新速度也慢下来了。' },
        { label: '罚款加合规整改，不动结构', effect: {treasury:14, corr:-1, tech:2, legit:-1, open:1}, note: '财政上赚了一笔，结构一点没变。' },
        { label: '让平台承担公共职能', effect: {corr:3, stab:3, open:-4, tech:2, unrest:-2}, note: '治理成本降了，但国家的手伸进了信息流。' }
      ]
    },
    {
      id: 'cbdc_2024', year: 2024, name: '钱要不要变成可编程的', tag: '科技', scope: 'world',
      text: '央行数字货币从试验走向铺开。它的好处很直白：补贴可以直接发到人手里，洗钱更难，逃税更难。它的坏处也一样直白：每一笔钱的路径都留痕，而留痕的东西可以被关掉。技术在这里不是中立的，它把选择权交给了拿开关的人。',
      when: function(c, G){ return G.year >= 2024 && G.year <= 2026; },
      choices: [
        { label: '全面推开，替代现金', effect: {corr:-5, treasury:8, stab:2, open:-4, unrest:4, tech:3}, note: '征收效率高得惊人，街上的现金慢慢消失了。' },
        { label: '只做批发端，不碰个人', effect: {tech:2, corr:-2, open:1, treasury:2}, note: '稳妥，但也没拿到那个开关。' },
        { label: '明确保护现金与隐私', effect: {open:5, unrest:-3, tech:-1, corr:2, treasury:-3}, note: '民众安心，财政少了一件利器。' }
      ]
    }
  ];

  REAL_EVENTS.push.apply(REAL_EVENTS, MINE);
})();

