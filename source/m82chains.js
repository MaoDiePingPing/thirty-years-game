/* ============================================================
   M82 多阶段事件链：罢工危机 / 超级地震 / 边境摩擦
   强制推进，玩家每年必须选择，不能跳过。
   ============================================================ */
const M82CHAINS = (function(){
  const clamp = (v,a,b)=>{ a=(a==null?-100:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };

  /* 每条链：stages[stage] = {text, options:[{label,next,act}]}；next 为 null 表示终局 */
  const DEF = {
    strike: {
      title:'工人罢工潮',
      stages:[
        { text:'工厂烟囱熄火，工人举着标语涌上街头，要求涨薪与面包。',
          options:[
            { label:'武力镇压', next:'strikeBlood', act:(G,c)=>{ c.unrest=clamp(c.unrest+10); c.legit=clamp(c.legit-5); } },
            { label:'放任自流', next:null, act:(G,c)=>{ c.split=true; c.alive=false; } }
          ]}
      ]
    },
    strikeBlood: {
      title:'流血冲突',
      stages:[
        { text:'军警与示威者在广场对峙，警棍落下的那一刻，局面再无回头路。',
          options:[
            { label:'继续强硬', next:null, act:(G,c)=>{ c.unrest=clamp(c.unrest+15); c.legit=clamp(c.legit-8); } },
            { label:'转头谈判', next:null, act:(G,c)=>{ c.legit=clamp(c.legit+4); c.unrest=clamp(c.unrest-6); } }
          ]}
      ]
    },
    quake: {
      title:'超级地震',
      stages:[
        { text:'深夜，大地裂开一道长缝，三座省会在摇晃中化为瓦砾。',
          options:[
            { label:'全力救援', next:null, act:(G,c)=>{ c.treasury-=40; c.legit=clamp(c.legit+10); c.unrest=clamp(c.unrest-5); if(typeof SPIRITS!=='undefined') SPIRITS.grant(c,'unity'); } },
            { label:'封锁消息', next:'quakeChern', act:(G,c)=>{ c.unrest=clamp(c.unrest+20); c.corr=clamp(c.corr+8); } }
          ]}
      ]
    },
    quakeChern: {
      title:'切尔诺贝利式危机',
      stages:[
        { text:'瞒报的裂缝终于被外界揭开，省级动乱如野火蔓延。',
          options:[
            { label:'公开追责', next:null, act:(G,c)=>{ c.legit=clamp(c.legit-10); c.unrest=clamp(c.unrest+8); } },
            { label:'继续捂住', next:null, act:(G,c)=>{ c.legit=clamp(c.legit-16); c.unrest=clamp(c.unrest+14); } }
          ]}
      ]
    },
    border: {
      title:'边境摩擦',
      stages:[
        { text:'对面大国在边境集结装甲纵队，电台里的措辞一天比一天硬。',
          options:[
            { label:'退让妥协', next:null, act:(G,c)=>{ c.globalPrestige=(c.globalPrestige||0)-20; } },
            { label:'增兵对峙', next:'borderHot', act:(G,c)=>{ G.tension=(G.tension||0)+15; } }
          ]}
      ]
    },
    borderHot: {
      title:'代理人局部热战',
      stages:[
        { text:'顾问建议扶植代理人，把战火挡在国境线之外。',
          options:[
            { label:'代理人开战', next:null, act:(G,c)=>{ c.mil=clamp(c.mil+8); c.treasury-=25; G.tension=(G.tension||0)+10; } },
            { label:'外交降温', next:null, act:(G,c)=>{ c.globalPrestige=(c.globalPrestige||0)-8; G.tension=Math.max(0,(G.tension||0)-8); } }
          ]}
      ]
    }
  };

  function active(G){ return G && G.chain82 && DEF[G.chain82.key]; }

  function trigger(G, key){
    if(G.chain82) return false;
    if(!DEF[key]) return false;
    G.chain82 = { key, stage:0 };
    return true;
  }

  function choose(G, idx){
    const cur = active(G);
    if(!cur) return {ok:false,msg:'无进行中的链'};
    const st = DEF[G.chain82.key].stages[G.chain82.stage];
    const opt = st.options[idx];
    if(!opt) return {ok:false,msg:'选项不存在'};
    const p = player();
    opt.act(G, p||G.countries[0]);
    if(opt.next){
      G.chain82.key = opt.next; G.chain82.stage = 0;
    } else {
      G.chain82 = null;
    }
    return {ok:true};
  }

  /* 年度自动触发：动乱>60 罢工；2020s 小概率地震；与大国交恶触发摩擦 */
  function step(G){
    if(!G || G.chain82) return;
    const p = player();
    if(!p || !p.alive) return;
    if((p.unrest||0) > 60){ trigger(G,'strike'); return; }
    if(G.year>=2020 && Math.random()<0.05){ trigger(G,'quake'); return; }
    if(!G.borderDone){
      const foe = G.countries.find(c=>c.alive && c.ai && c.id!==p.id && typeof DIPLO!=='undefined' && DIPLO.get(G,c.id,p.id)<-40);
      if(foe){ G.borderDone = true; trigger(G,'border'); }
    }
  }

  return { DEF, active, trigger, choose, step };
})();
if(typeof module!=='undefined' && module.exports) module.exports = M82CHAINS;
