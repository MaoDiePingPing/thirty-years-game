/* ============================================================
   三十年 · 叙事生成
   开局国情 / 年度要闻
   ============================================================ */

const NARRATIVE = (function(){

  function pct(a,b){ return b===0 ? 0 : (a-b)/b*100; }
  function sign(n){ return n>0?'+':''; }
  function r1(n){ return Math.round(n); }

  /* ---------- 开局国情 ---------- */
  const REGIME_OPEN = {
    'unitary_syncretic': '在本次推演中，它由单一统合力量长期主政，程序照常举行，结果从不出人意料。',
    '民主宪政': '在本次推演中，它的政府定期换届，换届时连办公桌都要清空。',
    '军政府': '在本次推演中，它的文官政府只在名义上存在，实际决策来自军方。',
    '神权国家': '在本次推演中，它的法律与教义高度重合，法官同时也是教士。',
    '技术官僚': '在本次推演中，它由一群工程师管理，部长们习惯用图表说话。',
    '自由放任': '在本次推演中，它的政府很小，小到很多事它根本不管。',
    '世袭君主': '在本次推演中，它的元首是继承来的，加冕那天全国放假三天。',
    '失败国家': '在本次推演中，它名义上还有政府，但很多地方已经不听它的了。'
  };

  function econLine(c){
    if(c.ind>65 && c.agr>50) return '工厂和农田都在运转，出口清单上有十七种商品。';
    if(c.ind>65) return '工业体系完整，但粮食要靠进口，港口每天卸下三千吨小麦。';
    if(c.agr>60) return '大部分人在田里干活，工业只集中在两个沿海城市。';
    if(c.ind<30) return '全国只有一座像样的工厂，其余是作坊和修配点。';
    return '经济靠三样东西撑着：农产品、低端加工、以及外出务工者寄回的钱。';
  }

  function societyLine(c){
    if(c.corr>65) return '办任何事都要找人。一个许可证的正常流程是两周，实际耗时取决于你认识谁。';
    if(c.corr>45) return '规矩写在纸上，但纸上的规矩和实际做法之间有一段距离。';
    if(c.open>65) return '报纸会批评政府，有时批评得很凶，第二天照常出版。';
    return '街上很安静。人们谈论物价和孩子，不谈论别的。';
  }

  function worryLine(c){
    if(c.ind<32 && c.tech<32) return '纸面上的隐忧是：能造的东西别人也能造，而且更便宜，价格上没有余地。';
    if(c.mil>78) return '纸面上的隐忧是：军费占了预算的一大块，外部环境一变，可调整的空间很小。';
    if(c.gdp>150 && c.tech>70) return '纸面上的隐忧是：规模已经很大，再往上走要靠效率，而效率最难提。';
    if(c.gdp<40) return '纸面上的隐忧是：财政弹性很小，一次外部冲击就可能要用十年消化。';
    return '纸面上的隐忧是：各项指标都不难看，但也看不出哪一项能撑起下一个十年。';
  }

  function neighborsLine(G, c){
    const others = G.countries.filter(x=>x.id!==c.id && x.alive);
    if(!others.length) return '';
    const sorted = others.slice().sort(function(a,b){
      return (G.rel[c.id][b.id]||0) - (G.rel[c.id][a.id]||0);
    });
    const best = sorted[0], worst = sorted[sorted.length-1];
    const rb = G.rel[c.id][best.id]||0, rw = G.rel[c.id][worst.id]||0;
    let s = '世界上还有 ' + others.length + ' 个国家。';
    if(rb > 30) s += '和' + best.name + '往来密切，两国的贸易额连续三年上升。';
    else s += '和谁都不算亲近，多数往来停留在礼节层面。';
    if(rw < -30) s += worst.name + '最近在争议议题上态度强硬，双方的磋商已经暂停。';
    else s += '没有明显的敌人，也没有真正的盟友。';
    return s;
  }

  function opening(G){
    const c = G.countries[0];
    const p1 = REGIME_OPEN[c.regime] || '这个国家刚刚建立。';
    const p2 = '人口 ' + r1(c.pop) + ' 百万，国内生产总值 ' + r1(c.gdp) + '。' + econLine(c);
    const p3 = societyLine(c) + ' 国库里有 ' + r1(c.treasury) + '，欠着 ' + r1(c.debt) + '。';
    const p4 = neighborsLine(G, c);
    const p5 = worryLine(c);
    return {
      title: c.name,
      sub: c.regime + ' · ' + START_YEAR + ' 年',
      paras: [p1, p2, p3, p4, p5]
    };
  }

  /* ---------- 年度要闻 ---------- */
  function bulletin(G, snap, yearLogs){
    const c = G.countries[0];
    const items = [];

    /* 经济 */
    if(snap && snap.gdp){
      const g = pct(c.gdp, snap.gdp);
      if(Math.abs(g) >= 1.2){
        items.push({
          tag:'经济', w: Math.abs(g)*1.4,
          text: g > 0
            ? '国内生产总值同比增长 ' + g.toFixed(1) + '%，工业产值是主要拉动项。统计部门未公布分项数据。'
            : '国内生产总值同比下降 ' + Math.abs(g).toFixed(1) + '%，财政部称属于「周期性调整」。'
        });
      }
    }

    /* 社会 */
    if(snap && snap.stab !== undefined){
      const d = c.stab - snap.stab;
      if(Math.abs(d) >= 2.5){
        items.push({
          tag:'社会', w: Math.abs(d)*1.2,
          text: d > 0
            ? '社会稳定指数回升 ' + d.toFixed(1) + ' 点。官方归因于「基层治理成效」，学界认为与物价回落关系更大。'
            : '社会稳定指数下滑 ' + Math.abs(d).toFixed(1) + ' 点。多地出现零星聚集，未造成冲突。'
        });
      }
    }

    /* 合法性 */
    if(snap && snap.legit !== undefined){
      const d = c.legit - snap.legit;
      if(Math.abs(d) >= 3){
        items.push({
          tag:'政治', w: Math.abs(d)*1.1,
          text: d > 0
            ? '执政满意度上升 ' + d.toFixed(1) + ' 点。分析人士指出，这类回升通常难以持续超过两年。'
            : '执政满意度下降 ' + Math.abs(d).toFixed(1) + ' 点。这是连续第三年下滑。'
        });
      }
    }

    /* 外交动作 */
    const dip = (yearLogs||[]).filter(l=>l.text.indexOf('外交：')===0);
    dip.slice(0,1).forEach(function(l){
      items.push({ tag:'外交', w:5, text: l.text.replace('外交：','') });
    });

    /* 战争 */
    const war = (yearLogs||[]).filter(l=>l.text.indexOf('进入战争')>0 || l.text.indexOf('战争结束')===0);
    war.slice(0,1).forEach(function(l){
      items.push({ tag:'战事', w:9, text: l.text });
    });

    /* 派系 */
    if(typeof FACTIONS !== 'undefined' && c.factions){
      items.push({ tag:'内政', w:3, text: '权力格局：' + FACTIONS.summary(c) + '。' });
    }

    /* 崩溃 */
    const dead = G.countries.filter(x=>!x.alive && x.cause && !x._noted);
    dead.slice(0,1).forEach(function(x){
      items.push({ tag:'国际', w:8, text: x.name + ' 停止运转。死因：' + x.cause + '。' });
      x._noted = true;
    });

    if(!items.length){
      items.push({ tag:'综述', w:1, text:'这一年没有发生值得记录的事。统计口径未变，人事未变，价格小幅波动。' });
    }

    items.sort(function(a,b){ return b.w - a.w; });
    const top = items.slice(0,4);

    /* 头条 */
    let headline;
    if(!c.alive) headline = '停摆';
    else if(top[0].tag === '战事') headline = '战事起';
    else if(top[0].tag === '经济' && c.gdp > (snap?snap.gdp:c.gdp)) headline = '增长';
    else if(top[0].tag === '经济') headline = '下行';
    else if(top[0].tag === '社会' && c.stab < (snap?snap.stab:c.stab)) headline = '不稳';
    else if(top[0].tag === '国际') headline = '邻国生变';
    else headline = '如常';

    return { year: G.year, headline, items: top, alive: c.alive };
  }


  /* M82 年度史诗长卷：局势定性 + 内政影射 + 外战外交，冷峻克制 */
  function generateChronicle(G, c, year, snap){
    const parts = [];
    const infl = (G && G.inflation) || c.inflation || 0;
    /* 局势定性 */
    if((c.unrest||0) > 60) parts.push('这是火光冲天的一年，街头的口号盖过了议会的钟声。');
    else if((c.globalPrestige||0) >= 70) parts.push('大国的轮廓在这一年清晰起来，万邦的使节排到了宫门外。');
    else if(snap && c.gdp > snap.gdp*1.05) parts.push('在虚假繁荣中，帝国又熬过了一年，账面上的数字比人心暖和。');
    else parts.push('当边境的风声掠过麦田，国内的面包价格又翻了一倍。');
    /* 内政影射 */
    if(infl > 30) parts.push('纸币沦为废纸，兑换点前排起长队，老人把钞票叠成纸鸢。');
    if((c.unrest||0) > 60) parts.push('街头火光冲天，军警的皮靴踏过碎玻璃。');
    if(c.focus && c.focus.done && c.focus.done.length) parts.push('新的钢铁厂拔地而起，烟囱在这个冬天第一次冒烟。');
    if((c.corr||0) > 65) parts.push('衙门里办事先看人，印章比法令更有分量。');
    /* 外战外交 */
    const atWar = (typeof WAR!=='undefined' && WAR.status && WAR.status(G,c).wars.length>0);
    if(atWar) parts.push('十万青年埋骨他乡，家书寄到的时候，收件人已经不在了。');
    if(G && G.sanctionedBy && G.sanctionedBy.length) parts.push('大使在联合国愤然退场，会场的掌声稀落得像落雪。');
    if((c.globalPrestige||0) >= 70) parts.push('万邦来朝，舰队游弋于四大洋，航路为之一清。');
    parts.push('历史将记住这一年，无论后人是否愿意翻开。');
    return parts.join('');
  }

  return { opening, bulletin, generateChronicle };
})();
