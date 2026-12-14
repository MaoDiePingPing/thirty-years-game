/* ============================================================
   三十年 · M56 利益集团 / 法案 / 附庸体系
   —— 七派系（FACTIONS）聚合为四大利益集团：军方 / 资本 / 平民 / 官僚教士。
   —— 法案投票按集团影响力与心情定成功率；附庸年贡、独立倾向、释放与吞并。
   依赖：FACTIONS（可选守卫）、DIPLO / WAR / addLog（可选守卫）。
   ============================================================ */
const IG = (function(){

  const CL = (v,a,b)=>{ a=(a===undefined?0:a); b=(b===undefined?100:b); return Math.max(a,Math.min(b,v)); };

  /* 七派系 → 四大利益集团映射 */
  const GROUPS = [
    {id:'army',       name:'军方',     color:'#a33a3a', members:['army'],                 desc:'将领与军工复合体，要枪炮要军费'},
    {id:'biz',        name:'资本',     color:'#b8860b', members:['biz'],                  desc:'企业家与外贸商，闻利而动'},
    {id:'pop',        name:'平民',     color:'#3a7d44', members:['labor','rural'],       desc:'工人、工会与乡土农民，盯着分配与饭碗'},
    {id:'bureaucracy',name:'官僚教士', color:'#5a4a8a', members:['old','intel','tech'],   desc:'旧吏、知识界与技术官僚，掌说法与行政'}
  ];

  function find(G,id){ return G.countries.find(function(o){ return o.id===id; }); }

  /* 影响力份额：集团力量占四集团总量的百分比，心情取成员均值 */
  function influence(c){
    const rows = GROUPS.map(function(g){
      let power = 0, mood = 0, n = 0;
      (g.members||[]).forEach(function(m){
        const f = c.factions && c.factions[m];
        if(f){ power += f.power; mood += f.mood; n++; }
      });
      return {id:g.id, name:g.name, color:g.color, desc:g.desc,
              power:power, mood:n ? mood/n : 0, share:0};
    });
    const tot = rows.reduce(function(s,r){ return s+r.power; },0) || 1;
    /* 最大余数法：份额取整后补齐到合计100，避免四舍五入总和99/101 */
    rows.forEach(function(r){ r.raw = r.power/tot*100; r.share = Math.floor(r.raw); });
    let left = 100 - rows.reduce(function(s,r){ return s+r.share; },0);
    rows.slice().sort(function(a,b){ return (b.raw-Math.floor(b.raw))-(a.raw-Math.floor(a.raw)); }).forEach(function(r){
      if(left>0){ r.share += 1; left--; }
    });
    return rows;
  }

  function dominant(c){
    const rows = influence(c);
    let top = rows[0];
    rows.forEach(function(r){ if(r.power > top.power) top = r; });
    return top;
  }

  function moodShift(c, groupId, dm){
    const g = GROUPS.find(function(x){ return x.id===groupId; });
    if(!g || !c.factions) return;
    g.members.forEach(function(m){
      if(c.factions[m]) c.factions[m].mood = CL(c.factions[m].mood + dm, -100, 100);
    });
  }

  /* ---------- 法案库 ---------- */
  /* seat：提案席位门槛（该集团影响力须 ≥ 值）；mutex：与已立法案互斥；
     dynUnlock：动态法案的解锁条件 (G,c)=>bool */
  const BILLS = [
    {id:'conscript', n:'扩军兵役法', pc:4,
     desc:'军力 +8；军方大快，平民长期冷淡',
     support:['army'], oppose:['pop'], mutex:['welfare'],
     eff:{mil:8}, mood:{army:10, pop:-12}},
    {id:'welfare', n:'福利分配法', pc:4, seat:{pop:40},
     desc:'稳定 +8；平民拥护，资本不满（平民席位须 >40%）',
     support:['pop'], oppose:['biz'], mutex:['conscript'],
     eff:{stab:8}, mood:{pop:10, biz:-8}},
    {id:'tax', n:'加税案', pc:3,
     desc:'国库 +25；资本与平民都皱眉',
     support:['bureaucracy'], oppose:['biz','pop'],
     eff:{treasury:25}, mood:{biz:-10, pop:-4}},
    {id:'censor', n:'整肃贪腐法', pc:5,
     desc:'腐败 −10；官僚抵触，平民称快',
     support:['pop'], oppose:['bureaucracy'],
     eff:{corr:-10}, mood:{pop:6, bureaucracy:-6}},
    /* M60 扩容四法案 */
    {id:'education', n:'义务教育法', pc:4, seat:{pop:30},
     desc:'科技 +8，研发后劲；平民拥护，财政长期有耗',
     support:['pop'], oppose:['biz'],
     eff:{tech:8}, mood:{pop:8, biz:-4}},
    {id:'antitrust', n:'反垄断法', pc:4,
     desc:'工业 −4；平民叫好，资本暴跳',
     support:['pop'], oppose:['biz'],
     eff:{ind:-4}, mood:{pop:10, biz:-12}},
    {id:'privatize', n:'全面私有化', pc:5,
     desc:'国库 +35、工业永久 −6；资本狂喜，平民动乱 +8',
     support:['biz'], oppose:['pop'],
     eff:{treasury:35, ind:-6, unrest:8}, mood:{biz:12, pop:-12}},
    {id:'environment', n:'环境保护法', pc:4,
     desc:'工业 −8；官僚教士支持，恶性事件概率 ×0.7',
     support:['bureaucracy'], oppose:['biz'],
     eff:{ind:-8}, mood:{bureaucracy:8, pop:4}},
    {id:'exportCtrl', n:'资源出口管制法', pc:4,
     desc:'无直接数值；解锁对敌对国发起资源禁运（贸易面板），军方支持、资本不满',
     support:['army'], oppose:['biz'],
     eff:{}, mood:{army:6, biz:-6}}
  ];
  /* 动态法案：按国家状态解锁 */
  const DYN_BILLS = [
    {id:'wartax', n:'战时特别税法', pc:3,
     desc:'国库 +30；资本不满，动乱 +4（交战或国库空虚解锁）',
     support:['bureaucracy'], oppose:['biz'],
     eff:{treasury:30, unrest:4}, mood:{biz:-10},
     dynUnlock:(G,c)=> (G.war && Object.keys(G.war).length>0) || ((c.treasury||0)<20)},
    {id:'martial', n:'戒严法', pc:5, seat:{army:30},
     desc:'动乱 −15、合法性 +5；军方撑腰，平民怨怼（动乱 ≥55 解锁）',
     support:['army'], oppose:['pop'],
     eff:{unrest:-15, legit:5}, mood:{army:8, pop:-10},
     dynUnlock:(G,c)=> (c.unrest||0)>=55}
  ];
  function allBills(){ return BILLS.concat(DYN_BILLS); }
  function billById(id){ return allBills().find(function(x){ return x.id===id; }) || null; }
  /* 当前可提案法案：静态全量 + 动态解锁；已立法的标 passed */
  function availableBills(G, c){
    return allBills().filter(function(b){
      if(b.dynUnlock && !b.dynUnlock(G,c)) return false;
      return true;
    }).map(function(b){
      return Object.assign({}, b, {passed: !!(c.laws && c.laws[b.id])});
    });
  }

  /* 通过率：支持集团份额×好感 + 反对集团扣分，夹在 5%~95% */
  function billChance(c, b){
    const rows = influence(c);
    let s = 0, w = 0;
    rows.forEach(function(r){
      const fav = b.support.indexOf(r.id) >= 0 ? 1 : (b.oppose.indexOf(r.id) >= 0 ? -1 : 0);
      s += r.share * (0.5 + fav*0.35 + r.mood/100*0.35);
      w += r.share;
    });
    return CL((s/(w||1))/100, 0.05, 0.95);
  }

  /* 提交法案：普通投票；force=强推（必过但反弹）。
     席位门槛：支持集团影响力不足则无资格提案；互斥：已立法案挡住对家。 */
  function passBill(G, c, id, force){
    const b = billById(id);
    if(!b) return {ok:false, msg:'未知法案'};
    if(c.laws && c.laws[id]) return {ok:false, msg:'「'+b.n+'」已经立法'};
    /* 席位门槛 */
    if(b.seat){
      const gid = Object.keys(b.seat)[0], need = b.seat[gid];
      const row = influence(c).find(r=>r.id===gid);
      if(!row || row.share < need)
        return {ok:false, msg:'席位不足：'+(GROUPS.find(g=>g.id===gid)||{}).name+'影响力需 ≥'+need+'%（当前 '+(row?row.share:0)+'%），无资格提案'};
    }
    /* 互斥 */
    if(b.mutex) for(let i=0;i<b.mutex.length;i++){
      if(c.laws && c.laws[b.mutex[i]]){
        const mb = billById(b.mutex[i]);
        return {ok:false, msg:'互斥：已立「'+(mb?mb.n:b.mutex[i])+'」，「'+b.n+'」无法通过'};
      }
    }
    if((c.politicalCapital||0) < b.pc) return {ok:false, msg:'政治资本不足（需 '+b.pc+'）'};
    c.politicalCapital -= b.pc;
    const chance = billChance(c, b);
    const ok = force ? true : (Math.random() < chance);

    if(ok){
      Object.keys(b.eff).forEach(function(k){
        if(k==='treasury') c.treasury = (c.treasury||0) + b.eff[k];
        else c[k] = CL((c[k]||0) + b.eff[k]);
      });
      Object.keys(b.mood).forEach(function(g){ moodShift(c, g, b.mood[g]); });
      c.laws = c.laws || {}; c.laws[id] = true;
      if(force){
        c.unrest = CL((c.unrest||0) + 6);
        if(typeof addLog === 'function' && G && G.year) addLog(G.year,'bad','强推「'+b.n+'」：法案压过反对声通过，但民间怨气积压。');
      } else if(typeof addLog === 'function' && G && G.year){
        addLog(G.year,'good','法案「'+b.n+'」经表决通过（通过率 '+Math.round(chance*100)+'%）。');
      }
      return {ok:true, msg:'法案「'+b.n+'」通过：'+b.desc};
    }
    c.unrest = CL((c.unrest||0) + 8);
    if(typeof addLog === 'function' && G && G.year) addLog(G.year,'bad','法案「'+b.n+'」被利益集团否决，民间哗然，动乱 +8。');
    return {ok:false, msg:'法案「'+b.n+'」未获通过（通过率 '+Math.round(chance*100)+'%），动乱 +8'};
  }

  /* ---------- 附庸体系 ---------- */
  /* 年度结算：5% GDP 贡金；宗主国交战或空虚时独立倾向暴涨，满值独立起兵 */
  function stepVassals(G){
    if(!G.countries) return;
    G.countries.forEach(function(v){
      if(!v || !v.vassalOf || !v.alive) return;
      const suz = find(G, v.vassalOf);
      if(!suz || !suz.alive){ delete v.vassalOf; return; }
      const tribute = Math.max(1, v.gdp*0.05);
      v.treasury = Math.max(0, v.treasury - tribute);
      suz.treasury = (suz.treasury||0) + tribute*0.85;

      /* M65 附庸自动抽血：年缴主导资源一半，附庸动乱 +2 */
      if(typeof RES !== 'undefined'){
        const rep = RES.report(v).sort((a,b)=>b.amt-a.amt);
        const top = rep[0];
        if(top && top.amt > 0){
          const take = Math.max(1, Math.floor(top.amt/2));
          RES.stock(v)[top.type] -= take;
          RES.stock(suz)[top.type] = Math.min(40,(RES.stock(suz)[top.type]||0)+take);
          v.unrest = CL(v.unrest+2);
        }
      }

      const atWar = G.war && Object.keys(G.war).some(function(k){
        const w = G.war[k]; return w.a === suz.id || w.b === suz.id;
      });
      v.indepTend = v.indepTend || 0;
      /* M64 驻军：独立倾向增长减半，宗主国年付 3 军费 */
      const garMult = v.garrisoned ? 0.5 : 1;
      v.indepTend = CL(v.indepTend + (atWar || suz.treasury < 10 ? 14 : -5)*garMult, 0, 100);
      if(v.garrisoned) suz.treasury = Math.max(0,(suz.treasury||0)-3);
      if(v.indepTend >= 100){
        delete v.vassalOf; v.indepTend = 0;
        if(typeof WAR !== 'undefined') WAR.declare(G, v.id, suz.id, {id:'indep', n:'独立战争'});
        if(typeof addLog === 'function' && G && G.year) addLog(G.year,'bad', v.name+' 趁宗主国虚弱宣布独立，起兵反抗！');
      }
    });
  }

  /* 释放附庸：换 8 点政治资本，关系转暖 */
  function releaseVassal(G, vId){
    const v = find(G, vId), c = G.countries[0];
    if(!v || !v.vassalOf) return {ok:false, msg:'对象不是你的附庸'};
    delete v.vassalOf;
    c.politicalCapital = (c.politicalCapital||0) + 8;
    if(typeof DIPLO !== 'undefined') DIPLO.set(G, c.id, vId, 30);
    if(typeof DIPLO !== 'undefined' && DIPLO.prestigeBump) DIPLO.prestigeBump(G,'release');
    if(typeof addLog === 'function' && G && G.year) addLog(G.year,'good','释放附庸 '+v.name+'：关系回暖，政治资本 +8。');
    return {ok:true, msg:'已释放 '+v.name+' 为独立国家，PC +8'};
  }

  /* 吞并附庸：12 PC 强吞；不够则外交危机（列国关系普降） */
  function annexVassal(G, vId){
    const v = find(G, vId), c = G.countries[0];
    if(!v || !v.vassalOf) return {ok:false, msg:'对象不是你的附庸'};
    if((c.politicalCapital||0) < 12){
      if(typeof DIPLO !== 'undefined') G.countries.forEach(function(o){
        if(o.alive && o.id !== c.id) DIPLO.add(G, c.id, o.id, -25);
      });
      if(typeof addLog === 'function' && G && G.year) addLog(G.year,'bad','吞并资本不足，强吞触发外交危机：列国关系普降。');
      return {ok:false, msg:'政治资本不足（需 12），贸然吞并引发外交危机'};
    }
    c.politicalCapital -= 12;
    c.ind = CL((c.ind||0) + v.ind*0.5);
    c.gdp += v.gdp*0.3;
    delete v.vassalOf;
    v.annexed = true;
    if(typeof DIPLO !== 'undefined' && DIPLO.prestigeBump) DIPLO.prestigeBump(G,'annex');
    if(typeof addLog === 'function' && G && G.year) addLog(G.year,'good','吞并附庸 '+v.name+'：工业与版图并入，耗资 12 PC。');
    return {ok:true, msg:'已吞并 '+v.name+'，工业并入，PC −12'};
  }

  function listVassals(G){
    const c = G.countries[0];
    return G.countries.filter(function(v){ return v.alive && v.vassalOf === c.id; });
  }

  /* M64 抽取附庸主导资源：半价搬入宗主国库存 */
  function extractVassal(G, vId){
    const v = find(G, vId), c = G.countries[0];
    if(!v || v.vassalOf !== c.id) return {ok:false, msg:'对象不是你的附庸'};
    if(typeof RES === 'undefined') return {ok:false, msg:'资源模块缺失'};
    const rep = RES.report(v).sort((a,b)=>b.amt-a.amt);
    const top = rep[0];
    if(!top || top.amt <= 0) return {ok:false, msg:'附庸没有可抽的库存'};
    const take = Math.max(1, Math.floor(top.amt/2));
    RES.stock(v)[top.type] -= take;
    RES.stock(c)[top.type] = Math.min(40, (RES.stock(c)[top.type]||0)+take);
    v.unrest = CL(v.unrest+4);
    return {ok:true, msg:'从 '+v.name+' 抽走 '+top.name+' ×'+take+'，附庸动乱 +4'};
  }

  /* M64/M65 驻军：独立倾向增长减半，年付 3 军费；撤军则独立倾向暴涨 30 */
  function garrisonVassal(G, vId){
    const v = find(G, vId), c = G.countries[0];
    if(!v || v.vassalOf !== c.id) return {ok:false, msg:'对象不是你的附庸'};
    v.garrisoned = !v.garrisoned;
    if(!v.garrisoned){
      v.indepTend = CL((v.indepTend||0)+30);
      return {ok:true, msg:'驻军撤出，'+v.name+' 独立倾向暴涨 +30'};
    }
    return {ok:true, msg:'已在 '+v.name+' 驻军：独立倾向增长减半，年耗 3 国库'};
  }

  return {GROUPS, BILLS, influence, dominant, billById, billChance, passBill,
          availableBills, stepVassals, releaseVassal, annexVassal, listVassals,
          extractVassal, garrisonVassal};
})();
