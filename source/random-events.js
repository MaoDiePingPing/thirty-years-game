/* ============================================================
   M81 动态大事件库：30 条全新随机事件，按意识形态/时代/派系动态加权
   后果直接改国家精神、派系影响力或国库。
   ============================================================ */
const REVENTS = (function(){
  const clamp = (v,a,b)=>{ a=(a==null?-100:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };
  const ideo = c => (typeof IDEO!=='undefined' && IDEO.of(c)) || 'dem';
  const era = y => y>=2020?'now':(y>=2000?'web':(y>=1990?'late':'early'));

  /* bias 返回加权加成；f 为后果 */
  const EVENTS = [
    {id:'strike', n:'工人罢工潮', w:3, bias:(G,c)=>ideo(c)==='left'?6:0,
      f:(G,c)=>{ c.unrest=clamp(c.unrest+12); c.legit=clamp(c.legit-4); if(c.factions&&c.factions.labor) c.factions.labor.power+=10; }},
    {id:'ore', n:'发现新矿脉', w:2, bias:()=>0,
      f:(G,c)=>{ c.treasury+=25; c.gdp*=1.03; }},
    {id:'hack', n:'关键基础设施遭黑客攻击', w:2, bias:G=>era(G.year)==='now'?4:0,
      f:(G,c)=>{ c.treasury-=15; c.stab=clamp(c.stab-5); }},
    {id:'scandal', n:'外交丑闻曝光', w:2, bias:()=>0,
      f:(G,c)=>{ c.legit=clamp(c.legit-6); if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'pariah'); }},
    {id:'drought', n:'地方大旱', w:3, bias:()=>0,
      f:(G,c)=>{ c.agr=clamp(c.agr-8); c.unrest=clamp(c.unrest+8); c.gdp*=0.985; }},
    {id:'cultconflict', n:'宗教群体冲突', w:2, bias:c=>ideo(c)==='the'?5:0,
      f:(G,c)=>{ c.unrest=clamp(c.unrest+14); c.stab=clamp(c.stab-6); }},
    {id:'aifake', n:'AI 深度伪造危机', w:2, bias:G=>era(G.year)==='now'?8:0,
      f:(G,c)=>{ c.legit=clamp(c.legit-8); c.stab=clamp(c.stab-4); if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'siegeMind'); }},
    {id:'youth', n:'青年文化运动兴起', w:2, bias:()=>0,
      f:(G,c)=>{ c.open=clamp(c.open+8); c.unrest=clamp(c.unrest+4); }},
    {id:'harvest', n:'丰年五谷丰登', w:2, bias:()=>0,
      f:(G,c)=>{ c.agr=clamp(c.agr+8); c.treasury+=12; }},
    {id:'oil', n:'国际油价暴涨', w:2, bias:()=>0,
      f:(G,c)=>{ c.treasury+=18; c.gdp*=1.02; }},
    {id:'capitalflight', n:'资本大规模外逃', w:2, bias:()=>0,
      f:(G,c)=>{ c.treasury-=22; if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'debtCursed'); }},
    {id:'smuggle', n:'边境走私猖獗', w:2, bias:()=>0,
      f:(G,c)=>{ c.corr=clamp(c.corr+8); c.treasury+=8; }},
    {id:'health', n:'公共卫生体系突破', w:2, bias:()=>0,
      f:(G,c)=>{ c.legit=clamp(c.legit+8); c.unrest=clamp(c.unrest-5); }},
    {id:'natrise', n:'民族主义抬头', w:2, bias:()=>0,
      f:(G,c)=>{ c.legit=clamp(c.legit+6); c.open=clamp(c.open-6); }},
    {id:'bubble', n:'互联网投机泡沫', w:2, bias:G=>era(G.year)==='web'?6:0,
      f:(G,c)=>{ c.gdp*=1.04; }},
    {id:'laboract', n:'劳工权益法案通过', w:2, bias:c=>ideo(c)==='left'?6:0,
      f:(G,c)=>{ c.unrest=clamp(c.unrest-10); c.legit=clamp(c.legit+5); if(c.factions&&c.factions.labor) c.factions.labor.power+=12; }},
    {id:'thinktank', n:'国家智库报告获誉', w:1, bias:()=>0,
      f:(G,c)=>{ c.tech=clamp(c.tech+6); if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'golden'); }},
    {id:'flood', n:'山洪冲毁沿江城镇', w:2, bias:()=>0,
      f:(G,c)=>{ c.treasury-=18; c.unrest=clamp(c.unrest+8); }},
    {id:'talent', n:'海外人才回流', w:2, bias:()=>0,
      f:(G,c)=>{ c.tech=clamp(c.tech+8); c.gdp*=1.02; }},
    {id:'mil Lobby', n:'军工复合体游说国会', w:2, bias:()=>0,
      f:(G,c)=>{ c.mil=clamp(c.mil+10); c.debt=(c.debt||0)+3; }},
    {id:'mediafree', n:'媒体自由危机', w:2, bias:()=>0,
      f:(G,c)=>{ c.open=clamp(c.open-8); c.legit=clamp(c.legit-4); }},
    {id:'heritage', n:'历史纪念运动席卷全国', w:1, bias:()=>0,
      f:(G,c)=>{ c.legit=clamp(c.legit+4); c.unrest=clamp(c.unrest+3); }},
    {id:'goldreserve', n:'黄金储备大幅增加', w:1, bias:()=>0,
      f:(G,c)=>{ c.treasury+=20; if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'golden'); }},
    {id:'teacher', n:'教师集体罢课', w:2, bias:()=>0,
      f:(G,c)=>{ c.unrest=clamp(c.unrest+9); c.tech=clamp(c.tech-4); }},
    {id:'orders', n:'外贸订单激增', w:2, bias:()=>0,
      f:(G,c)=>{ c.treasury+=16; c.gdp*=1.03; }},
    {id:'anticorr', n:'官场反腐风暴', w:2, bias:()=>0,
      f:(G,c)=>{ c.corr=clamp(c.corr-12); c.legit=clamp(c.legit+6); }},
    {id:'coupneighbor', n:'邻国政变冲击波', w:2, bias:()=>0,
      f:(G,c)=>{ c.unrest=clamp(c.unrest+7); c.legit=clamp(c.legit-3); }},
    {id:'breakthrough', n:'本土科研取得突破', w:1, bias:()=>0,
      f:(G,c)=>{ c.tech=clamp(c.tech+12); }},
    {id:'infexpect', n:'通胀预期升温', w:2, bias:()=>0,
      f:(G,c)=>{ if(typeof G!=='undefined') G.inflation=(G.inflation||0)+3; c.treasury-=10; }},
    {id:'civilsoc', n:'民间社团蓬勃兴起', w:1, bias:()=>0,
      f:(G,c)=>{ c.open=clamp(c.open+6); if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'unity'); }}
  ];

  function step(G){
    if(!G || !G.countries) return;
    G.countries.forEach(function(c){
      if(!c.alive) return;
      if(Math.random() > 0.22) return;
      const pool = EVENTS.filter(e=>!e.elig || e.elig(G,c));
      if(!pool.length) return;
      let weights = pool.map(e=>e.w + (e.bias?e.bias(G,c):0));
      let tot = weights.reduce((s,w)=>s+w,0);
      let r = Math.random()*tot, chosen = pool[0];
      for(let i=0;i<pool.length;i++){ r -= weights[i]; if(r<=0){ chosen=pool[i]; break; } }
      chosen.f(G,c);
      if(typeof addLog==='function') addLog(G.year,'neutral','【大事件】'+c.name+'：'+chosen.n);
    });
  }

  return { EVENTS, step };
})();
if(typeof module!=='undefined' && module.exports) module.exports = REVENTS;
