/* ============================================================
   M87 分类账（Ledger）：P 社全知视角
   国家排名 / 节点清单 / 国际组织 / 本局统计，紧凑网格表格。
   另挂一个零文件的 Web Audio 轻击声 SFX.click()。
   ============================================================ */
const LEDGER = (function(){
  var TAB = 'rank', SORT = 'gdp', DIR = 1;

  function num(v){ return Math.round(Number(v) || 0); }

  /* ---- 国家排名行：GDP / 军力 / 科技 / 工业 / 人口 ---- */
  function rankRows(G){
    return G.countries.filter(c => c.alive).map(function(c){
      return { id:c.id, name:c.name, gdp:num(c.gdp), mil:num(c.mil), tech:num(c.tech), ind:num(c.ind), pop:num(c.pop) };
    }).sort(function(a,b){ return (b[SORT]-a[SORT])*DIR; });
  }

  /* ---- 节点清单：首都 / 工业 / 农业 / 港口 / 要塞，归属与占领 ---- */
  function nodeRows(G){
    var rows = [];
    if(typeof NODEGRAPH === 'undefined') return rows;
    G.countries.forEach(function(c){
      if(!c.alive) return;
      NODEGRAPH.ensure(G, c);
      (c.nodes||[]).forEach(function(n){
        var owner = n.owner && n.owner !== c.id
          ? (G.countries.find(o => o.id === n.owner)||{name:n.owner}).name
          : c.name;
        rows.push({ country:c.name, type:n.type, owner:owner, captured: n.owner && n.owner !== c.id });
      });
    });
    return rows;
  }

  /* ---- 国际组织：联合国席位 / 禁运名单 / 主导派系 ---- */
  function orgRows(G){
    var rows = [];
    rows.push({ k:'本国联合国席位', v: (G.unMember === false ? '已被逐出' : '在册') });
    if(G.embargo){
      Object.keys(G.embargo).forEach(function(tid){
        var t = G.countries.find(o => o.id === tid);
        rows.push({ k:'禁运对象', v:(t?t.name:tid) + (G.embargo[tid].allied?'（阵营连坐）':'（单边）') });
      });
    }
    if(typeof IG !== 'undefined' && IG.dominant){
      G.countries.filter(c=>c.alive && c.factions).slice(0,12).forEach(function(c){
        rows.push({ k:c.name+' 主导派系', v:IG.dominant(c).name });
      });
    }
    return rows;
  }

  /* ---- 本局统计：当前读数 + 已解锁成就 ---- */
  function statRows(G){
    var rows = [
      { k:'当前通胀', v: num(G.inflation) + '%' },
      { k:'国库', v: num((G.countries[0]||{}).treasury) },
      { k:'本国军力', v: num((G.countries[0]||{}).mil) },
      { k:'本国 GDP', v: num((G.countries[0]||{}).gdp) },
      { k:'紧张度', v: num(G.tension) }
    ];
    if(typeof ACH !== 'undefined' && ACH.unlocked){
      ACH.unlocked().forEach(function(a){ rows.push({ k:'成就', v: a }); });
    }
    return rows;
  }

  function th(key, label){
    var arrow = SORT===key ? (DIR<0?'▼':'▲') : '';
    return '<th data-sort="'+key+'">'+label+' '+arrow+'</th>';
  }

  function render(G){
    if(typeof document === 'undefined') return;
    var body = document.getElementById('ledgerBody');
    if(!body) return;
    var tabs = [['rank','国家排名'],['node','节点清单'],['org','国际组织'],['stat','本局统计']];
    var html = '<div class="led-tabs">' + tabs.map(function(t){
      return '<button class="led-tab'+(TAB===t[0]?' on':'')+'" data-tab="'+t[0]+'">'+t[1]+'</button>';
    }).join('') + '</div>';

    if(TAB==='rank'){
      var rows = rankRows(G);
      html += '<table class="led"><thead><tr>'+th('gdp','GDP')+th('mil','军力')+th('tech','科技')+th('ind','工业')+th('pop','人口')+'<th>国家</th></tr></thead><tbody>';
      rows.forEach(function(r){
        var me = r.id === G.countries[0].id;
        html += '<tr class="'+(me?'me':'')+'"><td>'+r.gdp+'</td><td>'+r.mil+'</td><td>'+r.tech+'</td><td>'+r.ind+'</td><td>'+r.pop+'</td><td>'+r.name+'</td></tr>';
      });
      html += '</tbody></table>';
    } else if(TAB==='node'){
      var nr = nodeRows(G);
      html += '<table class="led"><thead><tr><th>国家</th><th>节点</th><th>归属</th></tr></thead><tbody>';
      nr.forEach(function(r){
        var lab = {capital:'首都',industrial:'工业区',agrarian:'农业区',port:'港口',fort:'边境要塞'}[r.type]||r.type;
        html += '<tr class="'+(r.captured?'dead':'')+'"><td>'+r.country+'</td><td>'+lab+'</td><td>'+r.owner+'</td></tr>';
      });
      html += '</tbody></table>';
    } else if(TAB==='org'){
      html += '<table class="led"><thead><tr><th>项</th><th>值</th></tr></thead><tbody>';
      orgRows(G).forEach(function(r){ html += '<tr><td>'+r.k+'</td><td>'+r.v+'</td></tr>'; });
      html += '</tbody></table>';
    } else {
      html += '<table class="led"><thead><tr><th>项</th><th>值</th></tr></thead><tbody>';
      statRows(G).forEach(function(r){ html += '<tr><td>'+r.k+'</td><td>'+r.v+'</td></tr>'; });
      html += '</tbody></table>';
    }
    body.innerHTML = html;

    body.querySelectorAll('[data-sort]').forEach(function(h){
      h.onclick = function(){
        var k = h.getAttribute('data-sort');
        if(SORT===k) DIR = -DIR; else { SORT=k; DIR=1; }
        render(G);
      };
    });
    body.querySelectorAll('[data-tab]').forEach(function(b){
      b.onclick = function(){ TAB = b.getAttribute('data-tab'); render(G); };
    });
  }

  function open(G){
    render(G);
    var m = document.getElementById('ledgerModal');
    if(m) m.classList.add('on');
  }
  function close(){
    var m = document.getElementById('ledgerModal');
    if(m) m.classList.remove('on');
  }

  /* ---- M87 轻击声：50ms 短促机械咔哒，零音频文件 ---- */
  var _ac = null;
  function click(){
    if(typeof window === 'undefined') return;
    try{
      _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
      if(_ac.state === 'suspended') _ac.resume();
      var o = _ac.createOscillator(), g = _ac.createGain();
      o.type = 'square'; o.frequency.value = 1600;
      g.gain.setValueAtTime(0.025, _ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0008, _ac.currentTime + 0.05);
      o.connect(g); g.connect(_ac.destination);
      o.start(); o.stop(_ac.currentTime + 0.06);
    }catch(e){}
  }
  if(typeof window !== 'undefined') window.SFX = { click: click };

  return { open:open, close:close, rankRows:rankRows, nodeRows:nodeRows, orgRows:orgRows, statRows:statRows };
})();

/* ============================================================
   M88 统帅部兵棋面板 ATTACK：点自家兵力牌出兵 / 换战术
   ============================================================ */
const ATTACK = (function(){
  function open(G, playerId){
    var body = document.getElementById('attackBody');
    var title = document.getElementById('atkTitle');
    if(!body || !title) return;
    /* 只有「我自己」在打才算交战；原先看的是全世界有没有战争，
       别国互殴也会把面板切成换打法 */
    var atWar = !!(G.war && Object.keys(G.war).some(function(k){
      var w = G.war[k]; return w && (w.a === playerId || w.b === playerId);
    }));
    title.textContent = atWar ? '换打法（正在交战）' : '选择开战目标';
    var rows = '';
    if(atWar){
      rows = '<div style="font-family:var(--mono);font-size:10px;color:var(--ink3);margin:4px 0">打法（每年可换）</div>'
        + Object.keys(WAR.TACTICS).map(function(t){
        var tc = WAR.TACTICS[t];
        return '<button class="act" data-tactic="'+t+'"><span class="n">'+tc.name+'</span><span class="e">'+tc.desc+'</span></button>';
      }).join('');
      var PHASES = {advance:'推进', hold:'固守', flank:'包抄', retreat:'撤退'};
      rows += '<div style="font-family:var(--mono);font-size:10px;color:var(--ink3);margin:8px 0 4px">年度阶段指令（明年生效）</div>'
        + Object.keys(PHASES).map(function(ph){
          var desc = {advance:'全线前压，战线+10，军力−3', hold:'据守防线，战线−4，稳定+1', flank:'侧翼包抄，战线+6，敌军军力−2', retreat:'交替撤退，战线−14，工业−2'}[ph];
          return '<button class="act" data-phase="'+ph+'"><span class="n">'+PHASES[ph]+'</span><span class="e">'+desc+'</span></button>';
        }).join('');
    } else {
      /* 开局没有任何国家关系 ≤ −40，整屏都是 disabled 按钮，等于点开一片死灰。
         能打的排前面，打不了的折进 details，并说清解锁条件。 */
      var okCells = '', noCells = '';
      G.countries.forEach(function(c){
        if(!c.alive || c.id === playerId) return;
        if(typeof DIPLO !== 'undefined' && DIPLO.atWar(G, playerId, c.id)) return;
        var chk = WAR.canDeclare(G, playerId, c.id, {});
        var btn = '<button class="act" data-target="'+c.id+'" '+(chk.ok?'':'disabled')+'>' +
          '<span class="n">'+c.name+' · 军力 '+Math.round(c.mil||0)+'</span>' +
          '<span class="e">'+(chk.ok?'可宣战':chk.why)+'</span></button>';
        if(chk.ok) okCells += btn; else noCells += btn;
      });
      var grid = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;padding-right:4px';
      if(okCells){
        rows = '<div style="'+grid+'">'+okCells+'</div>';
      } else {
        rows = '<div style="font-family:var(--mono);font-size:10.5px;color:var(--ink3);line-height:1.7;margin:2px 0 6px">'
          + '眼下没有能直接宣战的对象。宣战门槛是关系 ≤ −40，开局各国都是 −10 上下。<br>'
          + '先去「外交」施压、制裁、拉拢邻国，把关系压下去，这里才会亮。</div>';
      }
      if(noCells){
        rows += '<details style="margin-top:8px"><summary style="cursor:pointer;font-family:var(--mono);font-size:10px;color:var(--ink3)">'
          + '关系不够敌对的国家 · '+(noCells.split('data-target').length - 1)+' 个（点开看门槛）</summary>'
          + '<div style="'+grid+';margin-top:6px;opacity:.75">'+noCells+'</div></details>';
      }
    }
    body.innerHTML = rows;
    body.querySelectorAll('[data-target]').forEach(function(b){
      b.onclick = function(){
        var tid = b.getAttribute('data-target');
        var r = WAR.declare(G, playerId, tid, 'border');
        toast(r.msg, !r.ok);
        if(r.ok){
          var foe = G.countries.find(x=>x.id===tid) || {name:'?'};
          NOTIF.push(G, {icon:'⚔', label:'向 '+foe.name+' 宣战', action:function(){}});
          if(typeof window!=='undefined' && window.TIMER) window.TIMER.pause();
          renderAll(); close();
        }
      };
    });
    body.querySelectorAll('[data-tactic]').forEach(function(b){
      b.onclick = function(){
        var r = WAR.setTactic(G, playerId, b.getAttribute('data-tactic'));
        toast(r.msg, !r.ok); renderAll();
      };
    });
    body.querySelectorAll('[data-phase]').forEach(function(b){
      b.onclick = function(){
        var ph = b.getAttribute('data-phase');
        var wk = Object.keys(G.war||{}).find(function(k){ var w=G.war[k]; return w.a===playerId || w.b===playerId; });
        if(!wk){ toast('当前没有战事', true); return; }
        G.war[wk].phase = ph;
        var nm = {advance:'推进',hold:'固守',flank:'包抄',retreat:'撤退'}[ph];
        toast('阶段指令已下达：'+nm+'（明年生效）', false);
        if(typeof NOTIF !== 'undefined') NOTIF.push(G, {icon:'📯', label:'阶段指令：'+nm, action:function(){}});
        renderAll();
      };
    });
    var m = document.getElementById('attackModal');
    if(m) m.classList.add('on');
  }
  function close(){
    var m = document.getElementById('attackModal');
    if(m) m.classList.remove('on');
  }
  return { open:open, close:close };
})();
if(typeof window !== 'undefined') window.ATTACK = ATTACK;

/* ============================================================
   M88 右侧通知图标流 NOTIF：事件入列，点图标消暗跳转，>8 折 +N
   ============================================================ */
const NOTIF = (function(){
  var list = [];
  function push(G, n){
    n = n || {};
    n.id = Date.now() + '' + list.length;
    n.read = false;
    n.icon = n.icon || '🔔';
    n.label = n.label || '';
    list.unshift(n);
    if(list.length > 24) list.pop();
    render();
    return n;
  }
  function render(){
    if(typeof document === 'undefined' || !document.getElementById) return;
    var rail = document.getElementById('notifRail');
    if(!rail) return;
    var show = list.slice(0, 8);
    var html = show.map(function(n){
      return '<div class="nr'+(n.read?' read':'')+'" data-n="'+n.id+'" title="'+(n.label||'')+'">'+n.icon+'</div>';
    }).join('');
    if(list.length > 8) html += '<div class="nr nr-more">+'+(list.length-8)+'</div>';
    rail.innerHTML = html;
    /* 固定右侧的通知流会盖住右栏，给它让出 46px，收完自动还回去 */
    var mn = document.querySelector('main');
    /* 窄屏 CSS 已经把通知流隐藏了，别再白让 46px 边距 */
    var wide = (typeof window !== 'undefined') && window.innerWidth > 900;
    if(mn) mn.style.paddingRight = (list.length && wide) ? '46px' : '';
    rail.querySelectorAll('[data-n]').forEach(function(el){
      el.onclick = function(){
        var n = list.find(x=>x.id === el.getAttribute('data-n'));
        if(n){ n.read = true; if(n.action) n.action(); }
        render();
      };
    });
  }
  function clear(){ list = []; render(); }
  return { push:push, render:render, clear:clear, list:function(){ return list; } };
})();
if(typeof window !== 'undefined') window.NOTIF = NOTIF;
