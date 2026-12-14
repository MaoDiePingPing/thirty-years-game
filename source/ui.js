/* ============================================================
   三十年 · 界面层
   ============================================================ */

const $ = s => document.querySelector(s);
const $$ = s => Array.prototype.slice.call(document.querySelectorAll(s));

/* ---------- 小工具 ---------- */
function toast(msg, bad){
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast on' + (bad ? ' bad' : '');
  clearTimeout(t._h);
  t._h = setTimeout(()=>{ t.className = 'toast'; }, 2200);
}

function fmt(n, d){
  d = d === undefined ? 1 : d;
  return Number(n).toFixed(d);
}

function barColor(v, invert){
  // invert=true 表示数值越低越危险
  const good = invert ? v > 60 : v < 40;
  const bad  = invert ? v < 35 : v > 65;
  if(bad)  return 'var(--red)';
  if(good) return 'var(--green)';
  return 'var(--gold)';
}

/* ---------- 顶栏 ---------- */
/* M80 HUD 脏值渲染：只有数值变了才写 DOM */
function setText(id, v){
  const el = document.getElementById(id);
  if(!el) return;
  G._ui = G._ui || {};
  if(G._ui[id] === v) return;
  G._ui[id] = v; el.textContent = v;
}
function renderHeader(){
  const p = player();
  setText('hYear', G.year + (G.sandbox ? ' ◆沙盒' : ''));
  // M24：顶栏国库只改渲染层，maskRate>0 时显示虚胖数字，结算与支出仍读真值
  setText('hTreas', fmt(p.maskRate ? p.treasury/(1-p.maskRate) : p.treasury, 0));
  $('#hTreas').setAttribute('data-tip','国库');
  setText('hAp', G.ap + ' / ' + G.maxAp);
  $('#hAp').setAttribute('data-tip','行动点');
  setText('hAlive', G.countries.filter(c=>c.alive).length + ' / ' + G.countries.length);
  $('#hAlive').setAttribute('data-tip','存续');
  setText('wYear', G.sandbox ? '第 ' + (G.turn+1) + ' 年 · 沙盒无限推进' : '第 ' + (G.turn+1) + ' 年 / 共 ' + TOTAL_YEARS + ' 年');
  setText('logYear', G.year);
  // 换壳=输：被并购后顶栏挂红横幅，玩家一眼看到自己已经输了
  const db = $('#defeatBanner');
  if(db){
    if(p.defeated && p.takeover){
      const labels = {
        suzerain: '受制于' + (p.suzerainName || '外部势力') + ' · 附庸政权（岁币上缴，自主行动被锁）',
        warlord: '军阀割据 · 联合政府（中央岁入被截留，政令不出都门）',
        figurehead: '傀儡政府 · 靠发钱维持（发不出钱即二次崩盘）'
      };
      db.hidden = false;
      db.textContent = '⚠ 你已经输了：' + (labels[p.takeover] || p.takeover);
    } else {
      db.hidden = true;
    }
  }
}

/* ---------- 本国面板 ---------- */
function renderSelf(){
  const p = player();
  $('#pName').textContent = p.name;
  $('#pRegime').textContent = regimeLabel(p.regime) + (p.defeated ? ' · 已被并购' : (p.alive ? '' : ' · 已崩溃'));

  const rows = [
    ['人口', p.pop, 100, false, fmt(p.pop,0)+'M'],
    ['GDP',  p.gdp, 300, false, fmt(p.gdp,0)],
    ['工业', p.ind, 100, false, fmt(p.ind,0)],
    ['农业', p.agr, 100, false, fmt(p.agr,0)],
    ['科技', p.tech,100, false, fmt(p.tech,0)],
    ['军力', p.mil, 100, false, fmt(p.mil,0)],
    ['稳定', p.stab,100, false, fmt(p.stab,0)],
    ['合法', p.legit,100,false, fmt(p.legit,0)],
    ['腐败', p.corr,100, true,  fmt(p.corr,0)],
    ['开放', p.open,100, false, fmt(p.open,0)],
    ['动乱', p.unrest,100,true, fmt(p.unrest,0)],
    ['债务', p.debt, 300, true,  fmt(p.debt,0)]
  ];

  /* M79 乘区数值白话 Tooltip：悬停说清扣多少、离阈值差几点 */
  function tipFor(name, pp){
    if(name==='动乱') return '当前动乱 '+Math.round(pp.unrest)+'，超过60触发平民暴动，还差 '+(Math.max(0,Math.round(60-pp.unrest)))+' 点；越高越容易被政变。';
    if(name==='稳定') return '社会稳定，低于40民生吃紧，低于30坏消息扎堆。';
    if(name==='腐败') return '越高税收漏得越多，工业效率被拖垮。';
    if(name==='开放') return '越高外贸与技术溢出越多，但社会管控越松。';
    if(name==='债务') return '年息5%滚存，超过GDP1.5倍主权信用崩盘。';
    if(name==='合法') return '政权正统性，低于25且动乱高即濒临解体。';
    if(name==='GDP') return '经济体量，决定每年税收与行动成本。';
    return name;
  }
  const rowsHtml = rows.map(function(r){
    const pct = Math.max(2, Math.min(100, (r[1]/r[2])*100));
    const col = barColor(r[1]/(r[2]/100), r[3]);
    return '<div class="metric"><span class="k" data-tip="'+tipFor(r[0],p)+'">'+r[0]+'</span>'+
      '<span class="t"><i style="width:'+pct+'%;background:'+col+'"></i></span>'+
      '<span class="v">'+r[4]+'</span></div>';
  }).join('');

  /* M24 暗账：maskRate>0 时账面虚胖，实际真值另列；结算永远读真值 */
  const mask = p.maskRate||0;
  let govHtml = '';
  if(mask > 0){
    const bookTreas = p.treasury/(1-mask);
    govHtml += '<div class="metric"><span class="k">账面国库</span>'+
      '<span class="v" style="color:var(--gold)">'+fmt(bookTreas,0)+'</span></div>'+
      '<div class="metric"><span class="k">实际国库</span>'+
      '<span class="v">'+fmt(p.treasury,0)+'</span></div>';
  }

  /* 四道门仪表盘：财政 / 军队 / 官僚 / 信息，只渲染不改结算 */
  const gates = [
    ['财政门', p.treasury, Math.max(60, p.gdp*1.2), false],
    ['军队门', p.armyLoyal||0, 100, false],
    ['官僚门', 100-(p.bureaucraticApathy||0), 100, false],
    ['信息门', 100-mask*100, 100, false]
  ];
  govHtml += '<div class="metric" style="margin-top:6px;border-top:1px solid var(--ink);padding-top:6px"><span class="k">四道门</span></div>';
  gates.forEach(function(g){
    const pct = Math.max(2, Math.min(100, g[1]/g[2]*100));
    govHtml += '<div class="metric"><span class="k" data-tip="'+g[0]+'">'+g[0]+'</span>'+
      '<span class="t"><i style="width:'+pct+'%;background:'+barColor(g[1]/(g[2]/100), g[3])+'"></i></span>'+
      '<span class="v">'+fmt(g[1],0)+'</span></div>';
  });

  /* M31 现实模式：政治资本 + 五年计划进度条 */
  if(G.realistic){
    govHtml += '<div class="metric" style="margin-top:6px;border-top:1px solid var(--ink);padding-top:6px"><span class="k">现实模式</span></div>';
    govHtml += '<div class="metric"><span class="k" data-tip="政治资本">政治资本</span><span class="v">'+fmt(p.politicalCapital||0,0)+'</span></div>';
    if(p.plan){
      const pc = Math.round(p.plan.done/p.plan.need*100);
      govHtml += '<div class="metric"><span class="k" data-tip="五年计划">五年计划</span>'+
        '<span class="t"><i style="width:'+pc+'%;background:var(--gold)"></i></span>'+
        '<span class="v">'+p.plan.done+'/'+p.plan.need+'</span></div>';
    }
    if(p.secretPolice) govHtml += '<div class="metric"><span class="k" data-tip="特务机构">特务机构</span><span class="v" style="color:var(--gold)">已设</span></div>';
  }
  if(typeof ERA !== 'undefined') govHtml += '<div class="metric"><span class="k" data-tip="时代演进">时代</span><span class="v">'+ERA.NAMES[ERA.ofYear(G.year)]+'</span></div>';

  /* M80 内阁自动代政开关 */
  govHtml += '<div class="metric" style="margin-top:6px;border-top:1px solid var(--ink);padding-top:6px"><span class="k">自动代政</span></div>';
  govHtml += '<div style="font-size:11.5px;line-height:2.2">' +
    '<span class="mchip'+(G.autoFund?' on':'')+'" data-act="autoFund" style="cursor:pointer;padding:2px 8px;border:1px solid var(--line);border-radius:10px;margin-right:6px">国策自动拨款</span>' +
    '<span class="mchip'+(G.autoDiplo?' on':'')+'" data-act="autoDiplo" style="cursor:pointer;padding:2px 8px;border:1px solid var(--line);border-radius:10px;margin-right:6px">使馆自动签约</span>' +
    (G.regent ? '<span data-act="reclaim" style="cursor:pointer;padding:2px 8px;border:1px solid var(--gold);border-radius:10px;color:var(--gold)">◆委任统治中 · 点此收回权力</span>' : '') +
    '</div>';
  /* M81 国家精神列表 + 消弭决议 */
  if(typeof SPIRITS!=='undefined'){
    govHtml += '<div class="metric" style="margin-top:6px;border-top:1px solid var(--ink);padding-top:6px"><span class="k">国家精神</span></div>';
    SPIRITS.list(p).forEach(function(s){
      var col = s.tone==='good'?'var(--green)':(s.tone==='bad'?'var(--red)':'var(--gold,#d4af37)');
      govHtml += '<div style="font-size:11.5px;line-height:1.9;color:var(--ink2)"><span style="color:'+col+'">● '+s.n+'</span>  '+s.desc + (s.tone==='bad'?' <span data-wash="'+s.id+'" style="cursor:pointer;color:var(--gold);text-decoration:underline">消弭(50PC)</span>':'') + '</div>';
    });
  }
  govHtml += renderDecisions();
  $('#selfBody').innerHTML = rowsHtml + govHtml;
}

/* ---------- M53 内阁大臣面板：四位重臣的派系、忠诚度与忠奸 ---------- */
function renderCabinet(){
  const panel = document.getElementById('cabinetPanel');
  const body = document.getElementById('cabinetBody');
  if(!panel || !body || typeof CABINET === 'undefined') return;
  const p = player();
  const list = CABINET.list(p);
  if(!list.length) return;
  let sum = 0;
  const rows = list.map(function(m, i){
    sum += m.loyalty;
    const tr = CABINET.traitOf(m.loyalty);
    const trCol = tr==='忠臣' ? 'var(--green)' : (tr==='墙头草' ? 'var(--red)' : 'var(--gold)');
    const w = Math.max(4, Math.min(100, m.loyalty));
    return '<div style="padding:4px 0;border-bottom:1px solid var(--line)">'+
      '<div style="display:flex;justify-content:space-between;font-size:12px">'+
        '<b>'+m.post+' · '+m.name+'</b>'+
        '<span style="color:'+trCol+';font-size:10.5px">'+tr+'</span></div>'+
      '<div style="font-size:10px;color:var(--ink2);margin:2px 0">'+m.duty+'｜派系 '+m.faction+'｜召见可得：'+(m.resTxt||'忠心')+'</div>'+
      '<div style="height:5px;background:var(--paper3);border-radius:3px;margin:3px 0"><i style="display:block;height:5px;width:'+w+'%;background:'+trCol+';border-radius:3px"></i></div>'+
      '<div style="display:flex;justify-content:space-between;font-size:10px;color:var(--ink2)">'+
        '<span>忠诚度 '+Math.round(m.loyalty)+'</span>'+
        '<button class="act" data-cab="'+i+'" style="padding:2px 8px;font-size:10px">召见</button></div>'+
      '</div>';
  }).join('');
  const avg = Math.round(sum / list.length);
  document.getElementById('cabSum').textContent = '平均忠心 ' + avg;
  body.innerHTML = rows;
  $$('#cabinetBody [data-cab]').forEach(function(b){
    b.addEventListener('click', function(){
      const r = CABINET.audience(G, player(), +b.dataset.cab);
      toast(r.msg, !r.ok);
      if(r.ok){ G._metMinister = true; renderAll(); saveGame(); }
    });
  });
}

/* ---------- M29 内廷生态面板：五个原型的在朝计数与升级标记 ---------- */
function renderCourt(){
  const panel = document.getElementById('courtPanel');
  const body = document.getElementById('courtBody');
  if(!panel || !body) return;
  if(!G.realistic){ panel.style.display = 'none'; return; }
  panel.style.display = 'block';
  const p = player();
  const ct = p.court || {favoured:0,powerful:0,weather:0,loyal:0,slacker:0};
  const defs = (typeof LEADERS !== 'undefined' && LEADERS.COURT && LEADERS.COURT.ARCH) || {};
  const rows = [
    ['favoured','唐式宠臣','绕开衙门替内廷搞钱', ct.favoured, p.debuff==='shence','神策军专权'],
    ['powerful','明式权臣','攥着满朝黑材料', ct.powerful, p.debuff==='fanzhen','藩镇割据'],
    ['weather','墙头草','危局先哭穷，家产外转', ct.weather, false,''],
    ['loyal','直臣','整顿得罪人，越整越穷', ct.loyal, p.debuff==='wuren','无人可用'],
    ['slacker','躺平吏员','假报表糊弄，财权下移', ct.slacker, p.debuff==='local','财权下移']
  ];
  document.getElementById('courtSum').textContent =
    (p.debuff ? '已挂「'+p.debuff+'」' : '内廷尚清');
  body.innerHTML = rows.map(function(r){
    const on = r[2] && r[3] > 0;
    const badge = r[4] ? '<span style="color:var(--red)"> ⚠'+r[5]+'</span>' : '';
    return '<div class="metric"><span class="k">'+r[1]+(defs[r[0]]?'（'+defs[r[0]].tag+'）':'')+'</span>'+
      '<span class="v">'+(on ? '在朝 ×'+r[3] : '—')+badge+'</span></div>'+
      '<div style="font-size:9px;color:var(--ink3);margin:2px 0 6px">'+r[2]+'</div>';
  }).join('');
}

/* ---------- M35 国策树 DAG：锁定 / 可点 / 推进中 / 已完成 ---------- */
function renderFocus(){
  const box = document.getElementById('focusBody');
  if(!box || typeof FOCUS_TREE === 'undefined') return;
  const p = player();
  const F = focusState(p);
  /* M68 国家特质横幅 + 专属行动 */
  let traitHtml = '';
  if(typeof TRAITS !== 'undefined' && TRAITS.info(p)){
    const ti = TRAITS.info(p);
    traitHtml = '<div style="padding:6px 8px;margin-bottom:6px;background:var(--paper2);border-left:3px solid '+ti.color+';border-radius:4px">'+
      '<b style="color:'+ti.color+'">🏛 国家特质 · '+ti.n+'</b>'+
      '<div style="font-size:10.5px;color:var(--ink2);margin:2px 0">'+ti.desc+'</div>';
    if(p.trait==='finance') traitHtml += '<button class="act" data-traitact="print" style="padding:2px 10px;font-size:10px;margin-top:2px">印钞（+40库/全球−8）</button>';
    if(p.trait==='oil') traitHtml += '<button class="act" data-traitact="oil" style="padding:2px 10px;font-size:10px;margin-top:2px">断油（对选中敌国）</button>';
    traitHtml += '</div>';
  }
  /* M69/M70 通胀读数 + 强压物价 + GDP 侵蚀/购买力 */
  if(typeof TRAITS !== 'undefined'){
    const inf = G.inflation||0;
    const erode = Math.round(inf/200*100);
    traitHtml += '<div style="padding:4px 8px;margin-bottom:6px;font-size:10.5px;color:'+(inf>60?'var(--red)':(inf>30?'var(--gold)':'var(--ink2)'))+'">通胀 '+(inf.toFixed(0))+'%'+
      (inf>30?'（成本涨价中）':'')+(inf>60?'（物价飞涨！）':'')+
      (inf>0?'<br>GDP 年减 '+erode+'%，购买力 ×'+(1-inf/200).toFixed(2):'')+
      (inf>30?' <button class="act" data-suppress style="padding:1px 8px;font-size:10px">强压物价(10PC)</button>':'')+'</div>';
  }
  /* M71 槽位锁定横幅 */
  if(F.branchActive && typeof TRAITS !== 'undefined'){
    const bn = TRAITS.branchNodes(p).find(b=>b.id===F.branchActive);
    const s2p = TRAITS.STAGE2 && TRAITS.STAGE2[F.branchActive];
    const nm = bn ? bn.n : F.branchActive;
    traitHtml += '<div style="padding:5px 8px;margin-bottom:6px;background:var(--paper2);border-left:3px solid var(--red);font-size:11px;color:var(--red)">🔒 当前路线已锁定：'+nm+'，完成第二阶段前不能另立国策</div>';
  }
  /* M69/M70 专属国策分支（互斥，一次性抉择）+ 第二阶段延续 */
  let branchHtml = '';
  if(typeof TRAITS !== 'undefined'){
    const branches = TRAITS.branchNodes(p);
    const F = focusState(p);
    if(branches.length){
      branchHtml = '<div style="font-size:11px;color:var(--gold);margin:6px 0 2px">专属路线（三选一，互斥）</div>';
      branches.forEach(function(b){
        const done = F.done.indexOf(b.id)>=0;
        /* M71 槽位锁死：路线推进中，兄弟路线全部变灰不可点 */
        const locked = b.mutex.some(m=>F.done.indexOf(m)>=0 || F.active===m) ||
          (F.branchActive && b.id!==F.branchActive);
        let btn = '';
        if(!done && !locked) btn = '<button class="act" data-branch="'+b.id+'" style="padding:2px 10px;font-size:10px;margin-top:4px">选定</button>';
        let s2Html = '';
        if(done && TRAITS.stage2Nodes){
          TRAITS.stage2Nodes(b.id).forEach(function(s2){
            const s2done = F.done.indexOf(s2.id)>=0;
            let s2btn = '';
            if(!s2done) s2btn = '<button class="act" data-stage2="'+s2.id+'" style="padding:2px 10px;font-size:10px;margin-top:4px">深化</button>';
            s2Html += '<div style="padding:4px 0 4px 12px;border-left:2px solid var(--gold);margin:3px 0">'+
              '<b>'+s2.n+'</b> <span style="font-size:10px;color:var(--ink2)">'+(s2done?'✓ 已落地':'第二阶段')+'</span>'+
              '<div style="font-size:10.5px;color:var(--ink2)">'+s2.desc+'</div>'+s2btn+'</div>';
          });
        }
        branchHtml += '<div style="padding:6px 0;border-bottom:1px solid var(--line)">'+
          '<b>'+b.n+'</b> <span style="font-size:10px;color:var(--ink2)">'+(done?'✓ 已选':(locked?'🔒 互斥':'未选'))+'</span>'+
          '<div style="font-size:10.5px;color:var(--ink2);margin:2px 0">'+b.desc+'</div>'+btn+s2Html+'</div>';
      });
    }
  }
  box.innerHTML = traitHtml + branchHtml + FOCUS_TREE.map(function(f){
    const done = F.done.indexOf(f.id) >= 0;
    const active = F.active === f.id;
    const avail = focusAvailable(p, f);
    let mark, col, btn = '';
    if(done){ mark = '✓ 已完成'; col = 'var(--green)'; }
    else if(active){
      /* M54 国策进度条：[████░░░░] x/need；国库或 PC 撑不住下一年 → 红，资金链断裂即将烂尾 */
      const dT = f.costT/f.need, dPC = f.costPC/f.need;
      const filled = '█'.repeat(F.progress), empty = '░'.repeat(Math.max(0, f.need - F.progress));
      const broke = p.treasury < dT || (p.politicalCapital||0) < dPC;
      mark = broke
        ? '<span style="color:#c33">[ '+filled+empty+' ] '+F.progress+'/'+f.need+' 资金链断裂，即将烂尾</span>'
        : '[ '+filled+empty+' ] '+F.progress+'/'+f.need;
      col = broke ? '#c33' : 'var(--gold)';
    }
    else if(avail && !F.branchActive){ mark = '可立项'; col = 'var(--ink)';
      btn = '<button class="act" data-focus="'+f.id+'" style="padding:3px 10px;font-size:10px;margin-top:4px">立 项</button>'; }
    else if(avail && F.branchActive){ mark = '🔒 路线锁定中'; col = 'var(--ink3)'; }
    else { mark = '🔒 前置未完成'; col = 'var(--ink3)'; }
    const req = f.req.length ? ('前置：' + f.req.join('、')) : '无前置';
    return '<div data-tip="国策树" data-fid="'+f.id+'" style="padding:6px 0;border-bottom:1px solid var(--line);cursor:pointer">'+
      '<b style="color:'+col+'">'+f.n+'</b> <span style="font-size:10px;color:var(--ink2)">'+mark+'</span>'+
      '<div style="font-size:10.5px;color:var(--ink2);margin:2px 0">'+f.desc+'｜'+req+
      '｜'+f.need+'年，每年抽国库 '+Math.round(f.costT/f.need)+'、政治资本 '+Math.round(f.costPC/f.need)+'</div>'+
      '<div class="fd" style="display:none;font-size:10.5px;color:var(--ink);background:var(--paper2);border-left:3px solid var(--gold);padding:6px 8px;margin:4px 0;border-radius:4px">'+
        '📜 投入与回报：'+(f.rewardTxt||'')+'</div>'+
      btn + '</div>';
  }).join('');
  $$('#focusBody [data-fid]').forEach(function(row){
    row.addEventListener('click', function(ev){
      if(ev.target.closest('[data-focus]')) return;
      const fd = row.querySelector('.fd');
      if(fd) fd.style.display = fd.style.display === 'none' ? 'block' : 'none';
    });
  });
  $$('#focusBody [data-focus]').forEach(function(b){
    b.addEventListener('click', function(){
      const r = focusStart(G, p, b.dataset.focus);
      toast(r.msg, !r.ok);
      if(r.ok){ if(window.SFX) SFX.click();
        if(typeof TUTORIAL !== 'undefined') TUTORIAL.notify(G, 'focus');
        renderAll(); saveGame();
        /* M90 立项成功立刻推进教程，不只靠 poll 轮询 */
        if(typeof SPOT !== 'undefined' && SPOT.step === 0 && SPOT.steps[0].done()) SPOT.advance();
      }
    });
  });
  $$('#focusBody [data-traitact="print"]').forEach(b=>b.onclick=()=>{
    const r = TRAITS.printMoney(G, p); toast(r.msg, !r.ok); if(r.ok){saveGame(); renderAll();}
  });
  $$('#focusBody [data-traitact="oil"]').forEach(b=>b.onclick=()=>{
    const r = TRAITS.oilWeapon(G, p, DIP_TARGET); toast(r.msg, !r.ok); if(r.ok){saveGame(); renderAll();}
  });
  $$('#focusBody [data-branch]').forEach(b=>b.onclick=()=>{
    const r = focusStart(G, p, b.dataset.branch); toast(r.msg, !r.ok); if(r.ok){saveGame(); renderAll();}
  });
  $$('#focusBody [data-stage2]').forEach(b=>b.onclick=()=>{
    const r = focusStart(G, p, b.dataset.stage2); toast(r.msg, !r.ok); if(r.ok){saveGame(); renderAll();}
  });
  $$('#focusBody [data-suppress]').forEach(b=>b.onclick=()=>{
    const r = TRAITS.suppressPrice(G, p); toast(r.msg, !r.ok); if(r.ok){saveGame(); renderAll();}
  });
}

/* ---------- M36 政权终结全屏画面 ---------- */
function showTakeover(){
  const p = player();
  const titles = {suzerain:'政权终结 · 附庸', warlord:'政权终结 · 割据', figurehead:'政权终结 · 傀儡'};
  const texts = {
    suzerain: '你签了卖身契。王座还在你屁股底下，国库却年年要向' + (p.suzerainName||'外部势力') + '上缴岁币，' +
      '合法性被压死在天花板，扩军、开放、外交的钥匙全被收走。你不是统治者，你是托管人。',
    warlord: '军头带兵出了城，就没再回来。联合政府挂牌，中央岁入被层层截留，政令出不了都门。' +
      '王朝的牌位还在，王朝已经没了。',
    figurehead: '你靠发钱买忠坐上了这把椅子。面具还戴着，钱袋子一空，台下的人随时会把你拽下来。'
  };
  $('#tvTag').textContent = 'TAKEOVER · 第 ' + G.year + ' 年';
  $('#tvTitle').textContent = titles[p.takeover] || '政权终结';
  $('#tvText').textContent = texts[p.takeover] || '政权易主。';
  $('#tvStats').innerHTML =
    '<div class="es"><span>存活年数</span><b>' + (G.year - START_YEAR) + '</b></div>' +
    '<div class="es"><span>最终 GDP</span><b>' + fmt(p.gdp,0) + '</b></div>' +
    '<div class="es"><span>军力</span><b>' + fmt(p.mil,0) + '</b></div>' +
    '<div class="es"><span>合法性</span><b>' + fmt(p.legit,0) + '</b></div>' +
    '<div class="es"><span>腐败</span><b>' + fmt(p.corr,0) + '</b></div>';
  $('#takeover').classList.add('on');
}

/* ---------- 世界表 ---------- */
function renderWorld(){
  const list = G.countries.slice().sort(function(a,b){
    if(a.alive !== b.alive) return a.alive ? -1 : 1;
    return b.gdp - a.gdp;
  });

  $('#worldBody').innerHTML = list.map(function(c){
    const st = c.alive
      ? '<span class="tag t-ok">运转</span>'
      : '<span class="tag t-bad">崩溃</span>';
    return '<tr class="'+(c.ai?'':'me')+(c.alive?'':' dead')+'">'+
      '<td>'+c.name+'</td>'+
      '<td>'+fmt(c.pop,0)+'</td>'+
      '<td>'+fmt(c.gdp,0)+'</td>'+
      '<td>'+fmt(c.ind,0)+'</td>'+
      '<td>'+fmt(c.mil,0)+'</td>'+
      '<td>'+fmt(c.stab,0)+'</td>'+
      '<td>'+st+'</td></tr>';
  }).join('');
}

/* ---------- 行动 ---------- */
function renderActions(){
  const p = player();
  $('#apHint').textContent = '剩余 ' + G.ap + ' 点';
  const drills = (typeof WAR !== 'undefined') ? WAR.DRILL_ACTIONS : [];
  const drillIds = drills.map(function(d){ return d.id; });
  /* M31 现实模式专属行动：镇压/收买/特务机构，默认不进常规队列；国策走 DAG 面板 */
  const extras = G.realistic ? [
    {id:'suppress', n:'镇压闹事', cost:6,  ef:'动乱−8，政治资本+2，腐败+2'},
    {id:'bribe',    n:'收买人心', cost:10, ef:'政治资本+2，稳定+2，动乱−2'},
    {id:'secret',   n:'建立特务机构', cost:12,ef:'戳破假账，官僚愤怒'},
    {id:'envoy',    n:'遣使劳军·巡边', cost:8, ef:'政治资本−3，两回合战报见真章'}
  ] : [];
  const allActs = ACTIONS.concat(drills).concat(extras);
  /* M36 换壳锁定：附庸/割据把禁掉的行动按钮置灰加锁，点不动 */
  const locked = p.lockedActions || [];
  $('#acts').innerHTML = allActs.map(function(a){
    const need = a.cost > 0 ? a.cost : 0;
    const isLocked = locked.indexOf(a.id) >= 0;
    const dis = (!p.alive || G.ap <= 0 || need > p.treasury || isLocked) ? 'disabled' : '';
    const costTxt = a.cost > 0 ? ('−' + a.cost + ' 国库') : (a.cost < 0 ? ('+' + (-a.cost) + ' 国库') : '不花国库');
    const lock = isLocked ? ' 🔒' : '';
    return '<button class="act" data-a="'+a.id+'" '+dis+' data-tip="'+a.n+'：'+a.ef+'｜'+costTxt+'">'+
      '<span class="n">'+lock+a.n+'</span>'+
      '<span class="c">'+costTxt+'</span>'+
      '<span class="e">'+a.ef+'</span></button>';
  }).join('');

  /* M29 权臣黑材料：独立按钮，不占行动点，每年一次 */
  if(G.realistic && typeof LEADERS !== 'undefined' && LEADERS.COURT){
    const dirt = document.createElement('button');
    dirt.className = 'act';
    dirt.dataset.a = 'dirt';
    dirt.innerHTML = '<span class="n">权臣·递黑材料</span>'+
      '<span class="c">腐败+3 · 政治资本+2</span>'+
      '<span class="e">清洗异己，每年一次</span>';
    $('#acts').appendChild(dirt);
  }

  $$('#acts .act').forEach(function(b){
    b.addEventListener('click', function(){
      const id = b.dataset.a;
      let r;
      if(id === 'dirt'){
        r = LEADERS.COURT.submitDirt(G, p);
      } else if(drillIds.indexOf(id) >= 0){
        r = WAR.applyDrill(G, id, p);
      } else {
        r = doAction(id);
      }
      if(r.ok){
        if(id === 'envoy' && typeof TUTORIAL !== 'undefined') TUTORIAL.notify(G, 'war');
        toast(r.msg); renderAll(); saveGame();
      }
      else { toast(r.msg, true); }
    });
  });
}

/* ---------- 日志 ---------- */
function renderLog(){
  const el = $('#log');
  if(!G.log.length){ el.innerHTML = '<div style="color:var(--ink3)">暂无记录。</div>'; return; }
  el.innerHTML = G.log.slice(0, 60).map(function(l){
    return '<div class="li '+l.cls+'"><span class="t">'+l.year+'</span><span>'+l.text+'</span></div>';
  }).join('');
}

function renderPicked(){
  $('#pickedCount').textContent = G.picked.length + ' / ' + G.maxAp;
  $('#picked').textContent = G.picked.length
    ? G.picked.join(' · ')
    : '尚未采取行动。';
}

/* ---------- 图表 ---------- */
function renderChart(){
  const p = player();
  const h = p.hist;
  const svg = $('#chart');
  if(h.length < 2){ svg.innerHTML = ''; return; }

  const W = 300, H = 110, PAD = 6;
  const maxG = Math.max.apply(null, h.map(d=>d.g)) * 1.06;
  const minG = Math.min.apply(null, h.map(d=>d.g)) * 0.94;

  function path(key, scale, lo, hi){
    return h.map(function(d,i){
      const x = PAD + (i/(h.length-1))*(W-PAD*2);
      const v = key === 'g' ? (d.g-lo)/Math.max(1,(hi-lo)) : d[key]/100;
      const y = H - PAD - v*(H-PAD*2);
      return (i?'L':'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }).join(' ');
  }

  svg.innerHTML =
    '<line x1="0" y1="'+(H/2)+'" x2="'+W+'" y2="'+(H/2)+'" stroke="#c8bfa9" stroke-width="0.5" stroke-dasharray="2 3"/>'+
    '<path d="'+path('g',null,minG,maxG)+'" fill="none" stroke="#a8261b" stroke-width="1.8"/>'+
    '<path d="'+path('s')+'" fill="none" stroke="#2c6b4a" stroke-width="1.2" opacity="0.85"/>'+
    '<path d="'+path('l')+'" fill="none" stroke="#2a4a6b" stroke-width="1.2" opacity="0.85"/>';
}

/* ---------- 全渲染 ---------- */
function toggleAuto(k){ if(k==='reclaim'){ G.regent=false; } else { G[k]=!G[k]; } renderAll(); }
function renderAll(){
  /* M89 议程：开局/读档后首次渲染自动生成，不重复 */
  if(typeof AGENDA !== 'undefined' && G && G.countries && !G.agendas) AGENDA.generate(G, player());
  renderHeader();
  renderSelf();
  renderWorld();
  renderActions();
  renderLog();
  renderPicked();
  renderChart();
  renderDiplo();
  renderFactions();
  renderIG();
  renderTech();
  renderResources();
  renderIntel();
  renderChain();
  renderJournal();
  renderWar();
  renderAdvisor();
  renderAchPop();
  renderCourt();
  renderCabinet();
  renderFocus();
  /* M39 新手任务条 */
  if(typeof TUTORIAL !== 'undefined') TUTORIAL.render(G, document.getElementById('tutBar'));
  /* M45 聚光灯轮询：完成条件达成自动进下一步 */
  if(typeof SPOT !== 'undefined') SPOT.poll();
  /* M88 右侧通知流刷新 */
  if(typeof NOTIF !== 'undefined') NOTIF.render();
  /* M36 换壳当场弹政权终结画面，只弹一次 */
  const pp = player();
  if(pp && pp.defeated && !G._takeoverShown){
    G._takeoverShown = true;
    showTakeover();
  }
  /* M69 面板选项卡折叠：内政/外交暗战/军事战损/时代科技 */
  const tab = G.uiTab || 'all';
  $$('.uitab').forEach(function(b){
    b.onclick = function(){ G.uiTab = b.dataset.tab; saveGame(); renderAll(); };
  });
  document.querySelectorAll('[data-tab]').forEach(function(el){
    el.style.display = (tab==='all' || el.dataset.tab===tab) ? '' : 'none';
  });
  $$('.uitab').forEach(function(b){
    b.style.outline = (b.dataset.tab===tab) ? '2px solid var(--gold)' : 'none';
  });
}

/* ---------- 派系面板 ---------- */
function renderFactions(){
  if(typeof FACTIONS === 'undefined') return;
  const p = player();
  if(!p.factions) return;
  const defs = FACTIONS.list();
  document.getElementById('facSum').textContent = FACTIONS.summary(p);

  document.getElementById('facBody').innerHTML = defs.map(function(d){
    const f = FACTIONS.get(p, d.id);
    const col = f.power > 75 ? 'var(--red)' : (f.power < 20 ? 'var(--ink3)' : 'var(--gold)');
    const arrow = f.mood > 20 ? '↑' : (f.mood < -20 ? '↓' : '·');
    const mcol = f.mood > 20 ? 'var(--green)' : (f.mood < -20 ? 'var(--red)' : 'var(--ink3)');
    return '<div class="metric" title="'+d.desc+'｜心情 '+f.mood+'">'+
      '<span class="k">'+d.name+'</span>'+
      '<span class="t"><i style="width:'+f.power+'%;background:'+col+'"></i></span>'+
      '<span class="v" style="color:'+mcol+'">'+arrow+f.power+'</span></div>';
  }).join('');
}

/* ---------- M56 利益集团 / 法案 / 附庸面板 ---------- */
function renderIG(){
  const body = document.getElementById('igBody');
  if(!body || typeof IG === 'undefined') return;
  const p = player();
  const rows = IG.influence(p);
  const dom = IG.dominant(p);
  document.getElementById('igSum').textContent = '主导：'+dom.name;
  let html = '<div style="margin-bottom:6px">'+rows.map(function(r){
    const arrow = r.mood > 20 ? '↑' : (r.mood < -20 ? '↓' : '·');
    const mcol = r.mood > 20 ? 'var(--green)' : (r.mood < -20 ? 'var(--red)' : 'var(--ink3)');
    const tag = r.id === dom.id ? ' <b style="color:'+r.color+'">●主导</b>' : '';
    return '<div class="metric" title="'+r.desc+'｜心情 '+Math.round(r.mood)+'">'+
      '<span class="k">'+r.name+tag+'</span>'+
      '<span class="t"><i style="width:'+r.share+'%;background:'+r.color+'"></i></span>'+
      '<span class="v" style="color:'+mcol+'">'+arrow+r.share+'%</span></div>';
  }).join('')+'</div>';

  html += '<div style="font-size:10px;color:var(--ink2);margin:4px 0 2px">法案（耗政治资本，通过率看集团脸色；席位不足或互斥则不可提）</div>';
  const avail = IG.availableBills(G, p);
  html += avail.map(function(b){
    const ch = Math.round(IG.billChance(p,b)*100);
    const pc = p.politicalCapital||0;
    let block = '';
    if(b.passed) block = '已立法';
    else if(b.seat){
      const gid = Object.keys(b.seat)[0], need = b.seat[gid];
      const row = IG.influence(p).find(r=>r.id===gid);
      if(!row || row.share < need) block = '席位不足：'+gid+'需≥'+need+'%（现 '+(row?row.share:0)+'%）';
    }
    if(!block && b.mutex) for(let i=0;i<b.mutex.length;i++){
      if(p.laws && p.laws[b.mutex[i]]){ block = '与已立「'+(IG.billById(b.mutex[i])||{}).n+'」互斥'; break; }
    }
    const ok = !block && pc >= b.pc;
    const badge = b.passed ? ' <b style="color:var(--green)">✓已立</b>' : (block ? ' <span style="color:var(--red)">'+block+'</span>' : '');
    return '<div style="padding:4px 0;border-bottom:1px solid var(--line)">'+
      '<div style="display:flex;justify-content:space-between;font-size:12px"><b>'+b.n+badge+'</b>'+
      '<span style="font-size:10px;color:'+(ch>=60?'var(--green)':(ch>=35?'var(--gold)':'var(--red)'))+'">通过率 '+ch+'%</span></div>'+
      '<div style="font-size:10px;color:var(--ink2);margin:2px 0">'+b.desc+'｜需 PC '+b.pc+'（余 '+pc+'）</div>'+
      (block ? '' :
      '<div style="display:flex;gap:6px">'+
        '<button class="act" data-bill="'+b.id+'" style="padding:2px 8px;font-size:10px" '+(ok?'':'disabled')+'>提交表决</button>'+
        '<button class="act" data-bill-force="'+b.id+'" style="padding:2px 8px;font-size:10px" '+(ok?'':'disabled')+'>强推（必过，反弹）</button>'+
      '</div>') +
      '</div>';
  }).join('');

  const vassals = IG.listVassals(G);
  if(vassals.length){
    html += '<div style="font-size:10px;color:var(--ink2);margin:6px 0 2px">附庸国（年贡 5% GDP，独立倾向 '+vassals[0].indepTend+'）</div>';
    html += vassals.map(function(v){
      return '<div style="padding:4px 0;border-bottom:1px solid var(--line)">'+
        '<div style="display:flex;justify-content:space-between;font-size:12px"><b>'+v.name+'</b>'+
        '<span style="font-size:10px;color:var(--ink2)">独立倾向 '+Math.round(v.indepTend||0)+'</span></div>'+
        '<div style="display:flex;gap:6px;margin-top:2px">'+
          '<button class="act" data-rel="release" data-v="'+v.id+'" style="padding:2px 8px;font-size:10px">释放（PC+8）</button>'+
          '<button class="act" data-rel="annex" data-v="'+v.id+'" style="padding:2px 8px;font-size:10px">吞并（PC−12）</button>'+
        '</div></div>';
    }).join('');
  }
  body.innerHTML = html;

  $$('#igBody [data-bill]').forEach(b=> b.onclick=()=>{
    const r = IG.passBill(G, player(), b.dataset.bill, false);
    toast(r.msg, !r.ok); if(r.ok){ saveGame(); } renderAll();
  });
  $$('#igBody [data-bill-force]').forEach(b=> b.onclick=()=>{
    const r = IG.passBill(G, player(), b.dataset.billForce, true);
    toast(r.msg, !r.ok); if(r.ok){ saveGame(); } renderAll();
  });
  $$('#igBody [data-rel]').forEach(b=> b.onclick=()=>{
    const fn = b.dataset.rel === 'release' ? IG.releaseVassal : IG.annexVassal;
    const r = fn(G, b.dataset.v);
    toast(r.msg, !r.ok); if(r.ok){ saveGame(); } renderAll();
  });
}

/* ---------- M58 科技树面板 ---------- */
function renderTech(){
  const body = document.getElementById('techBody');
  if(!body || typeof TECH === 'undefined') return;
  const p = player();
  const tier = TECH.eraTier(p);
  const eraName = ['信息革命(2000s)','新能源·AI(2010s)','太空·量子(2020s)'][TECH.currentEra(G)];
  const myName = tier < 0 ? '未入门' : ['信息革命','新能源·AI','太空·量子'][tier];
  document.getElementById('techSum').textContent = '当前时代 '+eraName+' ｜ 我国 '+myName;
  const eraLabels = ['🌐 信息革命','⚡ 新能源·AI','🚀 太空·量子'];
  let html = '';
  [0,1,2].forEach(function(ea){
    html += '<div style="font-size:10px;color:var(--ink2);margin:6px 0 2px">'+eraLabels[ea]+(TECH.currentEra(G)===ea?'（当前）':'')+'</div>';
    TECH.NODES.filter(n=>n.era===ea).forEach(function(n){
      const done = TECH.unlocked(p, n.id);
      const preOk = !n.pre || TECH.unlocked(p, n.pre);
      const can = !done && preOk;
      const half = Math.ceil(n.cost.treasury/2);
      html += '<div style="padding:4px 0;border-bottom:1px solid var(--line)">'+
        '<div style="display:flex;justify-content:space-between;font-size:12px"><b>'+n.n+(done?' <b style="color:var(--green)">✓</b>':'')+'</b>'+
        (done?'<span style="font-size:10px;color:var(--green)">已点亮</span>':'<span style="font-size:10px;color:var(--ink2)">'+(preOk?('国库'+n.cost.treasury+'/PC'+n.cost.pc):'前置未点')+'</span>')+'</div>'+
        '<div style="font-size:10px;color:var(--ink2);margin:2px 0">'+n.desc+'</div>'+
        (done?'':'<div style="display:flex;gap:6px;flex-wrap:wrap">'+
          '<button class="act" data-tech="'+n.id+'" style="padding:2px 8px;font-size:10px" '+(can?'':'disabled')+'>研发</button>'+
          (preOk?'':'<button class="act" data-buy="'+n.id+'" style="padding:2px 8px;font-size:10px">外购(40库/2PC)</button>')+
        '</div>')+'</div>';
    });
  });
  html += '<div style="display:flex;gap:6px;margin-top:6px">'+
    '<button class="act" data-steal="1" style="padding:2px 8px;font-size:10px">偷师逆向（PC6，国库半价）</button></div>';
  body.innerHTML = html;
  $$('#techBody [data-tech]').forEach(b=> b.onclick=()=>{
    const r = TECH.research(G, player(), b.dataset.tech);
    toast(r.msg, !r.ok); if(r.ok) saveGame(); renderAll();
  });
  $$('#techBody [data-buy]').forEach(b=> b.onclick=()=>{
    const r = TECH.buy(G, player(), b.dataset.buy);
    toast(r.msg, !r.ok); if(r.ok) saveGame(); renderAll();
  });
  const st = document.querySelector('#techBody [data-steal]');
  if(st) st.onclick=()=>{
    const r = TECH.steal(G, player());
    toast(r.msg, !r.ok); if(r.ok) saveGame(); renderAll();
  };
}

/* ---------- M61 战略资源/贸易/禁运 + 地块建设/精准打击 ---------- */
function renderResources(){
  const body = document.getElementById('resBody');
  if(!body || typeof RES === 'undefined') return;
  const p = player();
  const rep = RES.report(p);
  const miss = rep.filter(r=>r.short);
  const sum = document.getElementById('resSum');
  if(sum){
    sum.textContent = miss.length ? ('🔴 断供：'+miss.map(m=>m.name).join('、')) : '储备充足';
    sum.style.color = miss.length ? 'var(--red)' : 'var(--green)';
  }
  let html = '<div style="display:flex;gap:10px;flex-wrap:wrap;margin:4px 0">';
  rep.forEach(r=>{
    html += '<span style="padding:2px 8px;border-radius:6px;background:var(--paper3);font-size:11px;color:'+
      (r.short?'var(--red)':'var(--ink)')+'">'+r.name+' '+r.amt+(r.short?' ⚠断供':'')+'</span>';
  });
  html += '</div>';

  /* 可贸易对象：其余活国，按禀赋列货，年签协议 */
  const others = G.countries.filter(c=>c.alive && c!==p);
  html += '<div style="font-size:10px;color:var(--ink2);margin:6px 0 2px">贸易协议（年付国库 4/份，进货 2）：</div>';
  others.slice(0,6).forEach(c=>{
    const e = RES.endow(c);
    const has = RES.TYPES.filter(t=>e[t.id]>0);
    const allyKey = G.alliance && G.alliance[[p.id,c.id].sort().join('-')];
    const actions = has.map(t=>'<button class="act" data-trade="'+c.id+'" data-type="'+t.id+'" style="padding:1px 6px;font-size:10px;margin-left:4px">购'+t.n+'</button>').join('');
    const emb = (p.laws && p.laws.exportCtrl)
      ? '<button class="act" data-embargo="'+c.id+'" style="padding:1px 6px;font-size:10px;margin-left:4px;color:var(--red)">禁运</button>' : '';
    const ally = allyKey ? '<button class="act" data-ally="'+c.id+'" style="padding:1px 6px;font-size:10px;margin-left:4px">拉盟友跟进(3PC)</button>' : '';
    const block = '<button class="act" data-block="'+c.id+'" style="padding:1px 6px;font-size:10px;margin-left:4px">海上封锁</button>';
    if(!has.length && !emb && !ally) return;
    html += '<div style="padding:3px 0;border-bottom:1px solid var(--line)">'+(c.name||c.id)+
      (has.length?'（'+has.map(t=>t.n+'×'+e[t.id]).join('，')+'）':'')+actions+emb+ally+block+'</div>';
  });

  /* 本地块重点建设 */
  if(typeof NODEGRAPH !== 'undefined'){
    NODEGRAPH.ensure(G, p);
    html += '<div style="font-size:10px;color:var(--ink2);margin:8px 0 2px">本国地块（建设：12国库/2PC，工业+3守军+10）：</div>';
    p.nodes.forEach(n=>{
      const sab = (p.sabotage && p.sabotage.key===n.key) ? ' 💣被炸剩 '+p.sabotage.years+' 年' : '';
      html += '<div style="padding:2px 0">'+n.type+'｜产出 工'+n.y.ind+' 农'+n.y.agr+'｜守军 '+Math.round(n.garrison)+sab+
        '<button class="act" data-improve="'+n.key+'" style="padding:1px 6px;font-size:10px;margin-left:6px">重点建设</button></div>';
    });
    /* M71 占领/交割地块：真实归属与产出，列在资源面板 */
    const taken = [];
    G.countries.forEach(c=>{
      if(!c.alive || c.id===p.id) return;
      NODEGRAPH.ensure(G, c);
      (c.nodes||[]).forEach(n=>{ if(n.owner===p.id) taken.push({of:c, n}); });
    });
    if(taken.length){
      html += '<div style="font-size:10px;color:var(--gold);margin:8px 0 2px">⚔ 实控占领地块（已易主，产出归我）：</div>';
      taken.forEach(t=>{
        html += '<div style="padding:2px 0;color:var(--ink2)">'+t.n.type+'｜原属 '+(t.of.name||t.of.id)+'｜产出 工'+t.n.y.ind+' 农'+t.n.y.agr+'｜守军 '+Math.round(t.n.garrison)+'</div>';
      });
    }
    /* 交战敌方：精准打击工业区 */
    if(G.war){
      const foes = Object.keys(G.war).filter(k=>G.war[k].b===p.id || G.war[k].a===p.id).map(k=>{
        const w = G.war[k]; return w.a===p.id ? w.b : w.a;
      });
      const foe = G.countries.find(c=>c.alive && foes.indexOf(c.id)>=0);
      if(foe){
        NODEGRAPH.ensure(G, foe);
        const ind = foe.nodes.find(n=>n.type==='industrial');
        if(ind) html += '<div style="margin-top:6px"><button class="act" data-raid="'+foe.id+'" style="padding:2px 8px;font-size:10px;color:var(--red)">⚔ 精准打击 '+(foe.name||foe.id)+' 工业区（掠夺国库·毁产出）</button></div>';
      }
    }
  }
  body.innerHTML = html;

  $$('#resBody [data-trade]').forEach(b=> b.onclick=()=>{
    const r = RES.trade(G, p.id, b.dataset.trade, b.dataset.type, 2);
    toast(r.msg, !r.ok); if(r.ok) saveGame(); renderAll();
  });
  $$('#resBody [data-embargo]').forEach(b=> b.onclick=()=>{
    const r = RES.embargo(G, b.dataset.embargo, p.id);
    toast(r.msg, !r.ok);
    if(r.ok){
      var foe = G.countries.find(x=>x.id===b.dataset.embargo) || {name:'?'};
      if(typeof NOTIF !== 'undefined') NOTIF.push(G, {icon:'⛔', label:'对 '+foe.name+' 实施禁运', action:function(){}});
      saveGame();
    }
    renderAll();
  });
  $$('#resBody [data-ally]').forEach(b=> b.onclick=()=>{
    const r = RES.recruitAlly(G, p.id, b.dataset.ally, /* target 当前禁运对象由玩家另指：取首个被禁运国 */
      Object.keys(G.embargo||{})[0]);
    toast(r.msg, !r.ok); if(r.ok) saveGame(); renderAll();
  });
  $$('#resBody [data-block]').forEach(b=> b.onclick=()=>{
    const r = RES.blockade(G, p.id, b.dataset.block);
    toast(r.msg, !r.ok); if(r.ok) saveGame(); renderAll();
  });
  $$('#resBody [data-improve]').forEach(b=> b.onclick=()=>{
    const r = NODEGRAPH.improve(G, p, b.dataset.improve);
    toast(r.msg, !r.ok); if(r.ok) saveGame(); renderAll();
  });
  $$('#resBody [data-raid]').forEach(b=> b.onclick=()=>{
    const r = NODEGRAPH.raidNode(G, p, G.countries.find(c=>c.id===b.dataset.raid), 'industrial');
    toast(r.msg, !r.ok); if(r.ok) saveGame(); renderAll();
  });
}

/* ---------- M63 情报机构/暗战面板 ---------- */
function renderIntel(){
  const body = document.getElementById('intelBody');
  if(!body || typeof INTEL === 'undefined') return;
  const p = player();
  let html = '';
  if(!INTEL.built(p)){
    html = '<div style="font-size:11px;color:var(--ink2);margin:4px 0">尚未设立情报机构。挂牌需 25 国库 + 5 PC，此后每年自动产出情报点。</div>'+
      '<button class="act" data-intel-build style="padding:3px 10px;font-size:11px">设立情报机构（25库/5PC）</button>';
    body.innerHTML = html;
    const bt = document.querySelector('#intelBody [data-intel-build]');
    if(bt) bt.onclick=()=>{ const r=INTEL.build(G,p); toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll(); };
    return;
  }
  document.getElementById('intelSum').textContent = '情报点 '+(p.intel||0);
  html = '<div style="display:flex;gap:8px;align-items:center;margin:4px 0">情报点 <b>'+(p.intel||0)+'</b>'+
    '<button class="act" data-counter style="padding:1px 8px;font-size:10px">反间谍（4情报）</button></div>';

  /* M65 反间谍警报：敌国间谍潜入 */
  if(G.spyOnPlayer){
    const sf = G.countries.find(c=>c.id===G.spyOnPlayer.from);
    html += '<div style="font-size:11px;color:var(--red);margin:4px 0;padding:4px 6px;border:1px dashed var(--red)">⚠ 反间谍警报：'+
      (sf?sf.name:G.spyOnPlayer.from)+' 国间谍潜伏中，点「反间谍」抓捕。</div>';
  }
  /* M66 进行中任务：我方破坏倒计时 / 代理人援助 */
  const actives = [];
  others.forEach(c=>{
    if(c.sabotage && c.sabotage.years>0) actives.push('💣 正在破坏 '+c.name+' 工业区，剩 '+c.sabotage.years+' 年');
  });
  if(G.proxy) Object.keys(G.proxy).forEach(pk=>{
    const pr = G.proxy[pk];
    const side = G.countries.find(c=>c.id===pr.side);
    actives.push('⚔ 代理人战争：援助 '+(side?side.name:pr.side)+'，年贴2库');
  });
  if(actives.length) html += '<div style="font-size:10px;color:var(--ink2);margin:4px 0">进行中任务：'+actives.join('；')+'</div>';

  /* 目标清单：四行动 */
  const others = G.countries.filter(c=>c.alive && c!==p);
  others.slice(0,8).forEach(c=>{
    const isVassal = !!c.vassalOf;
    html += '<div style="padding:3px 0;border-bottom:1px solid var(--line)">'+(c.name||c.id)+
      '<span style="font-size:10px;color:var(--ink2)">'+(isVassal?'（附庸 '+c.vassalOf+'）':'')+'</span>'+
      '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px">'+
      '<button class="act" data-op="steal" data-t="'+c.id+'" style="padding:1px 6px;font-size:10px">偷科技(8情报)</button>'+
      '<button class="act" data-op="incite" data-t="'+c.id+'" style="padding:1px 6px;font-size:10px">煽动罢工(6情报)</button>'+
      '<button class="act" data-op="sabotage" data-t="'+c.id+'" style="padding:1px 6px;font-size:10px">炸工业区(7情报)</button>'+
      (typeof IDEO!=='undefined' && IDEO.of(c)!==IDEO.of(p) ? '<button class="act" data-op="colorrev" data-t="'+c.id+'" style="padding:1px 6px;font-size:10px;color:var(--gold)">颜色革命(12情报/15库)</button>' : '')+
      (isVassal?'<button class="act" data-op="bribe" data-t="'+c.id+'" style="padding:1px 6px;font-size:10px;color:var(--red)">策反独立(15情报/30库)</button>':'')+
      '</div></div>';
  });

  /* 本国附庸：抽资源/驻军 */
  if(typeof IG !== 'undefined'){
    const vs = IG.listVassals(G);
    if(vs.length){
      html += '<div style="font-size:10px;color:var(--ink2);margin:8px 0 2px">附庸管控：</div>';
      vs.forEach(v=>{
        html += '<div style="padding:2px 0">'+(v.name||v.id)+(v.garrisoned?'（驻军中）':'')+
          '<button class="act" data-extract="'+v.id+'" style="padding:1px 6px;font-size:10px;margin-left:6px">抽资源</button>'+
          '<button class="act" data-garrison="'+v.id+'" style="padding:1px 6px;font-size:10px;margin-left:4px">'+(v.garrisoned?'撤驻军':'驻军')+'</button></div>';
      });
    }
  }
  body.innerHTML = html;

  $$('#intelBody [data-counter]').forEach(b=> b.onclick=()=>{
    const r = INTEL.counterSpy(G,p); toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
  });
  $$('#intelBody [data-op]').forEach(b=> b.onclick=()=>{
    const t = G.countries.find(c=>c.id===b.dataset.t);
    let r;
    if(b.dataset.op==='steal') r = INTEL.stealTech(G,p,t);
    else if(b.dataset.op==='incite') r = INTEL.incite(G,p,t);
    else if(b.dataset.op==='sabotage') r = INTEL.sabotage(G,p,t,'industrial');
    else if(b.dataset.op==='colorrev') r = INTEL.colorRev(G,p,t);
    else if(b.dataset.op==='bribe') r = INTEL.bribeVassal(G,p,t.id);
    toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
  });
  $$('#intelBody [data-extract]').forEach(b=> b.onclick=()=>{
    const r = IG.extractVassal(G,b.dataset.extract); toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
  });
  $$('#intelBody [data-garrison]').forEach(b=> b.onclick=()=>{
    const r = IG.garrisonVassal(G,b.dataset.garrison); toast(r.msg,!r.ok); saveGame(); renderAll();
  });
}

/* ---------- 事件链弹窗 ---------- */
const EFFECT_NAMES = {
  stab:'稳定', legit:'合法性', corr:'腐败', open:'开放', mil:'军力',
  ind:'工业', tech:'科技', coh:'凝聚', unrest:'动乱', gdpPct:'GDP',
  debt:'债务', treasury:'国库', theirRel:'对外关系',
  rigid:'刚性支出', popRate:'人口增速'
};

/* 结构性选项的效果不是「+3」这种小数目，是「按 GDP 的百分比」。
   直接打印原始字段名会变成 "treasuryPct -0.1 · mark 押注制造路线"，
   玩家看不懂，等于没有把代价告诉他。 */
function effectText(f){
  const parts = [];
  Object.keys(f).forEach(function(k){
    const v = f[k];
    if(k === 'mark') return;                       // 写进结局的标记，不是数值
    if(k === 'gdpPct')    { parts.push('GDP ' + (v>0?'+':'') + v + '%'); return; }
    if(k === 'treasuryPct'){ parts.push('国库 ' + (v>0?'+':'') + Math.round(v*100) + '% GDP'); return; }
    if(k === 'debtPct')   { parts.push('债务 ' + (v>0?'+':'') + Math.round(v*100) + '% GDP'); return; }
    if(k === 'debtReset') { parts.push('债务重设为 ' + Math.round(v*100) + '% GDP'); return; }
    if(k === 'popRate')   { parts.push('人口增速 ' + (v>0?'+':'') + (v*100).toFixed(2) + '%/年'); return; }
    const n = EFFECT_NAMES[k] || k;
    parts.push(n + (v>0?' +':' ') + v);
  });
  return parts.join(' · ');
}

function renderChain(){
  if(typeof CHAIN_RUN === 'undefined') return;
  const cur = CHAIN_RUN.current(G);
  const box = document.getElementById('chain');
  if(!cur){ box.classList.remove('on'); return; }

  document.getElementById('chainTag').textContent =
    cur.total > 1
      ? cur.chain.tag + ' · 第 ' + (cur.stepIndex+1) + ' / ' + cur.total + ' 幕'
      : cur.chain.tag + (String(cur.chain.id).indexOf('cx_') === 0 ? ' · 结构性抉择' : ' · 一锤子决定');
  document.getElementById('chainName').textContent = cur.chain.name;
  document.getElementById('chainText').textContent = cur.step.text;

  /* 结构性危机的账单不会立刻到账。这一点必须明说——
     否则玩家会以为「选完就结束了」，几年后突然掉数值，只会觉得是 bug。 */
  const noteEl = document.getElementById('chainNote');
  const delayed = (cur.step.choices || []).some(function(c){ return (c.then || []).length; });
  if(noteEl){
    if(delayed){
      noteEl.textContent = '这一条的代价不会立刻出现：账单在几年后才到，到时才知道押对没押对。';
      noteEl.classList.add('on');
    } else {
      noteEl.classList.remove('on');
    }
  }

  document.getElementById('chainChoices').innerHTML = cur.step.choices.map(function(c,i){
    return '<button class="choice" data-i="'+i+'">'+
      '<span class="cl">'+c.label+'</span>'+
      '<span class="ce">'+effectText(c.effect||{})+'</span></button>';
  }).join('');

  Array.prototype.forEach.call(document.querySelectorAll('#chainChoices .choice'), function(b){
    b.onclick = function(){
      const r = CHAIN_RUN.choose(G, +b.dataset.i);
      if(r.ok){
        saveGame();
        renderAll();
        setTimeout(flushNextModal, 200);
      }
    };
  });

  box.classList.add('on');
}

/* ---------- 战况面板 ---------- */
function renderWar(){
  if(typeof WAR === 'undefined') return;
  const box = document.getElementById('warBody');
  if(!box) return;
  const p = player();
  document.getElementById('warSum').textContent = WAR.summary(G, p);
  const s = WAR.status(G, p);
  if(!s.wars.length){
    box.innerHTML = '<div style="color:var(--ink2)">四方无战事。练兵在外交之外，属内政行动。</div>';
    return;
  }
  /* M52 战区罗盘：拔河式敌我态势条，不用地图连线，一眼看懂战线在哪 */
  if(s.wars.length){
    const w0 = s.wars[0];
    const foe = G.countries.find(c=>c.id===w0.enemy);
    const front = w0.front; // 我方视角 -100..100
    const mx = Math.max(6, Math.min(214, 110 + front*1.08));
    let zone = '胶着';
    if(front > 40) zone = '我方深入腹地';
    else if(front > 10) zone = '我方压境';
    else if(front < -40) zone = '腹地告急';
    else if(front < -10) zone = '我方被推进';
    /* 这里后面还要 bar += 盟友行，必须是 let；写成 const 会直接抛
       TypeError: Assignment to constant variable，一开战整个 renderAll 就断 */
    let bar =
      '<div style="margin:8px 0 4px;padding:8px;background:var(--paper2);border-radius:6px">'+
      '<div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px">'+
        '<span>我方军力 <b>'+fmt(p.mil,1)+'</b></span>'+
        '<span style="color:var(--gold)">'+zone+'</span>'+
        '<span>敌方军力 <b>'+fmt(foe?foe.mil:0,1)+'</b></span></div>'+
      '<div style="position:relative;height:14px;background:linear-gradient(to right,var(--red) 0%,var(--paper3) 50%,var(--green) 100%);border-radius:7px">'+
        '<div style="position:absolute;left:'+mx+'px;top:-3px;width:5px;height:20px;background:var(--ink);border-radius:2px"></div>'+
      '</div>'+
      '<div style="display:flex;justify-content:space-between;font-size:9px;color:var(--ink2);margin-top:2px"><span>我方腹地</span><span>中线</span><span>敌方腹地</span></div>'+
      '</div>';
    /* M53 参战方：我方盟友 vs 敌方盟友，盟友到场战力飙升，战前先分化 */
    const mineAll = (w0.myAllies||[]).length ? (' + ' + w0.myAllies.join('、')) : '';
    const foeAll = (w0.foeAllies||[]).length ? (' + ' + w0.foeAllies.join('、')) : '';
    bar += '<div style="font-size:10px;color:var(--ink2);margin-top:4px">'+
      '我方：'+p.name+mineAll+' ｜ 敌方：'+(foe?foe.name:'?')+foeAll+'</div>';
    box.innerHTML += bar;
  }

  box.innerHTML = s.wars.map(function(w){
    var col = w.advantage==='优势' ? 'var(--green)'
            : (w.advantage==='劣势' ? 'var(--red)' : 'var(--gold)');
    return '<div style="padding:4px 0;border-bottom:1px solid var(--line)">'+
      '<b>'+w.name+'</b> · 第 '+w.years+' 年 · <span style="color:'+col+'">'+w.advantage+'</span>'+
      '<div style="color:var(--ink2)">'+w.casus+' ｜ 累计战费 '+fmt(w.myDrain,1)+'</div></div>';
  }).join('') + box.innerHTML;
  /* M48 战时指挥入口：玩家手动分配兵力，不当看客 */
  box.innerHTML += '<button class="act" id="wcBtn" style="margin-top:8px;width:100%">'+
    '<span class="n">⚔ 战时指挥</span><span class="e">分配兵力 / 借债 / 撤军</span></button>';
  const wcBtn = document.getElementById('wcBtn');
  if(wcBtn) wcBtn.onclick = openWarCmd;

  /* M77 内战状态条 + 拉盟友镇压按钮 */
  if(typeof CIVIL !== 'undefined'){
    const ci = CIVIL.info(G);
    if(ci){
      box.innerHTML += '<div style="margin-top:8px;padding:8px;border:1px solid var(--red);border-radius:6px">'+
        '<b style="color:var(--red)">⚔ 内战第 '+ci.years+' 年（'+ci.cause+'）</b>'+
        '<div style="font-size:11px;color:var(--ink2);margin-top:4px">我方军力 '+ci.playerMil+' / GDP '+fmt(ci.playerGdp,0)+
        ' ｜ 叛军军力 '+ci.rebelMil+' / GDP '+fmt(ci.rebelGdp,0)+(ci.rebelExt?' ｜ 外部干涉 '+ci.rebelExt:'')+
        (ci.ally?' ｜ 盟军 '+ci.ally:'')+'</div>'+
        '<button class="act" id="civilBtn" style="margin-top:6px;width:100%">'+
        '<span class="n">🤝 拉盟友镇压</span><span class="e">花 20 国库换盟国志愿军：军力 +8，叛军 −4</span></button></div>';
      const cb = document.getElementById('civilBtn');
      if(cb) cb.onclick = function(){
        const res = CIVIL.support(G);
        toast(res.msg, !res.ok);
        if(res.ok){ saveGame(); renderAll(); }
      };
    }
  }

  /* M37 情报迷雾：蒙蔽时战报数字经 warReport 粉饰，附一行可疑提示 */
  if(typeof NODEGRAPH !== 'undefined' && s.wars.length){
    const foe = G.countries.find(c=>c.id===s.wars[0].enemy);
    const rep = NODEGRAPH.warReport(G, p, foe);
    box.innerHTML += '<div style="font-size:10.5px;color:var(--ink2);margin-top:6px">'+
      '我军报称 '+fmt(rep.myMil,1)+' ｜ 敌方号称 '+fmt(rep.foeMil,1)+' ｜ 补给 '+fmt(rep.supply*100,1)+'%</div>';
    if(rep.veil) box.innerHTML +=
      '<div style="color:var(--red);font-size:10px;margin-top:4px">⚠ 情报来源可疑：战报经近臣之手，数字可能被粉饰。建特务机构或用直臣才见真章。</div>';
  }
}

/* ---------- 事件条：长期可见的条目，不是随机弹窗 ---------- */
/* M54 事件 Emoji 表：战事/灾荒/经济一眼分出来 */
const TAG_EMOJI = {'经济':'📉','战争':'⚔️','灾难':'🌪️','社会':'✊','外交':'🕊️','政治':'🏛️','科技':'💻'};
const emojiFor = tag => TAG_EMOJI[tag] || '📜';

function renderJournal(){
  if(typeof JOURNAL === 'undefined') return;
  const box = document.getElementById('jBody');
  if(!box) return;
  JOURNAL.ensure(G);
  document.getElementById('jSum').textContent = JOURNAL.summary(G);

  /* M53 按需触发：未爆发的事件（LOCKED/AVAILABLE）一律隐藏，
     事件条只列已经炸出来的危机与奏折，外加最近了结的三条。 */
  const items = JOURNAL.all(G);
  const live = items.filter(function(x){
    return x.j.state === JOURNAL.ONGOING;
  });
  const done = items.filter(function(x){ return x.j.state === JOURNAL.RESOLVED; }).slice(-3);
  const shown = live.concat(done);

  /* M83 编年史长卷：按年回看，最新在最上 */
  var chHtml = '';
  if(G.chronicleLog && G.chronicleLog.length){
    chHtml = '<div style="margin:4px 0 8px;padding:6px 8px;border:1px solid var(--gold,#d4af37);border-radius:6px;background:var(--paper2)">'+
      '<b style="font-size:11px;letter-spacing:.1em;color:var(--gold,#d4af37)">史诗长卷 · 逐年</b>'+
      G.chronicleLog.slice(0,12).map(function(e){ return '<div style="font-style:italic;font-size:11.5px;line-height:1.8;color:var(--ink2)"><span style="color:var(--gold,#d4af37)">'+e.year+'</span> 「'+e.text+'」</div>'; }).join('')+
      '</div>';
  }
  if(!shown.length){ box.innerHTML = chHtml || '<div style="color:var(--ink2)">暂无条目。</div>'; return; }

  /* M54 事件 Emoji 大卡片：按 tag 给图标，一眼分得出战事还是灾荒 */
  box.innerHTML = chHtml + shown.map(function(x){
    var st = x.j.state;
    var mark = st===JOURNAL.ONGOING ? '● ' : (st===JOURNAL.AVAILABLE ? '○ ' : '✓ ');
    var col = st===JOURNAL.ONGOING ? 'var(--red)'
            : (st===JOURNAL.AVAILABLE ? 'var(--gold)' : 'var(--ink2)');
    var stage = x.j.stage ? '<span style="color:var(--gold)">'+x.j.stage+' · </span>' : '';
    var bar = (x.j.progress > 0 && st !== JOURNAL.RESOLVED)
      ? '<div style="height:2px;background:var(--paper3);margin:2px 0 0">'+
        '<div style="height:2px;width:'+x.j.progress+'%;background:'+col+'"></div></div>' : '';
    var outcome = x.j.outcome === 'failed' ? ' <span style="color:var(--red)">未稳住</span>' : '';
    return '<div style="padding:6px 8px;margin:4px 0;border:1px solid var(--line);border-radius:6px;background:var(--paper2);display:flex;gap:8px;align-items:flex-start">'+
      '<span style="font-size:18px;line-height:1.2">'+emojiFor(x.e.tag)+'</span>'+
      '<div style="flex:1"><span style="color:'+col+'">'+mark+'</span>'+stage+x.e.name+
      ' <span style="color:var(--ink2)">'+JOURNAL.nextHint(G,x.j,x.e)+'</span>'+outcome+bar+'</div></div>';
  }).join('');
}

function showJournal(){
  if(typeof JOURNAL === 'undefined') return;
  const p = JOURNAL.pendingList(G);
  if(!p.length) return;
  const cur = p[0];
  const e = cur.e;

  document.getElementById('jTag').textContent =
    (TAG_EMOJI[e.tag]||'📜') + ' ' + (e.tag || '事件') + ' · ' + ((cur.j.stage || e.year || '') + '');
  document.getElementById('jName').textContent = e.name;
  var progressLine = (e.progress && typeof e.progress.metric === 'function')
    ? '\n\n局势稳住程度 ' + cur.j.progress + '%' : '';
  document.getElementById('jText').textContent = e.text + progressLine;

  var visibleChoices = cur.choices || e.choices || [];
  var mainChoices = visibleChoices.map(function(c,i){
    return '<button class="choice" data-i="'+i+'">'+
      '<span class="cl">'+c.label+'</span>'+
      '<span class="ce">'+(c.note || effectText(c.effect||{}))+'</span></button>';
  }).join('');

  var decHtml = '';
  if(e.decisions && cur.j.state === JOURNAL.ONGOING){
    decHtml = '<div style="margin-top:12px;border-top:1px solid var(--line);padding-top:8px">'+
      '<div style="font-family:var(--mono);font-size:9px;letter-spacing:.1em;color:var(--ink2);margin-bottom:6px">'+
      '期间决议 · 不结束事件</div>'+
      e.decisions.map(function(d,i){
        var used = (cur.j.decisions||[]).indexOf(i) >= 0;
        return '<button class="choice" data-d="'+i+'"'+(used?' disabled':'')+'>'+
          '<span class="cl">'+d.label+(used?'（已执行）':'')+'</span>'+
          '<span class="ce">'+(d.note || effectText(d.effect||{}))+'</span></button>';
      }).join('') + '</div>';
  }
  document.getElementById('jChoices').innerHTML = mainChoices + decHtml;

  Array.prototype.forEach.call(document.querySelectorAll('#jChoices [data-d]'), function(b){
    b.onclick = function(){
      const r = JOURNAL.applyDecision(G, e.id, +b.dataset.d);
      if(r.ok){ saveGame(); renderAll(); showJournal(); }
      else { toast(r.msg, true); }
    };
  });

  Array.prototype.forEach.call(document.querySelectorAll('#jChoices .choice'), function(b){
    b.onclick = function(){
      const r = JOURNAL.choose(G, e.id, +b.dataset.i);
      if(r.ok){
        if(e.shock) JOURNAL.worldShock(G, e);
        saveGame();
        renderAll();
        document.getElementById('journalModal').classList.remove('on');
        setTimeout(flushNextModal, 180);
      }
    };
  });
  document.getElementById('journalModal').classList.add('on');
}

/* ---------- 战报：赢了多少，输了多少，写清楚 ---------- */
function showWarReport(lp){
  document.getElementById('wrTag').textContent = lp.win ? '战报 · 胜' : '战报 · 败';
  document.getElementById('wrName').textContent =
    (lp.win ? '对 ' : '与 ') + lp.enemy + (lp.win ? ' 的战争结束' : ' 的战争结束');

  var lines = [];
  lines.push('打了 ' + lp.years + ' 年。');
  if(lp.win){
    lines.push('对方割让了 ' + lp.ind + ' 点工业能力，赔款 ' + lp.gold + ' 入库。');
    lines.push('但复员也要花钱：军力 −' + (lp.cost.mil||0) + '，社会动乱 +' + (lp.cost.unrest||0) + '。');
    lines.push('赢下来的东西不会自己变成钱。工业要有人开，赔款要有人花。');
  } else {
    lines.push('我们割让了 ' + lp.ind + ' 点工业能力，赔款 ' + lp.gold + ' 从国库划走。');
    lines.push('合法性 −' + (lp.cost.legit||0) + '，动乱 +' + (lp.cost.unrest||0) + '。街上的人会记得这场仗是怎么输的。');
  }
  document.getElementById('wrText').textContent = lines.join('\n\n');
  document.getElementById('warReport').classList.add('on');
}

/* 多个弹窗按顺序排队：事件链 → 事件条 → 战报 → 年度要闻 */
function flushNextModal(){
  if(document.getElementById('chain').classList.contains('on')) return;
  if(document.getElementById('journalModal').classList.contains('on')) return;
  if(typeof CHAIN_RUN !== 'undefined' && CHAIN_RUN.current(G)){ renderChain(); return; }
  if(typeof JOURNAL !== 'undefined' && JOURNAL.pendingList(G).length){ showJournal(); return; }
  if(G.lastPeace){ const lp = G.lastPeace; G.lastPeace = null; showWarReport(lp); return; }
  if(G._alerts && G._alerts.length){ const a = G._alerts.shift(); showAlert(a); return; }
  if(G._news){ const n = G._news; G._news = null; showNews(n.snap, n.logs); }
}

/* ---------- 外交面板 ---------- */
let DIP_TARGET = null;

function renderDiplo(){
  if(typeof DIPLO === 'undefined') return;
  const p = player();
  const others = G.countries.filter(c=>c.id !== p.id);
  if(!others.length) return;

  if(!DIP_TARGET || !others.some(c=>c.id===DIP_TARGET)){
    DIP_TARGET = (others.find(c=>c.alive) || others[0]).id;
  }

  /* M49 外交卡片流：弃用棋盘矩阵，只列接壤/紧张/交战的 5-8 国，
     关系条、兵力条、风险芯片一眼看清；蒙蔽时卡片把敌对伪装成绿色和平。 */
  const veil0 = (typeof NODEGRAPH !== 'undefined') && NODEGRAPH.intelVeiled(p);
  const cardRows = others.filter(c=>c.alive).map(function(c){
    let r = DIPLO.get(G,p.id,c.id);
    if(veil0 && r < 0) r = Math.max(0, Math.round(r*0.3));
    const atW = DIPLO.atWar(G,p.id,c.id);
    const adj = (typeof GEO !== 'undefined') && GEO.adjacent(p.id,c.id);
    const risk = atW ? 100 : Math.round(DIPLO.warRisk(G,p,c));
    const score = (atW?1e6:0) + (adj?1e4:0) + Math.abs(r);
    return {c: c, r: r, risk: risk, adj: adj, atW: atW, score: score};
  }).sort((a,b)=>b.score-a.score).slice(0,8);

  /* M68 AI 劣势求援：同阵营盟国要 20 库，应允关系+30并登记援助，回绝关系−10 */
  let reqHtml = '';
  if(G.requests && G.requests.length){
    G.requests.forEach(function(r,i){
      const from = G.countries.find(c=>c.id===r.from);
      reqHtml += '<div class="dcard" style="padding:6px 8px;margin:4px 0;border:1px solid var(--gold);border-radius:6px">'+
        '<div style="font-size:11px">📢 '+(from?from.name:r.from)+' 求援：给 '+r.ask+' 国库，关系将达同盟，战后分赃</div>'+
        '<div style="display:flex;gap:6px;margin-top:4px">'+
        '<button class="act" data-req="'+i+'" data-acc="1" style="padding:1px 8px;font-size:10px">应允（'+r.ask+'库）</button>'+
        '<button class="act" data-req="'+i+'" data-acc="0" style="padding:1px 8px;font-size:10px">回绝</button></div></div>';
    });
  }
  /* M67 全面战争警告：10 年内必须站队，选错引爆世界大战 */
  let proxyHtml = reqHtml;
  if(G.globalAlert){
    proxyHtml += '<div style="padding:8px;border:1px solid var(--red);border-radius:6px;margin:4px 0;background:rgba(168,38,27,.1)">'+
      '<div style="font-size:12px;color:var(--red)">🚨 全面战争警告：'+G.globalAlert.turns+' 年内必须站队！</div>'+
      '<div style="display:flex;gap:6px;margin-top:4px">'+
      '<button class="act" data-stance="join" style="padding:2px 10px;font-size:11px">选边站队</button>'+
      '<button class="act" data-stance="neutral" style="padding:2px 10px;font-size:11px">宣布中立</button></div></div>';
  }
  /* M66 代理人战争：他国交战，玩家不下场，年贴2库选边，胜战分红15库 */
  if(G.war) Object.keys(G.war).forEach(function(k){
    const w = G.war[k];
    if(w.a===p.id || w.b===p.id) return;
    const A = G.countries.find(c=>c.id===w.a), B = G.countries.find(c=>c.id===w.b);
    if(!A||!B) return;
    const done = G.proxy && G.proxy[k];
    proxyHtml += '<div class="dcard" style="padding:6px 8px;margin:4px 0;border:1px solid var(--line);border-radius:6px">'+
      '<div style="font-size:11px">⚔ 代理人战争：'+A.name+' ↔ '+B.name+'（第'+w.t+'年）</div>'+
      (done ? '<div style="font-size:10px;color:var(--gold)">已援助 '+(G.proxy[k].side===w.a?A.name:B.name)+'，等待胜战分红</div>'
        : '<div style="display:flex;gap:6px;margin-top:4px">'+
          '<button class="act" data-proxy="'+k+'" data-side="'+w.a+'" style="padding:1px 8px;font-size:10px">支援'+A.name+'(年2库)</button>'+
          '<button class="act" data-proxy="'+k+'" data-side="'+w.b+'" style="padding:1px 8px;font-size:10px">支援'+B.name+'(年2库)</button></div>')+
      '</div>';
  });

  /* M73/M74 国际声望 / 世界紧张度 / 联合国投票否决 / 条约 / 退群 */
  const prest = p.globalPrestige==null ? 50 : p.globalPrestige;
  const tension = G.worldTension||0;
  const tgt = G.countries.find(c=>c.id===DIP_TARGET);
  const isP5 = (typeof UN!=='undefined') && UN.isP5(p.id);
  let unHtml = '<div class="dcard" style="padding:6px 8px;margin:4px 0;border:1px solid var(--line);border-radius:6px;background:var(--paper2)">'+
    '<div style="font-size:11.5px">🌐 国际声望 <b style="color:'+(prest>=60?'var(--green)':(prest<20?'var(--red)':'var(--gold)'))+'">'+Math.round(prest)+'</b>'+
    ' ｜ 世界紧张度 <b style="color:'+(tension>70?'var(--red)':'var(--ink2)')+'">'+Math.round(tension)+'</b>'+
    (isP5?' ｜ <b style="color:var(--gold)">安理会常任理事国（有否决权）</b>':' ｜ 非五常（提案需拉拢常任）')+
    (G.unMember===false?' ｜ <b style="color:var(--red)">已退出联合国</b>':'')+
    (tension>70?'（紧张爆表，中立国向你离心）':'')+'</div>';
  /* M74 AI 提案待决：玩家五常可否决，或放任表决 */
  if(G.unPending){
    const pr = G.countries.find(c=>c.id===G.unPending.proposer);
    unHtml += '<div style="margin-top:4px;padding:4px 6px;border:1px solid var(--red);border-radius:5px;background:rgba(168,38,27,.08)">'+
      '<div style="font-size:11px;color:var(--red)">⚠ '+(pr?pr.name:G.unPending.proposer)+' 已在安理会发起对你的制裁提案！</div>'+
      '<div style="display:flex;gap:6px;margin-top:4px">'+
      (isP5?'<button class="act" data-unveto="1" style="padding:2px 10px;font-size:10.5px">行使一票否决（声望−20）</button>'
        :'<span style="font-size:10px;color:var(--ink2)">你无常任否决权，只能放任表决</span>')+
      '<button class="act" data-undismiss="1" style="padding:2px 10px;font-size:10.5px">放任大会表决</button></div></div>';
  }
  /* M75 买选票：20 国库买通未买的五常 */
  G.boughtVotes = G.boughtVotes || {};
  const buyable = UN.P5.filter(pid=>pid!==p.id && !G.boughtVotes[pid]);
  if(G.unMember!==false && buyable.length){
    unHtml += '<div style="margin-top:4px;font-size:10.5px;color:var(--ink2)">🪙 收买五常选票（20 国库/票，买通即投赞成）：</div><div style="display:flex;gap:5px;margin-top:3px;flex-wrap:wrap">';
    buyable.forEach(pid=>{
      const pc = G.countries.find(c=>c.id===pid);
      unHtml += '<button class="act" data-buyp5="'+pid+'" style="padding:2px 8px;font-size:10px">买通'+(pc?pc.name:pid)+'(20库)</button>';
    });
    unHtml += '</div>';
  }
  /* M75 拥核库存 + 核按钮（仅对敌交战目标） */
  if((p.nukes||0) > 0){
    const atWarT = tgt && DIPLO.atWar(G,p.id,tgt.id);
    unHtml += '<div style="margin-top:4px;font-size:10.5px;color:var(--red)">☢ 核弹库存 '+p.nukes+' 枚'+(atWarT?'：<button class="act" data-nuke="1" style="padding:2px 10px;font-size:10.5px;color:var(--red)">按下核按钮轰击 '+tgt.name+'</button>':'（仅交战目标可打击）')+'</div>';
  }
  /* M75 被制裁反制：妥协 / 爆兵 */
  if(p.sanctioned){
    unHtml += '<div style="margin-top:4px;padding:4px 6px;border:1px solid var(--red);border-radius:5px;background:rgba(168,38,27,.08)">'+
      '<div style="font-size:11px;color:var(--red)">你正被全球制裁，外交成功率折半：</div>'+
      '<div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap">'+
      '<button class="act" data-compromise="1" style="padding:2px 10px;font-size:10.5px">对外妥协（赔款25库换解除）</button>'+
      '<button class="act" data-militarize="1" style="padding:2px 10px;font-size:10.5px">疯狂爆兵（军力+25，GDP−10%）</button></div></div>';
  }
  if(G.unMember!==false){
    if(prest<20){
      unHtml += '<div style="font-size:10.5px;color:var(--red);margin-top:3px">声望崩塌，你已被踢出国际群聊，无人响应你的提案。</div>';
    } else if(prest>=60 && tgt && tgt.alive){
      unHtml += '<div style="margin-top:4px"><button class="act" data-unvote="1" style="padding:2px 10px;font-size:10.5px">牵头制裁 '+tgt.name+'（'+(isP5?'10PC':'8PC 拉拢五常')+'，进安理会投票）</button></div>';
    } else {
      unHtml += '<div style="font-size:10.5px;color:var(--ink2);margin-top:3px">声望≥60 可牵头联合国制裁提案。</div>';
    }
    /* M74 条约：对当前目标签互不侵犯/贸易互惠/核不扩散 */
    if(tgt && tgt.alive){
      const tr = (typeof UN!=='undefined') ? UN.getTreaty(G,p.id,tgt.id) : null;
      unHtml += '<div style="margin-top:4px;font-size:10.5px">条约：'+(tr?('《'+UN.TREATY_NAME[tr.type]+'》（'+tr.since+'年）'):'无')+'</div>';
      unHtml += '<div style="display:flex;gap:6px;margin-top:3px;flex-wrap:wrap">'+
        '<button class="act" data-treaty="nap" style="padding:2px 8px;font-size:10px">互不侵犯</button>'+
        '<button class="act" data-treaty="trade" style="padding:2px 8px;font-size:10px">贸易互惠</button>'+
        '<button class="act" data-treaty="npt" style="padding:2px 8px;font-size:10px">核不扩散(2020s)</button></div>';
      unHtml += '<div style="margin-top:4px"><button class="act" data-unleave="1" style="padding:2px 10px;font-size:10px;color:var(--red)">退出联合国（豁免制裁，声望清零）</button></div>';
    }
  } else {
    unHtml += '<div style="margin-top:4px"><button class="act" data-rejoin="1" style="padding:2px 10px;font-size:10.5px">重返联合国（30PC+40库，安理会多数放行）</button></div>';
  }
  unHtml += '</div>';

  const cardBox = document.getElementById('dipCards');
  if(cardBox){
    cardBox.innerHTML = unHtml + proxyHtml + cardRows.map(function(x){
      const r = x.r;
      const relCol = r>=20 ? 'var(--green)' : (r<=-20 ? 'var(--red)' : 'var(--gold)');
      const relW = Math.max(4, Math.min(100, (r+100)/2));
      const milW = Math.max(3, Math.min(100, x.c.mil));
      const riskTxt = x.atW ? '交战' : (x.risk>=60?'高危':(x.risk>=30?'紧张':'安稳'));
      const riskCol = x.atW ? 'var(--red)' : (x.risk>=60?'var(--red)':(x.risk>=30?'var(--gold)':'var(--green)'));
      const sel = x.c.id===DIP_TARGET ? 'outline:2px solid var(--gold);' : '';
      return '<button class="dcard" data-t="'+x.c.id+'" style="flex:1 1 150px;max-width:210px;text-align:left;padding:9px 10px;background:var(--paper2);border:1px solid var(--line);border-radius:8px;'+sel+'cursor:pointer">'+
        '<div style="display:flex;justify-content:space-between;font-weight:bold;font-size:12.5px">'+x.c.name+
          '<span style="color:'+riskCol+';font-size:10.5px">'+riskTxt+'</span></div>'+
        '<div style="font-size:10px;color:var(--ink2);margin:2px 0 4px">'+regimeLabel(x.c.regime)+
          (x.adj?' · 接壤':'')+(x.atW?' · 交战中':'')+'</div>'+
        '<div style="height:5px;background:var(--paper3);border-radius:3px;margin:3px 0"><i style="display:block;height:5px;width:'+relW+'%;background:'+relCol+';border-radius:3px"></i></div>'+
        '<div style="font-size:10px;color:var(--ink2)">关系 '+(r>0?'+':'')+Math.round(r)+' ｜ 军力 '+fmt(x.c.mil,1)+(veil0?'（情报存疑）':'')+'</div>'+
      '</button>';
    }).join('');
    Array.prototype.forEach.call(cardBox.querySelectorAll('.dcard'), function(b){
      b.onclick = function(){ DIP_TARGET = b.dataset.t; renderDiplo(); };
    });
    $$('#dipCards [data-proxy]').forEach(b=>b.onclick=()=>{
      const r = WAR.support(G, p.id, b.dataset.proxy, b.dataset.side);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
    $$('#dipCards [data-stance]').forEach(b=>b.onclick=()=>{
      const r = GLOBAL.stance(G, b.dataset.stance);
      toast(r.msg,!r.ok); saveGame(); renderAll();
    });
    $$('#dipCards [data-req]').forEach(b=>b.onclick=()=>{
      const r = WAR.respondRequest(G, +b.dataset.req, b.dataset.acc==='1');
      toast(r.msg,!r.ok); saveGame(); renderAll();
    });
    $$('#dipCards [data-unvote]').forEach(b=>b.onclick=()=>{
      const r = DIPLO.unVote(G, DIP_TARGET);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
    $$('#dipCards [data-unveto]').forEach(b=>b.onclick=()=>{
      const r = UN.vetoPending(G);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
    $$('#dipCards [data-undismiss]').forEach(b=>b.onclick=()=>{
      const r = UN.dismissPending(G);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
    $$('#dipCards [data-treaty]').forEach(b=>b.onclick=()=>{
      const r = UN.signTreaty(G, p.id, DIP_TARGET, b.dataset.treaty);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
    $$('#dipCards [data-unleave]').forEach(b=>b.onclick=()=>{
      const r = UN.leave(G);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
    $$('#dipCards [data-buyp5]').forEach(b=>b.onclick=()=>{
      const r = UN.buyVote(G, p.id, b.dataset.buyp5);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
    $$('#dipCards [data-rejoin]').forEach(b=>b.onclick=()=>{
      const r = UN.rejoin(G);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
    $$('#dipCards [data-nuke]').forEach(b=>b.onclick=()=>{
      const r = UN.nukeStrike(G, DIP_TARGET);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
    $$('#dipCards [data-compromise]').forEach(b=>b.onclick=()=>{
      const r = UN.compromise(G);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
    $$('#dipCards [data-militarize]').forEach(b=>b.onclick=()=>{
      const r = UN.militarize(G);
      toast(r.msg,!r.ok); if(r.ok) saveGame(); renderAll();
    });
  }
  /* 旧目标列表同步（隐藏兜底） */
  const oldT = document.getElementById('dipTargets');
  if(oldT){
    oldT.innerHTML = cardRows.map(x=>'<button class="dt" data-t="'+x.c.id+'">'+x.c.name+'</button>').join('');
    Array.prototype.forEach.call(oldT.querySelectorAll('.dt'), b=>{ b.onclick=()=>{DIP_TARGET=b.dataset.t;renderDiplo();}; });
  }

  const mp = document.getElementById('map');
  if(mp && typeof renderMap === 'function'){
    /* M40 真实世界地图为底，战时首都连线叠加在国形之上；
       M41 节点物理锚点钉在板块内，占领变红。
       M55 地图模式：政治/外交/经济/战区，按钮切换 G.mapMode。 */
    renderMap(mp, G.countries, function(a,b){ return DIPLO.get(G,a,b); },
      p.id, DIP_TARGET, function(id){ G._browsedMap = true; DIP_TARGET = id; renderDiplo(); },
      {mode: G.mapMode || 'diplo', G:G, onSelf: openFocusPanel});
    if(typeof MAP !== 'undefined' && MAP.overlayWar) MAP.overlayWar(mp, G, p.id);
    if(typeof MAP !== 'undefined' && MAP.overlayTrade) MAP.overlayTrade(mp, G, p.id);
    if(typeof MAP !== 'undefined' && MAP.overlayTroops) MAP.overlayTroops(mp, G, p.id);
    if(typeof MAP !== 'undefined' && MAP.overlaySupply) MAP.overlaySupply(mp, G, p.id);
  }
  /* M55 地图模式按钮高亮 */
  $$('.mapmode').forEach(function(b){
    const on = (G.mapMode||'diplo') === b.dataset.mm;
    b.style.outline = on ? '2px solid var(--gold)' : 'none';
    b.onclick = function(){ G.mapMode = b.dataset.mm; saveGame(); renderAll(); };
  });

  document.getElementById('dipAp').textContent = '外交点 ' + (G.diploAp||0) + ' / 1';

  const t = others.find(c=>c.id===DIP_TARGET);
  const realR = DIPLO.get(G,p.id,t.id);
  const veil = (typeof NODEGRAPH !== 'undefined') && NODEGRAPH.intelVeiled(p);
  /* M43 粉饰：蒙蔽时关系报成不低于 0、战争风险清零、对方军力压到六成 */
  const showR = veil ? Math.max(0, realR) : realR;
  const showRisk = veil ? 0 : Math.round(DIPLO.warRisk(G,p,t));
  const showMil = veil ? Math.round(t.mil*0.6) : Math.round(t.mil);
  const atW = DIPLO.atWar(G,p.id,t.id);
  const geo = (typeof GEO !== 'undefined') ? GEO.geoTag(G,p.id,t.id) : '';
  document.getElementById('dipInfo').setAttribute('data-tip','外交面板：关系值 −100 到 +100，低于 −60 是宿敌，高于 +20 是盟友；战争风险按关系与军力估算。近臣在朝时这些数字可能被粉饰。');
  document.getElementById('dipInfo').innerHTML =
    '关系 <b>'+(showR>0?'+':'')+showR+'</b> ｜ 战争风险 <b>'+showRisk+'%</b> ｜ <span class="rv">'+geo+'</span><br>'+
    '对方：'+regimeLabel(t.regime)+' ｜ 军力 '+fmt(showMil,1)+' ｜ 稳定 '+fmt(t.stab,1)+
    (atW?' <b>· 交战中</b>':'') + (veil?' <b>⚠ 情报存疑</b>':'');

  let warBtn = '';
  if(typeof WAR !== 'undefined'){
    if(atW){
      warBtn = '<button class="da" data-w="peace"><span class="n">议和</span>'+
        '<span class="e">按当前战线谈条件，止损要趁早</span></button>';
    } else {
      const cw = WAR.canDeclare(G, p, t);
      warBtn = '<button class="da" data-w="war" '+(cw.ok?'':'disabled')+
        ' title="'+(cw.ok?'对 '+t.name+' 宣战':cw.why)+'">'+
        '<span class="n">宣战</span><span class="e">'+
        (cw.ok?'关系已破裂，可发动战争':cw.why)+'</span></button>';
    }
  }
  document.getElementById('dipActs').innerHTML =
    DIPLO.available(G,t).map(function(it){
      return '<button class="da" data-a="'+it.act.id+'" '+(it.ok?'':'disabled')+
        ' title="'+(it.ok?it.act.ef:it.why)+'">'+
        '<span class="n">'+it.act.n+'</span>'+
        '<span class="e">'+(it.ok?it.act.ef:it.why)+'</span></button>';
    }).join('') + warBtn;

  Array.prototype.forEach.call(document.querySelectorAll('#dipTargets .dt'), function(b){
    b.onclick = function(){ DIP_TARGET = b.dataset.t; renderDiplo(); };
  });
  Array.prototype.forEach.call(document.querySelectorAll('#dipActs .da'), function(b){
    b.onclick = function(){
      let res;
      if(b.dataset.w === 'war'){
        openCBPick(DIP_TARGET);
      }
      else if(b.dataset.w === 'peace') openPeaceConf(DIP_TARGET);
      else                            res = DIPLO.exec(G, b.dataset.a, DIP_TARGET);
      toast(res.msg, !res.ok);
      if(res.ok) saveGame();
      renderAll();
    };
  });
}

/* M55 点自己的地块：拉到国策（建设）面板 */
function openFocusPanel(){
  const el = document.getElementById('focusBody');
  if(!el) return;
  el.scrollIntoView({behavior:'smooth', block:'center'});
  el.style.outline = '2px solid var(--gold)';
  setTimeout(function(){ el.style.outline = ''; }, 1200);
}

/* ---------- M57 宣战理由选择：开战先选名目，再进战争 ---------- */
let CB_TARGET = null;
function openCBPick(targetId){
  CB_TARGET = targetId;
  const t = G.countries.find(c=>c.id===targetId);
  document.getElementById('cbName').textContent = '对 '+(t?t.name:'?')+' 宣战 · 选个名目';
  const p = player();
  const revenge = WAR.hasGrudge(G, p.id, targetId);
  const cbHtml = WAR.CB_LIST.map(cb=>
    '<button class="choice" data-cb="'+cb.id+'"><span class="cl">'+cb.n+'</span><span class="ce">'+cb.desc+'（和平会议需 '+cb.cost+' 战绩分）</span></button>'
  ).join('');
  const revHtml = revenge
    ? '<button class="choice" data-cb="revenge" style="outline:2px solid var(--red)"><span class="cl">⚔ '+WAR.REVENGE_CB.n+'</span><span class="ce">'+WAR.REVENGE_CB.desc+'（旧怨在身，同仇敌忾）</span></button>'
    : '';
  document.getElementById('cbChoices').innerHTML = revHtml + cbHtml;
  $$('#cbChoices .choice').forEach(b=> b.onclick=()=>{
    const cb = b.dataset.cb==='revenge' ? WAR.REVENGE_CB : WAR.cbById(b.dataset.cb);
    const r = WAR.declare(G, player().id, CB_TARGET, cb);
    toast(r.msg, !r.ok);
    document.getElementById('cbModal').classList.remove('on');
    if(r.ok){ saveGame(); openWarCmd(); }
    renderAll();
  });
  document.getElementById('cbModal').classList.add('on');
}

/* ---------- M57/M56 和平会议：战绩分池逐条累加换条款，可分期付款 ---------- */
let PC_PICKS = {};
let PC_MENU = [], PC_SCORE = 0;
function pcBudgetLine(){
  const spent = PC_MENU.filter(d=>PC_PICKS[d.id]).reduce((s,d)=>s+d.cost,0);
  const over = spent - PC_SCORE;
  const col = over > 40 ? 'var(--red)' : (over > 0 ? '#c97a00' : 'var(--green)');
  return '已选条款 <b>'+spent+'</b> / 战绩 <b>'+PC_SCORE+'</b>' +
    (over>0 ? '（超支 '+over+'，'+(over<=40?'可分期付款':'额度兜不住')+'）' : '（额度内）');
}
function openPeaceConf(targetId){
  const info = WAR.conferenceInfo(G, player().id, targetId);
  if(!info.ok){ toast(info.msg,true); return; }
  PC_PICKS = {}; PC_SCORE = info.score;
  document.getElementById('pcName').textContent = '与 '+info.enemy+' 议和 · 第 '+info.years+' 年';
  const frenzyTag = info.frenzy ? ' <b style="color:var(--red)">⚔ 战争狂热：双方战力 +20%，不得白色和平</b>' : '';
  document.getElementById('pcText').innerHTML = '战绩分数 <b>'+info.score+'</b> ｜ 战线 '+info.front+' ｜ 宣战理由：'+info.casus+frenzyTag+
    '<br>逐条累加选条款，总价不能超过战绩分；超支可勾选分期付款。<span id="pcBudget" style="color:var(--green)">'+pcBudgetLine()+'</span>';
  PC_MENU = WAR.conferenceDemands(G, player().id, targetId).map(d=>{
    if(d.id==='white' && info.frenzy) return Object.assign({}, d, {on:false});
    return d;
  });
  document.getElementById('pcChoices').innerHTML = PC_MENU.map(d=>
    '<label class="choice" style="display:flex;gap:8px;align-items:center;'+(d.on?'':'opacity:.45;pointer-events:none')+'">'+
    '<input type="checkbox" data-pc="'+d.id+'" '+(d.id==='white'&&!info.frenzy?'checked':'')+' '+(d.on?'':'disabled')+'>'+
    '<span class="cl">'+d.n+'（'+d.cost+'分）</span><span class="ce">'+d.desc+'</span></label>'
  ).join('');
  PC_PICKS.white = !info.frenzy;
  $$('#pcChoices input[data-pc]').forEach(cb=> cb.onchange=()=>{
    PC_PICKS[cb.dataset.pc]=cb.checked;
    const el = document.getElementById('pcBudget');
    if(el) el.innerHTML = pcBudgetLine();
  });
  document.getElementById('pcSign').onclick=()=>{
    const picks = Object.keys(PC_PICKS).filter(k=>PC_PICKS[k]);
    if(!picks.length) picks.push('white');
    const inst = document.getElementById('pcInstall') && document.getElementById('pcInstall').checked;
    const r = WAR.signPeace(G, player().id, targetId, picks, {installment:inst});
    toast(r.msg, !r.ok);
    document.getElementById('peaceModal').classList.remove('on');
    if(r.ok){ saveGame(); renderAll(); }
  };
  document.getElementById('pcCancel').onclick=()=> document.getElementById('peaceModal').classList.remove('on');
  document.getElementById('peaceModal').classList.add('on');
}

/* M60 战时代差与伤亡行 */
function warGapLine(G, p, w){
  if(typeof TECH === 'undefined') return '';
  const e = G.countries.find(c=>c.id===w.enemy);
  if(!e) return '';
  const g = TECH.gap(p, e);
  const gapTxt = g>=1 ? '我方领先一代（战力 ×1.5 碾压）' : (g<=-1 ? '敌方领先一代（我方挨打 ×1.5）' : '技术持平');
  return '<br>科技代差：'+gapTxt+' ｜ 累计伤亡 我方 '+(w.myCas||0)+' 万 / 敌方 '+(w.foeCas||0)+' 万';
}

/* ---------- M48 战时指挥面板：手动分配兵力 / 借债 / 撤退 ---------- */
function openWarCmd(){
  const p = player();
  const s = WAR.status(G, p);
  if(!s.wars.length) return;
  const w = s.wars[0];
  const cinfo = WAR.conferenceInfo(G, p.id, w.enemy);
  document.getElementById('wcName').textContent = '对 ' + w.name + ' 作战 · 第 ' + w.years + ' 年 · ' + w.advantage;
  document.getElementById('wcText').innerHTML =
    '战线 ' + w.front + '（' + w.advantage + '），战绩 <b>' + (cinfo.ok?cinfo.score:0) + '</b>，累计战费 ' + fmt(w.myDrain,1) + '。'+
    '国库 ' + fmt(p.treasury,1) + '。年度计划只生效一年，打完这一年再议。' +
    warGapLine(G, p, w) +
    (G.warExhaustion ? '<br>厌战度 <b>'+Math.round(G.warExhaustion)+'</b>（>60 动乱狂飙，>80 被迫议和）' : '');
  document.getElementById('wcChoices').innerHTML =
    '<button class="choice" data-wc="assault"><span class="cl">集中强攻要塞</span><span class="ce">战线 +14，我军军力 −4；硬碰硬，赢面大代价大</span></button>'+
    '<button class="choice" data-wc="encircle"><span class="cl">分兵包抄侧翼</span><span class="ce">战线 +8，敌军军力 −3；慢一点，切他后路</span></button>'+
    '<button class="choice" data-wc="tactic:blitz"><span class="cl">⚡ 闪电战</span><span class="ce">当年战力 ×1.5，国库再耗 6、战损翻倍；缺油不可用</span></button>'+
    '<button class="choice" data-wc="tactic:attrition"><span class="cl">⚙ 消耗战（绞肉机）</span><span class="ce">双方战力减半，敌方每年 +5 厌战、+3 动乱；大国拖垮小国</span></button>'+
    '<button class="choice" data-wc="tactic:scorch"><span class="cl">🔥 焦土政策</span><span class="ce">撤退焚毁工厂（工业 −3），敌方占了还得倒贴维稳</span></button>'+
    '<button class="choice" data-wc="tactic:guerrilla"><span class="cl">🌿 游击战</span><span class="ce">战力仅 0.3，敌军每年掉军力补给、+10 厌战；弱国专属</span></button>'+
    '<button class="choice" data-wc="borrow"><span class="cl">战时举债</span><span class="ce">国库 +25，债务 +28；没钱打仗就先借钱</span></button>'+
    '<button class="choice" data-wc="retreat"><span class="cl">撤军议和</span><span class="ce">按当前战线立刻停火，止损保命</span></button>';
  Array.prototype.forEach.call(document.querySelectorAll('#wcChoices .choice'), function(b){
    b.onclick = function(){
      const wc = b.dataset.wc;
      const res = wc.indexOf('tactic:')===0
        ? WAR.setTactic(G, p.id, wc.slice(7))
        : WAR.issuePlan(G, p.id, wc);
      toast(res.msg, !res.ok);
      document.getElementById('warCmd').classList.remove('on');
      if(res.ok){ saveGame(); renderAll(); }
    };
  });
  document.getElementById('warCmd').classList.add('on');
}

/* M45 聚光灯强制教程：开局三步，点完才放行自由操作 */
/* M92 废除强制聚光灯灰罩：不再压暗全屏、不锁点击、不逼玩家点高亮目标。
   改成右下角非阻塞的「新手三步」清单，做了哪步自动打勾，随时可跳过引导。 */
const SPOT = {
  step: 0,
  dismissed: false,
  steps: [
    {tip:'给「基建投资」立一项国策打底（国策树里点立项，只看详情不算）', done:function(){ const p=player(); return !!(p && p.focus && p.focus.active); }},
    {tip:'去内阁召见一位大臣，看清谁忠谁奸', done:function(){ return !!(typeof G!=='undefined' && G && G._metMinister); }},
    {tip:'在地图上点一个邻国，看看外交关系', done:function(){ return !!(typeof G!=='undefined' && G && G._browsedMap); }}
  ],
  start(){ this.dismissed = false; this._suspended = null; this.step = 0; this.show(); },
  /* 跳过按钮委托绑定一次，重绘后也能一键退出 */
  bindSkip(){
    if(this._skipBound || typeof document === 'undefined') return;
    this._skipBound = true;
    document.addEventListener('click', (e)=>{
      const b = e.target && e.target.closest ? e.target.closest('#spotSkip') : null;
      if(b) this.skip();
    });
  },
  show(){
    this.bindSkip();
    /* 灰罩永久关闭：spotlight 只许 display:none，绝不压暗画面、不吃点击 */
    const mask = document.getElementById('spotlight'), tip = document.getElementById('spotTip');
    if(mask) mask.style.display = 'none';
    if(!tip) return;
    tip.style.display = 'block';
    tip.style.left = 'auto'; tip.style.right = '12px'; tip.style.bottom = '12px';
    tip.style.transform = 'none'; tip.style.maxWidth = '300px';
    this.renderList();
  },
  renderList(){
    const tip = document.getElementById('spotTip');
    if(!tip) return;
    tip.style.color = 'var(--ink)';
    const rows = this.steps.map((s)=>{
      const done = s.done ? !!s.done() : false;
      const mark = done ? '✅' : '☐';
      return '<div style="font-size:12px;line-height:1.9;color:var(--ink)">'+mark+' '+(s.tip||'')+'</div>';
    }).join('');
    tip.innerHTML = '<div style="font-size:11px;color:var(--gold);margin-bottom:4px">新手三步 · 不挡操作</div>' + rows +
      ' <button id="spotSkip" style="margin-left:8px;padding:2px 10px;font-size:11px;cursor:pointer">跳过引导</button>';
  },
  skip(){ this.step = this.steps.length; this.dismissed = true; this._suspended = null; this.hide(); },
  advance(){ this.step++; if(this.step < this.steps.length) this.show(); else this.hide(); },
  clear(){},
  hide(){ const t=document.getElementById('spotTip'); if(t)t.style.display='none'; const m=document.getElementById('spotlight'); if(m)m.style.display='none'; },
  poll(){
    if(this.dismissed) return;
    let all = true;
    this.steps.forEach((s)=>{ if(s.done && s.done()){ s._done = true; } else { all = false; } });
    if(all){ this.hide(); return; }
    this.renderList();
  },
  suspend(){ this._suspended = this.step; this.hide(); },
  resume(){ if(this.dismissed) return; if(this._suspended != null){ this.step = this._suspended; this._suspended = null; this.show(); } }
};

/* ---------- 建国器 ---------- */
const CREATOR_PARAMS = [
  {k:'ind',  n:'工业基础', lo:'薄弱', hi:'完整'},
  {k:'agr',  n:'农业基础', lo:'脆弱', hi:'充足'},
  {k:'tech', n:'科技水平', lo:'落后', hi:'前沿'},
  {k:'mil',  n:'军事力量', lo:'薄弱', hi:'强盛'},
  {k:'corr', n:'腐败程度', lo:'清廉', hi:'系统性寻租'},
  {k:'open', n:'信息开放', lo:'封闭', hi:'开放'},
  {k:'coh',  n:'社会凝聚', lo:'原子化', hi:'高度整合'},
  {k:'legit',n:'起始合法性', lo:'脆弱', hi:'稳固'}
];

let CUR = {};

function openCreator(){
  const sel = $('#mCountry');
  const list = (typeof NATIONS !== 'undefined') ? NATIONS : [];
  sel.innerHTML = list.map(function(n){
    return '<option value="'+n.en+'">'+n.cn+' · '+regimeLabel(n.regime)+'</option>';
  }).join('');

  const first = list[0] || {en:'X', cn:'本国', regime:'unitary_syncretic', ind:45, agr:50, tech:40, mil:45};
  sel.value = first.en;
  loadNation(first);

  buildSliders();
  syncSliders();
  $('#creator').classList.add('on');
}

function loadNation(n){
  CUR = {
    ind: n.ind, agr: n.agr, tech: n.tech, mil: n.mil,
    corr: 50, open: 50, coh: 50, legit: 50
  };
}

function buildSliders(){
  $('#mSliders').innerHTML = CREATOR_PARAMS.map(function(p){
    return '<div class="sl"><div class="top"><span>'+p.n+
      '</span><b id="sv_'+p.k+'">'+CUR[p.k]+'</b></div>'+
      '<input type="range" min="0" max="100" value="'+CUR[p.k]+'" data-k="'+p.k+'">'+
      '<div class="hint">'+p.lo+' ←→ '+p.hi+'</div></div>';
  }).join('');

  $$('#mSliders input').forEach(function(r){
    r.addEventListener('input', function(){
      CUR[r.dataset.k] = +r.value;
      $('#sv_'+r.dataset.k).textContent = r.value;
    });
  });
}

function syncSliders(){
  CREATOR_PARAMS.forEach(function(p){
    const r = $('#mSliders input[data-k="'+p.k+'"]');
    if(r){ r.value = CUR[p.k]; $('#sv_'+p.k).textContent = CUR[p.k]; }
  });
}

/* ---------- M78 五维雷达 SVG ---------- */
function m78RadarSVG(radar){
  const cx=120, cy=118, R=78, N=5;
  const pt = function(i, v){
    const ang = (-90 + i*72) * Math.PI/180;
    const rr = R * (v/100);
    return [cx + rr*Math.cos(ang), cy + rr*Math.sin(ang)];
  };
  let grid = '';
  [0.25,0.5,0.75,1].forEach(function(k){
    const pts = [];
    for(let i=0;i<N;i++){ const q=pt(i,k*100); pts.push(q[0].toFixed(1)+','+q[1].toFixed(1)); }
    grid += '<polygon points="'+pts.join(' ')+'" fill="none" stroke="var(--line)" stroke-width="0.6"/>';
  });
  const data = radar.axes.map(function(a,i){ return pt(i,a.v); });
  const dataPts = data.map(function(q){ return q[0].toFixed(1)+','+q[1].toFixed(1); }).join(' ');
  let labels = '';
  radar.axes.forEach(function(a,i){
    const q = pt(i,100), lq = pt(i,118);
    labels += '<text x="'+lq[0].toFixed(1)+'" y="'+lq[1].toFixed(1)+'" font-size="10" fill="var(--ink2)" text-anchor="middle">'+a.n+' '+Math.round(a.v)+'</text>';
    labels += '<text x="'+lq[0].toFixed(1)+'" y="'+(lq[1]+11).toFixed(1)+'" font-size="8" fill="var(--ink3,#888)" text-anchor="middle">'+a.l+'</text>';
  });
  return '<svg viewBox="0 0 240 236" width="240" height="236" style="margin:0 auto;display:block">'+
    grid +
    '<polygon points="'+dataPts+'" fill="rgba(212,175,55,0.28)" stroke="var(--gold,#d4af37)" stroke-width="1.5"/>'+
    labels + '</svg>';
}

/* ---------- 结局 ---------- */
function showEnd(){
  const r = finalReport();
  $('#endTag').textContent = '三十年后 · ' + G.year;
  /* M85 专属终局称号：历史终结 / 世界经济皇帝 */
  if(G._ending && G._ending.title){
    $('#endTitle').textContent = '【'+G._ending.title+'】 '+r.title;
    $('#endVerdict').textContent = G._ending.desc + ' —— ' + r.verdict;
  } else {
    $('#endTitle').textContent = r.title;
    $('#endVerdict').textContent = r.verdict;
  }
  $('#endStats').innerHTML =
    '<div class="es"><span>GDP 增长</span><b>'+fmt(r.gdpGrowth,0)+'%</b></div>'+
    '<div class="es"><span>最终 GDP</span><b>'+fmt(r.finalGdp,0)+'</b></div>'+
    '<div class="es"><span>稳定度</span><b>'+fmt(r.finalStab,0)+'</b></div>'+
    '<div class="es"><span>合法性</span><b>'+fmt(r.finalLegit,0)+'</b></div>'+
    '<div class="es"><span>腐败</span><b>'+fmt(r.finalCorr,0)+'</b></div>'+
    '<div class="es"><span>科技</span><b>'+fmt(r.finalTech,0)+'</b></div>'+
    '<div class="es"><span>债务</span><b>'+fmt(r.finalDebt,0)+'</b></div>'+
    '<div class="es"><span>存活国家</span><b>'+r.aliveCount+'</b></div>';

  /* M78 五维雷达图：三十年截面，右极为该轴的扩张端 */
  const rc = document.getElementById('endRadar');
  if(rc) rc.innerHTML = r.radar ? m78RadarSVG(r.radar) : '';

  /* M78 任务四：中央墓志铭 */
  const ep = document.getElementById('endEpitaph');
  if(ep) ep.textContent = r.epitaph || '';

  /* M78 任务三：国家编年史表 */
  /* M83 终局雷达下抽3年金句滚动排版 */
  var rollHtml = '';
  if(G.chronicleLog && G.chronicleLog.length){
    var pool = G.chronicleLog.slice(), picks = [];
    while(picks.length<3 && pool.length){ var ri=Math.floor(Math.random()*pool.length); picks.push(pool.splice(ri,1)[0]); }
    rollHtml = '<b style="font-family:var(--mono);font-size:10px;letter-spacing:.14em;color:var(--gold,#d4af37)">史诗长卷 · 三十年金句</b>' +
      picks.map(function(pk){ return '<div style="font-style:italic;font-size:12.5px;line-height:1.9;color:var(--ink2);margin:3px 0"><span style="color:var(--gold,#d4af37)">'+pk.year+'</span> 「'+pk.text+'」</div>'; }).join('');
  }
  const ch = document.getElementById('endChronicle');
  if(ch && r.chronicle && r.chronicle.length){
    ch.innerHTML = rollHtml + '<b style="font-family:var(--mono);font-size:10px;letter-spacing:.14em;color:var(--ink2)">国家编年史 · 三十年极端行为录</b>' +
      r.chronicle.map(function(row){
        return '<div style="display:flex;justify-content:space-between;gap:12px;font-size:12.5px;line-height:2;border-bottom:1px dashed var(--line)">' +
          '<span style="color:var(--ink2);min-width:64px">'+row.k+'</span>' +
          '<span style="text-align:right;flex:1">'+row.v+'</span></div>';
      }).join('');
  } else if(ch){ ch.innerHTML = rollHtml; }

  /* M84 成就墙：终局列出已解锁成就 */
  if(typeof ACH!=='undefined'){
    const have = ACH.unlocked();
    const wall = document.getElementById('endAch');
    if(wall){
      wall.innerHTML = '<b style="font-family:var(--mono);font-size:10px;letter-spacing:.14em;color:var(--gold,#d4af37)">🏆 成就墙（'+have.length+'/'+ACH.list().length+'）</b>' +
        (have.length ? ACH.list().filter(a=>have.indexOf(a.id)>=0).map(a=>'<div style="font-size:12.5px;line-height:1.9">🏅 <b>'+a.name+'</b> <span style="color:var(--ink2)">'+a.desc+'</span></div>').join('') : '<div style="color:var(--ink2);font-size:12px">本局尚未解锁成就。</div>');
    }
  }

  /* 你亲手锁死的路：不可逆的选择要在这里被念出来 */
  const mk = document.getElementById('endMarks');
  if(mk){
    if(r.marks && r.marks.length){
      mk.innerHTML = '<b style="font-family:var(--mono);font-size:10px;letter-spacing:.14em;color:var(--red)">你锁死的路</b><br>' +
        r.marks.map(function(m){ return '· ' + m; }).join('<br>');
      mk.style.display = 'block';
    } else {
      mk.style.display = 'none';
    }
  }

  G._endReport = r;
  var _sb = document.getElementById('endSandbox');
  if(_sb) _sb.style.display = (player() && player().alive) ? '' : 'none';
  $('#end').classList.add('on');
}

/* ---------- 年度要闻 ---------- */
function showAlert(a){
  document.getElementById('newsYear').textContent = G.year;
  document.getElementById('newsHead').textContent = a.title;
  document.getElementById('newsSub').textContent = '紧急通报 · 最顶层';
  document.getElementById('newsBody').innerHTML = '<div class="news-item" style="border-color:var(--red)"><div class="tg" style="color:var(--red)">紧急</div><div class="tx">'+a.msg+'</div></div>';
  document.getElementById('news').classList.add('on');
  if(typeof SPOT!=='undefined') SPOT.suspend();
}

/* M83 国家大计：历史决议面板渲染（挂在本国面板） */
function renderDecisions(){
  if(typeof DECISIONS==='undefined') return '';
  const p = player();
  let html = '<div class="metric" style="margin-top:6px;border-top:1px solid var(--ink);padding-top:6px"><span class="k">国家大计 · 历史决议</span></div>';
  DECISIONS.LIST.forEach(function(d){
    const ok = d.need(G,p);
    const busy = p.decision && p.decision.id===d.id;
    if(ok && !busy){
      html += '<div style="font-size:11.5px;line-height:1.9;display:flex;justify-content:space-between;gap:8px">'+
        '<span><b style="color:var(--gold,#d4af37)">'+d.name+'</b> <span style="color:var(--ink2)">'+d.desc+'</span></span>'+
        '<span data-dec="'+d.id+'" style="cursor:pointer;color:var(--gold);text-decoration:underline;white-space:nowrap">启动</span></div>';
    } else {
      html += '<div style="font-size:11.5px;line-height:1.9;color:var(--ink3,#888);opacity:.7" data-tip="'+d.desc+'">'+
        (busy?'<b>进行中：'+d.name+'</b>':'🔒 '+d.name)+' <span style="color:var(--ink2)">'+d.desc+'</span></div>';
    }
  });
  /* M84 核冬天状态 + 地下掩体建造 */
  if(typeof NW!=='undefined'){
    if(G.nuclearWinter){
      if(p.bunker){
        html += '<div style="font-size:11.5px;line-height:1.9;color:var(--green,#2c6b4a)">☢ 核冬天中 · 地下掩体已竣工，本国豁免经济惩罚</div>';
      } else {
        html += '<div style="font-size:11.5px;line-height:1.9;color:var(--red)">☢ 核冬天：每年 GDP −5%、动乱 +10，随机地块将废土化</div>'+
          '<div style="font-size:11.5px;line-height:1.9"><span data-bunker="1" style="cursor:pointer;color:var(--gold,#d4af37);text-decoration:underline">🏗 耗资80建地下掩体</span></div>';
      }
    }
    if(p.wasteland) html += '<div style="font-size:11.5px;color:var(--red)">☠ 已有 '+p.wasteland+' 块核废土，产出永久归零</div>';
  }
  return html;
}

/* M84 国务顾问：常驻文字提示条 */
function renderAdvisor(){
  const el = document.getElementById('advTip');
  if(!el || typeof ADVISE==='undefined') return;
  const tip = ADVISE.tip(G, player());
  if(tip){ el.style.display='block'; el.textContent = '🤝 国务顾问：'+tip; }
  else { el.style.display='none'; el.textContent=''; }
}

/* M84 成就金弹窗：结算后弹出金色横幅 */
function renderAchPop(){
  if(typeof ACH==='undefined') return;
  const fresh = ACH.pop(G);
  if(!fresh || !fresh.length) return;
  if(typeof NOTIF !== 'undefined') fresh.forEach(a=>NOTIF.push(G,{icon:'🏆', label:'成就解锁：'+a.name, action:function(){}}));
  let bar = document.getElementById('achBanner');
  if(!bar){ bar=document.createElement('div'); bar.id='achBanner'; document.body.appendChild(bar); }
  bar.style.cssText='position:fixed;top:48px;left:50%;transform:translateX(-50%);z-index:99;padding:12px 22px;background:linear-gradient(180deg,#f6e3a8,#e9c96a);border:2px solid #b8892f;border-radius:10px;box-shadow:0 6px 22px rgba(184,137,47,.45);font-size:14px;line-height:1.8;color:#5c4310;text-align:center';
  bar.innerHTML = '🏆 成就解锁<br>'+fresh.map(a=>'【'+a.name+'】'+a.desc).join('<br>');
  clearTimeout(bar._t); bar._t=setTimeout(()=>{ bar.style.display='none'; }, 6000);
}

/* M83 强制事件链弹窗：未处理完不许结束本年 */
function showChain(){
  if(typeof M82CHAINS==='undefined' || !G.chain82) return;
  const def = M82CHAINS.DEF[G.chain82.key];
  if(!def) return;
  const st = def.stages[G.chain82.stage];
  document.getElementById('newsYear').textContent = G.year;
  document.getElementById('newsHead').textContent = '⚡ '+def.title;
  document.getElementById('newsSub').textContent = '强制抉择 · 必须本年处理';
  let body = '<div class="news-item" style="border-color:var(--gold,#d4af37)"><div class="tg" style="color:var(--gold,#d4af37)">抉择</div><div class="tx">'+st.text+'</div></div>';
  st.options.forEach(function(o,i){
    body += '<button class="mbtn" data-chain-opt="'+i+'" style="display:block;width:100%;margin:6px 0">'+o.label+'</button>';
  });
  document.getElementById('newsBody').innerHTML = body;
  document.getElementById('news').classList.add('on');
  if(typeof TIMER !== 'undefined') TIMER.pause();
}

function showNews(snap, logs){
  if(typeof NARRATIVE === 'undefined' || !snap) return;
  const b = NARRATIVE.bulletin(G, snap, logs);
  document.getElementById('newsYear').textContent = snap.year;
  document.getElementById('newsHead').textContent = b.headline;
  document.getElementById('newsSub').textContent =
  '第 ' + (snap.year - START_YEAR + 1) + ' 年 / 共 ' + TOTAL_YEARS + ' 年';
  /* M79 年度总结条：GDP/国库/人口/存续国环比，点完按钮不再像没反应 */
  const p2 = player();
  const dGdp = p2.gdp - snap.gdp, dTreas = p2.treasury - snap.treasury;
  const dPop = (p2.pop||0) - snap.pop, dAlive = G.countries.filter(function(c){return c.alive;}).length - snap.alive;
  const sign = function(v){ return (v>=0?'+':'')+Math.round(v*10)/10; };
  const summ = '<div class="news-item" style="border-color:var(--gold);margin-bottom:6px"><div class="tg">年度小结</div><div class="tx">GDP '+sign(dGdp)+' ｜ 国库 '+sign(dTreas)+' ｜ 人口 '+sign(dPop)+' ｜ 存续国 '+sign(dAlive)+'</div></div>';
  /* M83 年度长卷：弹窗顶部大字号斜体 */
  var ch0 = (G.chronicleLog && G.chronicleLog[0]) ? G.chronicleLog[0].text : '';
  var chLine = ch0 ? '<div style="font-style:italic;font-size:15px;line-height:1.7;color:var(--gold,#d4af37);padding:8px 4px;border-bottom:1px solid var(--line);margin-bottom:6px">「'+ch0+'」</div>' : '';
  document.getElementById('newsBody').innerHTML = chLine + summ + b.items.map(function(it, i){
    return '<div class="news-item" style="animation-delay:'+(i*0.07)+'s">'+
      '<div class="tg">'+it.tag+'</div><div class="tx">'+it.text+'</div></div>';
  }).join('');
  document.getElementById('news').classList.add('on');
  if(typeof TIMER !== 'undefined') TIMER.pause();
}

/* ---------- 开局国情 ---------- */
function showOpening(){
  if(typeof NARRATIVE === 'undefined') return;
  const o = NARRATIVE.opening(G);
  document.getElementById('openTitle').textContent = o.title;
  document.getElementById('openSub').textContent = o.sub;
  document.getElementById('openBody').innerHTML =
    o.paras.filter(Boolean).map(function(t){ return '<p>'+t+'</p>'; }).join('');
  document.getElementById('opening').classList.add('on');
}

/* ---------- 结束一年 ---------- */
/* ---------- M89 时间暂停/倍速（纯 UI 层定时器，不进 sim 年度结算） ---------- */
const TIMER = (function(){
  var paused = true, speed = 1, iv = null;
  function busy(){
    if(typeof document === 'undefined') return false;
    var ids = ['news','chain','warReport','end','opening','creator','cbModal','peaceModal','warCmd','agendaModal'];
    return ids.some(function(id){ var e = document.getElementById(id); return e && e.classList.contains('on'); });
  }
  function tick(){ if(paused || busy()) return; if(typeof handleEndYear === 'function') handleEndYear(); }
  function start(){ stop(); iv = setInterval(tick, speed===2 ? 1100 : 2600); }
  function stop(){ if(iv){ clearInterval(iv); iv = null; } }
  function syncBtn(){ var b = document.getElementById('bPause'); if(b) b.textContent = paused ? '▶ 继续' : '⏸ 暂停'; }
  function play(){ paused = false; syncBtn(); start(); }
  function pause(){ paused = true; syncBtn(); }
  function toggle(){ paused ? play() : pause(); }
  function toggleSpeed(){ speed = speed===1 ? 2 : 1; var b = document.getElementById('bSpeed'); if(b) b.textContent = speed+'x'; if(!paused) start(); }
  return { play:play, pause:pause, toggle:toggle, toggleSpeed:toggleSpeed,
           isPaused:function(){ return paused; }, getSpeed:function(){ return speed; } };
})();
if(typeof window !== 'undefined') window.TIMER = TIMER;

/* M89 议程面板渲染 */
function openAgenda(){
  var body = document.getElementById('agendaBody');
  if(!body) return;
  var p = player();
  if(typeof AGENDA !== 'undefined' && G && !G.agendas) AGENDA.generate(G, p);
  body.innerHTML = (G.agendas||[]).map(function(ag){
    var pc = (typeof AGENDA !== 'undefined') ? AGENDA.progress(G,p,ag) : 0;
    var cls = ag.status==='done' ? 't-ok' : ag.status==='failed' ? 't-bad' : '';
    var st = ag.status==='done' ? '完成' : ag.status==='failed' ? '失败' : '进行中';
    return '<div class="panel-b" style="border:1px solid var(--line);margin-bottom:6px">'
      +'<div style="display:flex;justify-content:space-between;align-items:center"><b>'+ag.title+'</b><span class="tag '+cls+'">'+st+'</span></div>'
      +'<div style="font-size:11px;color:var(--ink2);margin:4px 0">'+ag.desc+'</div>'
      +'<div class="metric"><div class="k">进度</div><div class="t"><i style="width:'+pc+'%;background:var(--gold)"></i></div><div class="v">'+pc+'%</div></div>'
      +'<div style="font-size:10px;color:var(--ink3)">完成 +'+(ag.reward.pc||0)+' PC；失败 合法'+(ag.penalty.legit||0)+' / 声望'+(ag.penalty.prestige||0)+'</div></div>';
  }).join('');
  document.getElementById('agendaModal').classList.add('on');
}

function handleEndYear(){
  if(typeof document !== 'undefined' && document.getElementById('news').classList.contains('on')) return;
  if(document.getElementById('chain').classList.contains('on')) return;
  if(document.getElementById('journalModal').classList.contains('on')) return;
  if(document.getElementById('warReport').classList.contains('on')) return;
  if(G.chain82){ showChain(); return; }

  const res = endYear();
  /* M89 议程年度评估：完成给 PC，失败扣合法/声望，只读取已有字段 */
  if(typeof AGENDA !== 'undefined' && G.agendas) AGENDA.evaluate(G, player());
  saveGame();
  renderAll();

  if(res && res.end){ setTimeout(showEnd, 260); return; }

  /* M83 链在结算中触发：立刻强制弹窗，不等下一次点 */
  if(G.chain82){ showChain(); return; }
  if(res && res.snapshot){
    G._news = {snap:res.snapshot, logs:res.yearLogs};
    setTimeout(flushNextModal, 220);
  }
}

/* ---------- 绑定 ---------- */
function bindEvents(){
  $('#bEnd').addEventListener('click', function(){ if(window.SFX) SFX.click(); handleEndYear(); });
  /* M80 自动代政开关委托 */
  var _sb = document.getElementById('selfBody');
  if(_sb) _sb.addEventListener('click', function(e){
    var el = e.target.closest && e.target.closest('[data-act]');
    if(el && el.hasAttribute('data-wash')){ SPIRITS.wash(G, player(), el.getAttribute('data-wash')); renderAll(); return; }
    if(el) toggleAuto(el.getAttribute('data-act'));
    var bk = e.target.closest && e.target.closest('[data-bunker]');
    if(bk && typeof NW!=='undefined'){ NW.buildBunker(G, player()); renderAll(); return; }
    var dec = e.target.closest && e.target.closest('[data-dec]');
    if(dec && typeof DECISIONS!=='undefined'){
      var pid = dec.getAttribute('data-dec');
      var go = (typeof window!=='undefined' && window.confirm) ? window.confirm('启动历史决议，将持续投入资金，中途断供会受严厉惩罚。确认？') : true;
      if(go) DECISIONS.start(G, player(), pid);
      renderAll(); return;
    }
  });
  /* M83 事件链强制弹窗选项：选择即判定，未走完链不许结束本年 */
  var nb = document.getElementById('newsBody');
  if(nb) nb.addEventListener('click', function(e){
    var o = e.target.closest && e.target.closest('[data-chain-opt]');
    if(!o || typeof M82CHAINS==='undefined') return;
    M82CHAINS.choose(G, Number(o.getAttribute('data-chain-opt')));
    renderAll();
    if(G.chain82){ showChain(); } else { document.getElementById('news').classList.remove('on'); flushNextModal(); }
  });

  /* M92 灰罩已废除，无遮罩点击拦截；新手清单纯提示，不挡任何操作 */

  /* M39 玩法百科；M44 词条模糊搜索 */
  function renderCodex(q){
    const body = document.getElementById('codexBody');
    if(!body || typeof CODEX === 'undefined') return;
    q = (q||'').trim();
    const list = CODEX.filter(function(s){
      if(!q) return true;
      const plain = s.t + ' ' + s.html.replace(/<[^>]+>/g,'');
      return plain.indexOf(q) >= 0;
    });
    body.innerHTML = list.length
      ? list.map(function(s){ return '<h3>'+s.t+'</h3>'+s.html; }).join('')
      : '<p style="color:var(--ink2)">没查到「'+q+'」，换个词试试：国库、欠饷、迷雾、港口、接壤、国策。</p>';
  }
  $('#bHelp').addEventListener('click', function(){
    renderCodex('');
    $('#codex').classList.add('on');
  });
  /* M87 分类账 */
  var _bl = document.getElementById('bLedger');
  if(_bl) _bl.addEventListener('click', function(){
    if(window.SFX) SFX.click();
    if(typeof LEDGER !== 'undefined') LEDGER.open(G);
  });
  var _lc = document.getElementById('ledgerClose');
  if(_lc) _lc.addEventListener('click', function(){ if(typeof LEDGER !== 'undefined') LEDGER.close(); });
  /* M88 兵棋面板关闭 */
  var _ac = document.getElementById('attackClose');
  if(_ac) _ac.addEventListener('click', function(){ if(typeof ATTACK !== 'undefined') ATTACK.close(); });
  /* M89 时间暂停/倍速 */
  var _bp = document.getElementById('bPause');
  if(_bp) _bp.addEventListener('click', function(){ if(window.SFX) SFX.click(); TIMER.toggle(); });
  var _bs = document.getElementById('bSpeed');
  if(_bs) _bs.addEventListener('click', function(){ if(window.SFX) SFX.click(); TIMER.toggleSpeed(); });
  /* M89 议程面板 */
  var _ag = document.getElementById('bAgenda');
  if(_ag) _ag.addEventListener('click', function(){ if(window.SFX) SFX.click(); openAgenda(); });
  var _agc = document.getElementById('agendaClose');
  if(_agc) _agc.addEventListener('click', function(){ document.getElementById('agendaModal').classList.remove('on'); });
  const codexQ = document.getElementById('codexQ');
  if(codexQ) codexQ.addEventListener('input', function(){ renderCodex(codexQ.value); });
  $('#codexClose').addEventListener('click', function(){
    $('#codex').classList.remove('on');
  });

  $('#bNew').addEventListener('click', function(){
    if(!confirm('新建推演会覆盖当前存档，继续？')) return;
    openCreator();
  });

  $('#mCancel').addEventListener('click', function(){
    $('#creator').classList.remove('on');
  });

  $('#mCountry').addEventListener('change', function(){
    const n = (typeof NATIONS !== 'undefined') ? NATIONS.find(function(x){ return x.en === this.value; }, this) : null;
    if(n){ loadNation(n); syncSliders(); }
  });

  $('#mStart').addEventListener('click', function(){
    const en = $('#mCountry').value;
    if(typeof WORLDLINE!=='undefined'){
      WORLDLINE.PENDING.roll = !!($('#mRoll')&&$('#mRoll').checked);
      WORLDLINE.PENDING.iron = !!($('#mIron')&&$('#mIron').checked);
      WORLDLINE.PENDING.dire = !!($('#mDire')&&$('#mDire').checked);
    }
    /* M85审计：铁人二次确认，防误点；刷新/读档不可恢复 */
    if($('#mIron') && $('#mIron').checked){
      const ok = window.confirm('铁人模式：本局禁止读档/SL，刷新页面或中途读档都不可恢复，失败即锁档。只有铁人档达成的成就计入最高标记。确定开始？');
      if(!ok) return;
    }
    newGame(en, Object.assign({}, CUR));
    G.realistic = !!($('#mRealistic') && $('#mRealistic').checked);
    /* M80 历史容错率三档：简单=国运护盾+缓冲；残酷=紧国库 */
    G.difficulty = ($('#mDiff') && $('#mDiff').value) || 'std';
    G.easy = G.difficulty==='easy' || !!($('#mEasy') && $('#mEasy').checked);
    if(G.easy){
      const p = player();
      p.treasury += 30;
      p.unrest = Math.max(0, p.unrest - 10);
      p.mil += 5;
      p.shield = Math.max(p.shield||0, 1);
    }
    if(G.difficulty==='hard'){ const p2=player(); p2.treasury -= 15; p2.unrest = Math.min(100,(p2.unrest||0)+8); }
    clearSave();
    saveGame();
    $('#creator').classList.remove('on');
    renderAll();
    SPOT.start();
    setTimeout(showOpening, 300);
  });

  $('#wrClose').addEventListener('click', function(){
    $('#warReport').classList.remove('on');
    setTimeout(flushNextModal, 160);
  });

  $('#newsNext').addEventListener('click', function(){
    $('#news').classList.remove('on');
    if(typeof SPOT!=='undefined') SPOT.resume();
  });

  $('#openStart').addEventListener('click', function(){
    $('#opening').classList.remove('on');
  });

  $('#endClose').addEventListener('click', function(){
    if(G._endReport){ showEnd(); return; }
    $('#end').classList.remove('on');
  });

  $('#tvClose').addEventListener('click', function(){
    $('#takeover').classList.remove('on');
  });

  $('#endNew').addEventListener('click', function(){
    $('#end').classList.remove('on');
    openCreator();
  });
  /* M80 进入后三十年沙盒：保留全部数据，解锁无限推进 */
  var _eb = document.getElementById('endSandbox');
  if(_eb) _eb.addEventListener('click', function(){
    G.sandbox = true; G.over = false;
    $('#end').classList.remove('on');
    renderAll();
  });

  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape'){
      $('#creator').classList.remove('on');
      $('#end').classList.remove('on');
      $('#takeover').classList.remove('on');
      $('#news').classList.remove('on');
      $('#opening').classList.remove('on');
      $('#codex').classList.remove('on');
    }
    if(e.key === 'Enter'){
      if($('#news').classList.contains('on')){ $('#news').classList.remove('on'); return; }
      if($('#opening').classList.contains('on')){ $('#opening').classList.remove('on'); return; }
      if($('#creator').classList.contains('on')) return;
      if($('#chain').classList.contains('on')) return;
      handleEndYear();
    }
  });
}

/* ---------- 启动 ---------- */
function boot(){
  if(!loadGame()){
    newGame((typeof NATIONS!=='undefined'&&NATIONS[0])?NATIONS[0].en:'X', null);
    saveGame();
  }
  if(!G.rel && typeof DIPLO !== 'undefined') DIPLO.init(G);
  if(G.diploAp === undefined) G.diploAp = 1;
  bindEvents();
  renderAll();
  if(G.turn === 0 && G.log.length <= 2){
    setTimeout(openCreator, 400);
  }
}

boot();
