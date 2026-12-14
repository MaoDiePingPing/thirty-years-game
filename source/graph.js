/* ============================================================
   M33 / M34 战略节点图（Strategic Node Graph）与图论战争
   —— 放弃物理国界。每个国家由 3-5 个战略节点构成，节点之间
      拓扑相连；只能打相邻的敌方节点；全包围则守军不战而降；
      补给度由国库决定，断供则攻势停滞。
   依赖全局：G / clamp / addLog（均守卫）；WAR（可选，读交战对）。
   ============================================================ */
const NODEGRAPH = (function(){

  var CL = (typeof clamp === 'function') ? clamp
        : function(v,a,b){ a=(a==null?0:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };
  var R  = function(a,b){ return a + Math.random()*(b-a); };

  /* 节点类型：位置在 0-100 的局部坐标系里，产出与守军强度写死 */
  var TYPES = {
    capital:    {n:'首都',     dx:50, dy:46, y:{ind:0,agr:0},  def:2, color:'#a8261b'},
    industrial: {n:'工业区',   dx:22, dy:28, y:{ind:6,agr:0},  def:1, color:'#2a4a6b'},
    agrarian:   {n:'农业区',   dx:78, dy:28, y:{ind:0,agr:6},  def:1, color:'#2c6b4a'},
    port:       {n:'港口',     dx:26, dy:72, y:{ind:2,agr:2},  def:1, color:'#8a6a1f'},
    fort:       {n:'边境要塞', dx:76, dy:74, y:{ind:0,agr:0},  def:3, color:'#6b5b3e'}
  };

  function find(G,id){ return G.countries.find(function(c){ return c.id===id; }); }

  /* ---------- 建图：一国的节点与内部连线 ---------- */
  function ensure(G, c){
    if(c.nodes && c.links) return;
    var set = ['capital','industrial','fort'];
    if(c.gdp >= 80) set.push('agrarian');
    if(c.gdp >= 150) set.push('port');
    c.nodes = set.map(function(t, i){
      var T = TYPES[t];
      return {key:t, type:t, owner:c.id, x:T.dx, y:T.dy,
              garrison: T.def*10, y:T.y, def:T.def, color:T.color};
    });
    var idx = {};
    c.nodes.forEach(function(n,i){ idx[n.key]=i; });
    c.links = [];
    function link(a,b){ if(idx[a]!=null && idx[b]!=null) c.links.push([idx[a],idx[b]]); }
    link('capital','industrial'); link('capital','agrarian');
    link('capital','fort');       link('capital','port');
    link('industrial','agrarian');
    c.supply = (c.supply==null)?1:c.supply;
  }

  /* 边境接壤：两国开战后，要塞对要塞拉一条前线边 */
  function linkFrontier(G, aId, bId){
    var A = find(G,aId), B = find(G,bId);
    if(!A || !B) return;
    ensure(G,A); ensure(G,B);
    G._frontier = G._frontier || [];
    if(G._frontier.some(function(f){ return f[0]===aId && f[2]===bId; })) return;
    G._frontier.push([aId,'fort',bId,'fort']);
  }

  /* 节点邻接判定：前线边（要塞对要塞），或该节点的内部邻居已被我拿下（战线推进） */
  function adjacent(G, attackerId, node, owner){
    if((G._frontier||[]).some(function(f){
      return f[0]===attackerId && f[2]===owner.id && f[1]===node.key;
    })) return true;
    return owner.links.some(function(l){
      var a = owner.nodes[l[0]], b = owner.nodes[l[1]];
      return (a.key===node.key && b.owner===attackerId) ||
             (b.key===node.key && a.owner===attackerId);
    });
  }

  /* ---------- M34 补给：国库在，补给满；国库空，逐年掉 ---------- */
  function stepSupply(G, c){
    if(c._clearVeilTurns > 0) c._clearVeilTurns--;
    if(c.treasury > 0){ c.supply = 1; c._cutoffCountdown = null; return; }
    c.supply = Math.max(0, (c.supply==null?1:c.supply) - 0.3);
    /* M37 情报迷雾：后路被切的坏消息延迟 2 回合才传到御前，玩家在不知情里陷死局 */
    if(c.supply <= 0.05){
      if(c._cutoffCountdown == null) c._cutoffCountdown = 2;
      else if(c._cutoffCountdown > 0) c._cutoffCountdown--;
    }
  }

  /* M37 情报迷雾：宠臣/权臣在朝且无特务机构、无直臣，战时报告被美化。
     M38 遣使劳军：_clearVeilTurns>0 期间御前见真章，逐年递减。 */
  function intelVeiled(c){
    if(c._clearVeilTurns > 0) return false;
    if(c.secretPolice) return false;
    if(c.court && c.court.loyal >= 1) return false;
    return !!(c.court && (c.court.favoured >= 1 || c.court.powerful >= 1));
  }
  function clearVeil(c){ c._clearVeilTurns = 2; }
  function supplyAlert(c){ return !(c._cutoffCountdown > 0); }

  /* 战时报告：蒙蔽时夸大自家、压低敌方、补给报满；见真章才给实数 */
  function warReport(G, me, foe){
    const veil = intelVeiled(me);
    const real = {myMil: me.mil, foeMil: foe ? foe.mil : 0,
                  supply: (me.supply==null?1:me.supply), veil:false};
    if(!veil) return real;
    return {myMil: Math.round(me.mil*1.3),
            foeMil: Math.round((foe?foe.mil:0)*0.6),
            supply: 1, veil:true};
  }

  /* ---------- M34 攻击相邻敌方节点 ---------- */
  function attackNode(G, attackerId, nodeKey){
    var A = find(G,attackerId);
    if(!A || !A.alive) return {ok:false, msg:'国家已崩溃'};
    ensure(G,A);
    // 跨国找目标节点：敌方手里的节点
    var target=null, owner=null;
    G.countries.forEach(function(c){
      if(!c.alive || c.id===attackerId) return;
      ensure(G,c);
      var n = c.nodes.find(function(x){ return x.key===nodeKey && x.owner!==attackerId; });
      if(n){ target=n; owner=c; }
    });
    if(!target) return {ok:false, msg:'目标节点不在敌军手里'};

    if(!adjacent(G, attackerId, target, owner))
      return {ok:false, msg:'不相邻：部队只能攻打接壤的节点，隔着省打不进去'};

    A.supply = (A.supply==null)?1:A.supply;
    if(A.supply <= 0.05){
      /* M37 蒙蔽期：系统不直说补给线已断，只给含糊战况 */
      if(intelVeiled(A) && !supplyAlert(A))
        return {ok:false, msg:'攻势莫名受阻，前方消息含糊，补给线似乎还撑得住'};
      return {ok:false, msg:'补给断绝，前线攻势停滞，部队守得住、推不动'};
    }

    // 战力 = 军力/3 × 补给度 × 扰动；守军 = 节点要塞强度×10 + 驻军国军力/4
    var power = (A.mil/3) * A.supply * R(0.85,1.15);
    var defense = target.def*10 + owner.mil/4;
    if(power <= defense)
      return {ok:false, msg:'强攻受挫：守军 '+Math.round(defense)+' 对攻势 '+Math.round(power)+'，退回原阵地'};

    // 拿下：换主人，抽走一半产出
    target.owner = attackerId;
    target.garrison = 0;
    A.ind   = CL(A.ind   + target.y.ind*0.5, 0, 100);
    A.agr   = CL(A.agr   + target.y.agr*0.5, 0, 100);
    owner.ind = CL(owner.ind - target.y.ind*0.5, 0, 100);
    owner.agr = CL(owner.agr - target.y.agr*0.5, 0, 100);
    if(typeof addLog==='function') addLog(G.year,'good', A.name+' 攻占 '+owner.name+' 的「'+TYPES[target.type].n+'」，缴获部分产出。');

    encircle(G, attackerId, owner);
    return {ok:true, msg:'攻占「'+TYPES[target.type].n+'」，节点易主'};
  }

  /* 包围：敌方某个节点的全部相邻节点都已归我 → 守军投降，不战而取 */
  function encircle(G, attackerId, defender){
    ensure(G,defender);
    defender.nodes.forEach(function(n){
      if(n.owner===attackerId) return;
      var selfIdx = defender.nodes.indexOf(n);
      var neighbors = [];
      defender.links.forEach(function(l){
        if(l[0]===selfIdx) neighbors.push(defender.nodes[l[1]].key);
        else if(l[1]===selfIdx) neighbors.push(defender.nodes[l[0]].key);
      });
      // 要塞的另一条边是前线：我方打过要塞，这条边才算被切断
      if(n.type==='fort') neighbors.push('frontier');
      var cut = neighbors.every(function(k){
        if(k==='frontier') return (G._frontier||[]).some(function(f){
          return f[0]===attackerId && f[2]===defender.id;
        });
        var nb = defender.nodes.find(function(x){ return x.key===k; });
        return nb && nb.owner===attackerId;
      });
      if(cut){
        n.owner = attackerId; n.garrison = 0;
        if(typeof addLog==='function') addLog(G.year,'good',
          '「'+TYPES[n.type].n+'」被完全包围，守军不战而降。');
      }
    });
  }

  /* ---------- 渲染：固定环布的小节点图（M38 治圆球病）
     我方居中一簇，交战要塞环伺右侧；只画我方节点 + 接壤敌国要塞，≤10 个；
     内部边深色实线，前线边红色虚线；数字与产出收进悬浮说明，不挤在球上。 */
  var LAYOUT = {
    capital:    {x:120, y:88},
    industrial: {x:76,  y:60},
    agrarian:   {x:164, y:60},
    port:       {x:92,  y:128},
    fort:       {x:150, y:126}
  };
  var FOE_SLOTS = [{x:202,y:48},{x:206,y:88},{x:202,y:128}];

  function renderGraph(svg, G, playerId, onPick){
    var A = find(G,playerId);
    if(!A) return;
    ensure(G,A);
    var veil = intelVeiled(A);
    svg.setAttribute('viewBox','0 0 240 170');
    var out = [];

    /* 我方内部边：固定坐标，实线 */
    A.links.forEach(function(l){
      var a=A.nodes[l[0]], b=A.nodes[l[1]];
      var pa=LAYOUT[a.key], pb=LAYOUT[b.key];
      if(!pa || !pb) return;
      out.push('<line x1="'+pa.x+'" y1="'+pa.y+'" x2="'+pb.x+'" y2="'+pb.y+
        '" stroke="#8a7a5a" stroke-width="1.4"/>');
    });

    /* 前线要塞：只画交战对象，最多 3 个环布右侧 */
    var foes = [];
    (G._frontier||[]).forEach(function(f){
      if(f[0]!==playerId || foes.length>=3) return;
      var B = find(G,f[2]); if(!B || !B.alive) return;
      ensure(G,B);
      var fn = B.nodes.find(function(n){ return n.key==='fort'; });
      if(fn) foes.push({B:B, fn:fn});
    });
    foes.forEach(function(o, i){
      var slot = FOE_SLOTS[i];
      var pa = LAYOUT.fort;
      out.push('<line x1="'+pa.x+'" y1="'+pa.y+'" x2="'+slot.x+'" y2="'+slot.y+
        '" stroke="var(--red)" stroke-width="1.4" stroke-dasharray="5 3"/>');
      /* M38 迷雾闭环：蒙蔽时要塞守军与驻军国军力一并压给，见真章才露实数 */
      var realGar = Math.round(o.fn.def*10 + o.B.mil/4);
      var showGar = veil ? Math.round(realGar*0.6) : realGar;
      var showMil = veil ? Math.round(o.B.mil*0.6) : Math.round(o.B.mil);
      out.push('<circle cx="'+slot.x+'" cy="'+slot.y+'" r="11" fill="var(--paper3)" '+
        'stroke="var(--red)" stroke-width="1.6" data-key="fort" data-owner="'+o.B.id+'"/>'+
        '<title>'+o.B.name+' 边境要塞｜守军约 '+showGar+'｜对方报称军力 '+showMil+
        (veil?'（情报可疑）':'')+'｜点击进攻</title>'+
        '<text x="'+slot.x+'" y="'+(slot.y+24)+'" text-anchor="middle" font-size="8" '+
        'fill="var(--red)">'+o.B.name+'要塞</text>');
    });

    /* 我方节点：r=12，标签放球外，产出与守军进悬浮说明 */
    A.nodes.forEach(function(n){
      var t = TYPES[n.type];
      var pos = LAYOUT[n.key] || {x:120,y:88};
      var owned = n.owner===playerId;
      out.push('<circle cx="'+pos.x+'" cy="'+pos.y+'" r="12" fill="'+(owned?n.color:'var(--paper3)')+
        '" stroke="var(--ink)" stroke-width="1.2" data-key="'+n.key+'" data-owner="'+n.owner+'"/>'+
        '<title>'+t.n+'｜产出 工'+n.y.ind+' 农'+n.y.agr+'｜守军 '+Math.round(n.garrison)+'</title>'+
        '<text x="'+pos.x+'" y="'+(pos.y+26)+'" text-anchor="middle" font-size="8" fill="var(--ink)">'+t.n+'</text>');
    });

    svg.innerHTML = out.join('');
    if(onPick){
      svg.querySelectorAll('circle').forEach(function(c){
        c.style.cursor='pointer';
        c.addEventListener('click', function(){ onPick(c.dataset.key, c.dataset.owner, c); });
      });
    }
  }

  /* ---------- M61 地块重点建设：花国库+PC 升级本节点工业产出与守军 ---------- */
  function improve(G, c, key){
    ensure(G, c);
    const n = c.nodes.find(function(x){ return x.key===key; });
    if(!n) return {ok:false, msg:'地块不存在'};
    /* M68 工业奇迹：建设成本减半；M69 通胀涨价 */
    let costT = (typeof TRAITS!=='undefined') ? TRAITS.buildCost(c) : 12;
    let costPC = (typeof TRAITS!=='undefined') ? TRAITS.buildPC(c) : 2;
    if(typeof TRAITS!=='undefined'){ costT = TRAITS.priceScale(G, costT); costPC = TRAITS.priceScale(G, costPC); }
    if((c.treasury||0) < costT) return {ok:false, msg:'国库不足（需'+costT+'）'};
    if((c.politicalCapital||0) < costPC) return {ok:false, msg:'政治资本不足（需'+costPC+'）'};
    c.treasury -= costT; c.politicalCapital -= costPC;
    n.y.ind = (n.y.ind||0) + 3;
    n.garrison += 10;
    return {ok:true, msg:n.type+' 重点建设完成：工业产出 +3，守军 +10'};
  }

  /* ---------- M61 精准打击：交战中掠夺/摧毁敌方高产出地块 ---------- */
  function raidNode(G, a, b, key){
    ensure(G, a); ensure(G, b);
    const n = b.nodes.find(function(x){ return x.key===key; });
    if(!n) return {ok:false, msg:'目标地块不存在'};
    const loot = Math.min(10, Math.floor((b.treasury||0)/3));
    b.treasury -= loot; a.treasury += loot;
    n.y.ind = Math.max(0, (n.y.ind||0) - 2);
    n.garrison = Math.max(0, n.garrison - 20);
    return {ok:true, msg:'突袭 '+n.type+'：掠夺国库 '+loot+'，产出 −2，守军 −20'};
  }

  return {ensure:ensure, linkFrontier:linkFrontier, attackNode:attackNode,
          stepSupply:stepSupply, renderGraph:renderGraph, adjacent:adjacent, encircle:encircle,
          intelVeiled:intelVeiled, supplyAlert:supplyAlert, warReport:warReport,
          clearVeil:clearVeil, improve:improve, raidNode:raidNode};
})();
