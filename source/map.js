/* ============================================================
   三十年 · 真实世界地图
   基于 Natural Earth 110m，等距圆柱投影，25 国
   renderMap(svgEl, countries, getRel, playerId, selectedId, onSelect)
   ============================================================ */

const MAP = (function(){

  function fillFor(v, isSelf, dead){
    if(dead) return 'var(--paper3)';
    if(isSelf) return 'var(--ink)';
    if(v <= -60) return 'var(--red)';
    if(v <= -20) return 'rgba(168,38,27,.38)';
    if(v <   20) return 'var(--land)';
    if(v <   60) return 'rgba(44,107,74,.38)';
    return 'var(--green)';
  }

  /* M55 地图模式：政治（分色）/外交（关系）/经济（工业热力）/战区（敌我） */
  function fillForMode(mode, c, rel, isSelf, dead, G, playerId){
    if(dead) return 'var(--paper3)';
    if(isSelf) return mode==='warzone' ? 'rgba(200,160,40,.8)' : 'var(--ink)';
    if(mode==='political'){
      /* M56 有派系的国家按主导利益集团上色：军方红 / 资本金 / 平民绿 / 官僚紫 */
      if(c.factions && typeof IG !== 'undefined'){
        return IG.dominant(c).color;
      }
      var h = (c.id||'').split('').reduce(function(s,ch){ return (s*31+ch.charCodeAt(0))%360; },0);
      return 'hsl('+h+',38%,58%)';
    }
    if(mode==='ideo' && typeof IDEO !== 'undefined'){
      return IDEO.LIST[IDEO.of(c)].color;
    }
    if(mode==='economic'){
      var ind = c.ind||0;
      return 'rgba(42,74,107,'+(0.25+ind/100*0.6)+')';
    }
    if(mode==='warzone'){
      var atW = G && typeof DIPLO !== 'undefined' && DIPLO.atWar(G, playerId, c.id);
      if(atW) return 'rgba(168,38,27,.6)';
      var ally = G && DIPLO.alliesOf && DIPLO.alliesOf(G,playerId).some(function(o){ return o.id===c.id; });
      if(ally) return 'rgba(44,107,74,.55)';
      return 'var(--land)';
    }
    return fillFor(rel, isSelf, dead);
  }

  /* M59 悬停信息：主导利益集团 / 已立法案 / 积怨 / 附庸独立倾向 */
  function hoverText(w, c, rel, isSelf, dead, G){
    let t = w.cn + (isSelf ? '（本国）' : ' · 关系 ' + (rel>0?'+':'') + rel);
    if(dead) return t + ' · 已崩溃';
    if(typeof IG !== 'undefined' && c.factions){
      t += ' · 主导：' + IG.dominant(c).name;
    }
    if(c.laws && typeof IG !== 'undefined' && IG.availableBills){
      const names = IG.availableBills(G, c).filter(b=>b.passed).map(b=>b.n);
      if(names.length) t += ' · 已立法：' + names.join('/');
    }
    if(c.grudgeVs) t += ' · 积怨 ' + Math.round(c.grudgeStr||0) + ' 指向 ' + c.grudgeVs;
    if(c.vassalOf) t += ' · 附庸，独立倾向 ' + Math.round(c.indepTend||0);
    if(typeof IDEO !== 'undefined') t += ' · 意识形态：' + IDEO.LIST[IDEO.of(c)].n;
    if(typeof RES !== 'undefined'){
      const e = RES.endow(c);
      t += ' · 禀赋 能源'+e.energy+' 钢'+e.mineral+' 芯'+e.chip;
      const short = RES.report(c).filter(r=>r.short).map(r=>r.name);
      if(short.length) t += ' · 🔴断供:'+short.join('/');
    }
    return t;
  }

  /* M72 占领方配色：按 owner id 哈希出一块识别色，叠在被割占国形上 */
  function ownerColor(id){
    var h = (id||'').split('').reduce(function(s,ch){ return (s*31+ch.charCodeAt(0))%360; },0);
    return 'hsl('+h+',55%,50%)';
  }

  function renderMap(svgEl, countries, getRel, playerId, selectedId, onSelect, opts){
    opts = opts || {};
    const mode = opts.mode || 'diplo';
    const G = opts.G;
    if(!svgEl || typeof WORLD === 'undefined') return;
    const doc = svgEl.ownerDocument;
    const NS = 'http://www.w3.org/2000/svg';
    const el = function(t){ return doc.createElementNS(NS, t); };

    svgEl.innerHTML = '';
    svgEl.setAttribute('viewBox', WORLD.viewBox);
    svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    const VB = WORLD.viewBox.split(' ');
    const VW = +VB[2], VH = +VB[3];

    const sea = el('rect');
    sea.setAttribute('width', VW); sea.setAttribute('height', VH);
    sea.setAttribute('fill', 'var(--sea)');
    svgEl.appendChild(sea);

    const grat = el('g');
    grat.setAttribute('stroke','var(--line)');
    grat.setAttribute('stroke-width','0.6');
    grat.setAttribute('opacity','0.55');
    for(let i=1;i<8;i++){
      const l = el('line');
      l.setAttribute('x1',0); l.setAttribute('y1', i*VH/8);
      l.setAttribute('x2',VW); l.setAttribute('y2', i*VH/8);
      grat.appendChild(l);
    }
    for(let i=1;i<12;i++){
      const l = el('line');
      l.setAttribute('x1', i*VW/12); l.setAttribute('y1', 0);
      l.setAttribute('x2', i*VW/12); l.setAttribute('y2', VH);
      grat.appendChild(l);
    }
    svgEl.appendChild(grat);

    /* M32 极简大洲底色：不追求准确国界，只给一块「这是哪块大陆」的底，
       画在所有国形之下，半透明，不抢关系配色。 */
    const continents = [
      'M120,100 Q180,40 300,70 Q340,110 300,170 Q220,200 150,170 Z',          // 北美
      'M300,250 Q350,240 390,290 Q380,370 330,400 Q300,360 300,250 Z',          // 南美
      'M470,90 Q560,30 720,50 Q860,80 860,170 Q720,200 560,170 Q480,150 470,90 Z', // 欧亚
      'M555,165 Q610,160 630,210 Q615,300 570,310 Q550,250 555,165 Z',          // 非洲
      'M815,310 Q870,295 915,325 Q905,375 850,380 Q815,355 815,310 Z'           // 澳洲
    ];
    /* M89.2 深色皮肤下这几块大洲底色变成漂在海上的椭圆，和 --land 抢色，
       真实国形已经能分出大陆，故不再绘制（数组保留，换皮时可按需恢复）。 */
    void continents;

    const byId = {};
    countries.forEach(function(c){ byId[c.id] = c; });

    const gShapes = el('g');
    svgEl.appendChild(gShapes);

    WORLD.countries.forEach(function(w){
      const c = byId[w.en];
      if(!c) return;

      const isSelf = w.en === playerId;
      const isSel  = w.en === selectedId;
      const rel = isSelf ? 0 : getRel(playerId, w.en);
      const dead = !c.alive;
      /* M30 占领：手里攥着割让节点的一方，版图叠一层红，表示新拓的疆 */
      const occupying = !dead && c.occupiedNodes && c.occupiedNodes.length;
      /* M72 领土变色：本国地块被谁占了，按占领方颜色叠色，版图肉眼伸缩 */
      let lostOwner = null;
      if(!dead && typeof NODEGRAPH !== 'undefined'){
        NODEGRAPH.ensure(G, c);
        const lost = (c.nodes||[]).find(function(n){ return n.owner && n.owner!==c.id; });
        if(lost) lostOwner = lost.owner;
      }

      if(w.mark){
        if(lostOwner){
          const ring = el('circle');
          ring.setAttribute('cx', w.cx); ring.setAttribute('cy', w.cy);
          ring.setAttribute('r', 6.5);
          ring.setAttribute('fill', ownerColor(lostOwner));
          ring.setAttribute('fill-opacity','.6');
          ring.setAttribute('pointer-events','none');
          gShapes.appendChild(ring);
        }
        const dot = el('circle');
        dot.setAttribute('cx', w.cx);
        dot.setAttribute('cy', w.cy);
        dot.setAttribute('r', isSel ? 5 : 3.6);
        dot.setAttribute('fill', fillForMode(mode, c, rel, isSelf, dead, G, playerId));
        dot.setAttribute('stroke', isSelf ? 'var(--paper)' : 'var(--ink)');
        dot.setAttribute('stroke-width', isSel ? '2' : '0.8');
        dot.style.cursor = 'pointer';
        if(isSelf && opts.onSelf) dot.addEventListener('click', function(){ opts.onSelf(); });
        else if(!isSelf) dot.addEventListener('click', function(){ if(onSelect) onSelect(w.en); });
        const t0 = el('title');
        t0.textContent = hoverText(w, c, rel, isSelf, dead, G);
        dot.appendChild(t0);
        gShapes.appendChild(dot);
        return;
      }

      const p = el('path');
      p.setAttribute('d', w.d);
      p.setAttribute('fill', occupying ? 'rgba(168,38,27,.55)' : fillForMode(mode, c, rel, isSelf, dead, G, playerId));
      p.setAttribute('fill-rule','evenodd');
      /* 深色皮肤：国界用低饱和钢灰，别再拿羊皮纸白描边——那圈白线就是「漏白」的来源 */
      p.setAttribute('stroke', isSel ? 'var(--red)' : 'rgba(126,140,163,.55)');
      p.setAttribute('stroke-width', isSel ? '2.2' : '0.7');
      p.setAttribute('vector-effect','non-scaling-stroke');
      p.setAttribute('opacity', dead ? 0.45 : 1);
      p.style.cursor = 'pointer';
      p.style.transition = 'opacity .12s';

      if(isSelf && opts.onSelf){
        p.addEventListener('click', function(){ opts.onSelf(); });
      } else if(!isSelf){
        p.addEventListener('mouseenter', function(){ p.setAttribute('opacity','0.75'); });
        p.addEventListener('mouseleave', function(){ p.setAttribute('opacity', dead?0.45:1); });
        p.addEventListener('click', function(){ if(onSelect) onSelect(w.en); });
      }

      const t = el('title');
      t.textContent = hoverText(w, c, rel, isSelf, dead, G);
      p.appendChild(t);
      gShapes.appendChild(p);

      /* M72 被割占国形叠占领方颜色，打赢版图在图上看得出来 */
      if(lostOwner){
        const ov = el('path');
        ov.setAttribute('d', w.d);
        ov.setAttribute('fill', ownerColor(lostOwner));
        ov.setAttribute('fill-opacity', '.55');
        ov.setAttribute('pointer-events','none');
        gShapes.appendChild(ov);
      }
    });

    const labels = el('g');
    svgEl.appendChild(labels);

    WORLD.countries.forEach(function(w){
      const c = byId[w.en];
      if(!c) return;
      const isSelf = w.en === playerId;
      const isSel  = w.en === selectedId;
      if(!isSelf && !isSel && w.mark) return;

      const rel = isSelf ? 0 : getRel(playerId, w.en);

      const lb = el('text');
      lb.setAttribute('x', w.cx);
      lb.setAttribute('y', w.cy + (w.mark ? -7 : 0));
      lb.setAttribute('text-anchor','middle');
      lb.setAttribute('font-size', isSel ? '11' : '9');
      lb.setAttribute('font-family','var(--sans)');
      lb.setAttribute('fill', isSelf ? 'var(--paper)' : (isSel ? 'var(--red)' : 'var(--ink)'));
      lb.setAttribute('opacity', c.alive ? 1 : 0.5);
      lb.setAttribute('paint-order','stroke');
      /* M89 深色皮肤：光晕必须是暗的。浅色光晕在深底上会把 9px 国名糊成一团白 */
      lb.setAttribute('stroke', isSelf ? 'none' : 'rgba(13,18,26,.92)');
      lb.setAttribute('stroke-width','2.6');
      lb.setAttribute('stroke-linejoin','round');
      lb.style.pointerEvents = 'none';
      lb.textContent = w.cn;
      labels.appendChild(lb);

      if(isSel && !isSelf){
        const rv = el('text');
        rv.setAttribute('x', w.cx);
        rv.setAttribute('y', w.cy + 11);
        rv.setAttribute('text-anchor','middle');
        rv.setAttribute('font-size','9');
        rv.setAttribute('font-family','var(--mono)');
        rv.setAttribute('fill', rel>=20?'var(--green)':(rel<=-20?'var(--red)':'var(--ink2)'));
        rv.style.pointerEvents = 'none';
        rv.textContent = (rel>0?'+':'')+rel;
        labels.appendChild(rv);
      }
    });

    const comp = el('g');
    comp.setAttribute('transform','translate('+(VW-34)+',40)');
    comp.setAttribute('opacity','0.5');
    const c1 = el('path');
    c1.setAttribute('d','M0 -14 L4.5 5 L0 1.6 L-4.5 5 Z');
    c1.setAttribute('fill','var(--ink)');
    comp.appendChild(c1);
    const ct = el('text');
    ct.setAttribute('y','-19');
    ct.setAttribute('text-anchor','middle');
    ct.setAttribute('font-size','8');
    ct.setAttribute('font-family','var(--mono)');
    ct.setAttribute('fill','var(--ink2)');
    ct.textContent = 'N';
    comp.appendChild(ct);
    svgEl.appendChild(comp);

    const items = [
      ['var(--red)','宿敌'],
      ['rgba(168,38,27,.38)','紧张'],
      ['var(--paper3)','中立'],
      ['rgba(44,107,74,.38)','友好'],
      ['var(--green)','盟友'],
      ['var(--ink)','本国'],
      ['rgba(120,80,200,.6)','割占领土']
    ];
    const lg = el('g');
    items.forEach(function(it, i){
      const x = 22 + i*84, y = VH - 14;
      const sq = el('rect');
      sq.setAttribute('x', x); sq.setAttribute('y', y-8);
      sq.setAttribute('width', 9); sq.setAttribute('height', 9);
      sq.setAttribute('fill', it[0]);
      sq.setAttribute('stroke','var(--ink)');
      sq.setAttribute('stroke-width','0.5');
      lg.appendChild(sq);
      const tx = el('text');
      tx.setAttribute('x', x+13); tx.setAttribute('y', y);
      tx.setAttribute('font-size','8.5');
      tx.setAttribute('font-family','var(--mono)');
      tx.setAttribute('fill','var(--ink2)');
      tx.textContent = it[1];
      lg.appendChild(tx);
    });
    svgEl.appendChild(lg);
  }

  /* M40 战时前线叠加：真实国形之上，本国首都到交战敌国首都画红色虚线，敌国首都套红圈 */
  function overlayWar(svgEl, G, playerId){
    if(!svgEl || typeof WORLD === 'undefined' || typeof DIPLO === 'undefined') return;
    const doc = svgEl.ownerDocument;
    const NS = 'http://www.w3.org/2000/svg';
    const el = function(t){ return doc.createElementNS(NS, t); };
    const mine = WORLD.countries.find(function(w){ return w.en === playerId; });
    if(!mine) return;
    const g = el('g');
    let drawn = 0;

    /* 己方战区：只有真在打仗时才画。原先无条件画一个实心黄圈，
       和平年代就压在首都国名上，看起来像块污渍。
       改成空心虚线环，国名透得出来。 */
    const anyWar = G.countries.some(function(c){
      return c.id !== playerId && c.alive && DIPLO.atWar(G, playerId, c.id);
    });
    if(anyWar){
      const own = el('circle');
      own.setAttribute('cx', mine.cx); own.setAttribute('cy', mine.cy);
      own.setAttribute('r', 13);
      own.setAttribute('fill', 'rgba(200,160,40,.10)');
      own.setAttribute('stroke', 'var(--gold)'); own.setAttribute('stroke-width','1.1');
      own.setAttribute('stroke-dasharray','3 3');
      const ot = el('title'); ot.textContent = '我方战区（黄）';
      own.appendChild(ot); g.appendChild(own); drawn++;
    }

    G.countries.forEach(function(c){
      if(c.id === playerId || !c.alive) return;
      if(!DIPLO.atWar(G, playerId, c.id)) return;
      const foe = WORLD.countries.find(function(w){ return w.en === c.id; });
      if(!foe) return;
      /* 交战敌国：红色半透明色块盖住，不再拉线 */
      const blob = el('circle');
      blob.setAttribute('cx', foe.cx); blob.setAttribute('cy', foe.cy);
      blob.setAttribute('r', 13);
      blob.setAttribute('fill', 'rgba(168,38,27,.5)');
      blob.setAttribute('stroke', 'var(--red)'); blob.setAttribute('stroke-width','1.4');
      const t = el('title');
      t.textContent = '交战中 · ' + c.name + '（红色战区）';
      blob.appendChild(t);
      g.appendChild(blob);
      drawn++;
    });
    if(drawn) svgEl.appendChild(g);
  }

  /* M41 物理锚点投影：要塞/工业区/港口/农业区按 GEO.anchor 钉在本国板块内，
     己方节点深色实心，被攻占的节点（owner 易主）画红框，占领即变色。 */
  function overlayAnchors(svgEl, G, playerId){
    if(!svgEl || typeof WORLD === 'undefined' || typeof GEO === 'undefined') return;
    if(typeof NODEGRAPH === 'undefined') return;
    const doc = svgEl.ownerDocument;
    const NS = 'http://www.w3.org/2000/svg';
    const el = function(t){ return doc.createElementNS(NS, t); };
    const g = el('g');
    let drawn = 0;
    G.countries.forEach(function(c){
      if(!c.alive) return;
      const w = WORLD.countries.find(function(x){ return x.en === c.id; });
      if(!w) return;
      NODEGRAPH.ensure(G, c);
      (c.nodes||[]).forEach(function(n){
        const pos = GEO.anchor(w, n.type);
        const mine = n.owner === c.id;
        const captured = !mine;
        const isPlayer = c.id === playerId;
        const sq = el('rect');
        const s = isPlayer ? 4.2 : 3;
        sq.setAttribute('x', pos.x - s/2);
        sq.setAttribute('y', pos.y - s/2);
        sq.setAttribute('width', s);
        sq.setAttribute('height', s);
        sq.setAttribute('fill', captured ? 'var(--red)' : (isPlayer ? 'var(--ink)' : 'rgba(42,74,107,.8)'));
        sq.setAttribute('stroke', captured ? 'var(--red)' : 'var(--paper)');
        sq.setAttribute('stroke-width', '0.6');
        const t = el('title');
        t.textContent = c.name + ' · ' + ({capital:'首都',industrial:'工业区',agrarian:'农业区',port:'港口',fort:'边境要塞'}[n.type]||n.type) +
          (captured ? '（已被 ' + (G.countries.find(function(o){return o.id===n.owner;})||{name:n.owner}).name + ' 攻占）' : '');
        sq.appendChild(t);
        g.appendChild(sq);
        drawn++;
      });
    });
    if(drawn) svgEl.appendChild(g);
  }

  /* M87 贸易路线：G.trade 里的买卖对在首都间连线；禁运/封锁/制裁中变红虚线打 ❌ */
  function overlayTrade(svgEl, G, playerId){
    if(!G || !G.trade || typeof WORLD === 'undefined' || !svgEl) return;
    const doc = svgEl.ownerDocument;
    const NS = 'http://www.w3.org/2000/svg';
    const el = function(t){ return doc.createElementNS(NS, t); };
    const g = el('g');
    let drawn = 0;
    const pos = function(id){ return WORLD.countries.find(w => w.en === id); };
    Object.keys(G.trade).forEach(function(k){
      const r = G.trade[k];
      const a = pos(r.buyer), b = pos(r.seller);
      if(!a || !b) return;
      const blocked = (G.embargo && (G.embargo[r.buyer] || G.embargo[r.seller])) ||
                      (G.blockade && (G.blockade[r.buyer] || G.blockade[r.seller]));
      /* M88 分色：接壤=陆路绿实线，非接壤=海运蓝虚线；封锁=红虚线 */
      const land = (typeof GEO !== 'undefined' && GEO.adjacent) ? GEO.adjacent(r.buyer, r.seller) : false;
      const mx = (a.cx + b.cx)/2, my = (a.cy + b.cy)/2 - 16;
      const path = el('path');
      path.setAttribute('d', 'M'+a.cx+','+a.cy+' Q'+mx+','+my+' '+b.cx+','+b.cy);
      path.setAttribute('fill','none');
      path.setAttribute('stroke', blocked ? 'var(--red)' : (land ? '#3f8f5f' : '#4a7fb5'));
      path.setAttribute('stroke-width', blocked ? 1.8 : 1.2);
      path.setAttribute('stroke-dasharray', blocked ? '6 3' : (land ? '' : '5 3'));
      path.setAttribute('opacity','.85');
      const t = el('title');
      t.textContent = (blocked ? '⛔ 断供受阻：' : '贸易：') + r.buyer + ' ↔ ' + r.seller +
        ' · ' + r.type + ' ×' + r.vol + '（' + r.price + ' 库）';
      path.appendChild(t);
      g.appendChild(path);
      drawn++;
      if(blocked){
        const x = el('text');
        x.setAttribute('x', mx); x.setAttribute('y', my);
        x.setAttribute('font-size','11'); x.setAttribute('text-anchor','middle');
        x.setAttribute('fill','var(--red)');
        x.textContent = '❌';
        g.appendChild(x);
      }
    });
    if(drawn) svgEl.appendChild(g);
  }

  /* M87 军队棋子：各国首都挂兵力牌；交战敌国头顶 ⚔ */
  function overlayTroops(svgEl, G, playerId){
    if(!G || typeof WORLD === 'undefined' || !svgEl) return;
    const doc = svgEl.ownerDocument;
    const NS = 'http://www.w3.org/2000/svg';
    const el = function(t){ return doc.createElementNS(NS, t); };
    const g = el('g');
    G.countries.forEach(function(c){
      if(!c.alive) return;
      const w = WORLD.countries.find(x => x.en === c.id);
      if(!w) return;
      const atWar = typeof DIPLO !== 'undefined' && DIPLO.atWar(G, playerId, c.id);
      const mine = c.id === playerId;
      /* M89 兵牌：军力是浮点数，直接 String() 会印出 78.849131 这种长串把方块撑破；
         先取整，超千缩写成 1.2k，牌宽随字数走 */
      const mv = Math.round(c.mil || 0);
      const txt = mv >= 1000 ? (mv/1000).toFixed(1) + 'k' : String(mv);
      const bw = Math.max(15, txt.length * 4.4 + 4.5);
      const box = el('rect');
      box.setAttribute('x', w.cx - bw/2); box.setAttribute('y', w.cy - 23);
      box.setAttribute('width', bw); box.setAttribute('height', 9); box.setAttribute('rx', 2);
      box.setAttribute('fill', mine ? 'var(--gold)' : 'rgba(12,17,24,.86)');
      box.setAttribute('stroke', mine ? 'var(--ink)' : 'rgba(201,164,78,.55)');
      box.setAttribute('stroke-width', .6);
      const lab = el('text');
      lab.setAttribute('x', w.cx); lab.setAttribute('y', w.cy - 16);
      lab.setAttribute('text-anchor','middle'); lab.setAttribute('font-size','7.5');
      lab.setAttribute('font-family','var(--mono)');
      lab.setAttribute('fill', mine ? 'var(--paper)' : 'var(--ink)');
      lab.style.pointerEvents = 'none';
      lab.textContent = txt;
      const tt = el('title');
      tt.textContent = c.name + ' · 军力 ' + mv + (atWar ? ' · 交战中' : '');
      const token = el('g');
      token.appendChild(box); token.appendChild(lab); token.appendChild(tt);
      if(mine){
        /* 牌只有 15×9，鼠标很难点中：盖一块透明的命中区 */
        const hit = el('rect');
        hit.setAttribute('x', w.cx - bw/2 - 5); hit.setAttribute('y', w.cy - 27);
        hit.setAttribute('width', bw + 10); hit.setAttribute('height', 20);
        hit.setAttribute('fill', 'transparent');
        hit.style.cursor = 'pointer';
        hit.addEventListener('click', function(){ if(window.ATTACK) window.ATTACK.open(G, playerId); });
        token.appendChild(hit);
        token.style.cursor = 'pointer';
        tt.textContent += '（点我出兵）';
      }
      g.appendChild(token);
      if(atWar){
        const sw = el('text');
        sw.setAttribute('x', w.cx); sw.setAttribute('y', w.cy - 26);
        sw.setAttribute('font-size','11'); sw.setAttribute('text-anchor','middle');
        sw.textContent = '⚔';
        g.appendChild(sw);
      }
    });
    svgEl.appendChild(g);
  }

  /* M89 补给线：首都→前线，正常绿色，断粮/封锁红虚线；包抄得手画红圈 */
  function overlaySupply(svgEl, G, playerId){
    if(!G || !G.war || typeof WORLD === 'undefined' || !svgEl) return;
    var doc = svgEl.ownerDocument, NS = 'http://www.w3.org/2000/svg';
    var el = function(n){ return doc.createElementNS(NS,n); };
    var g = el('g');
    var me = WORLD.countries.find(function(w){ return w.en === playerId; });
    if(!me) return;
    Object.keys(G.war).forEach(function(k){
      var w = G.war[k];
      if(w.a!==playerId && w.b!==playerId) return;
      var foeId = w.a===playerId ? w.b : w.a;
      var foe = WORLD.countries.find(function(x){ return x.en === foeId; });
      if(!foe) return;
      var pp = G.countries.find(function(c){ return c.id===playerId; });
      var blocked = (G.embargo && (G.embargo[playerId]||G.embargo[foeId])) || (G.blockade && (G.blockade[playerId]||G.blockade[foeId])) || ((pp && (pp.treasury||0)<5));
      /* 补给线与 overlayWar 的红线同起点同终点，直接画会叠成一团：
         沿法向偏 12px，改金色短虚线，红战线/金补给/绿贸易三条才分得开 */
      var ddx = foe.cx - me.cx, ddy = foe.cy - me.cy;
      var dl = Math.sqrt(ddx*ddx + ddy*ddy) || 1;
      var qx = (me.cx + foe.cx)/2 - ddy/dl*12, qy = (me.cy + foe.cy)/2 + ddx/dl*12;
      var path = el('path');
      path.setAttribute('d','M'+me.cx+','+me.cy+' Q'+qx+','+qy+' '+foe.cx+','+foe.cy);
      path.setAttribute('fill','none');
      path.setAttribute('stroke', blocked ? 'var(--red)' : 'var(--gold)');
      path.setAttribute('stroke-width','1');
      path.setAttribute('stroke-dasharray','2 4');
      path.setAttribute('stroke-linecap','round');
      path.setAttribute('opacity','.85');
      var tt = el('title');
      tt.textContent = blocked ? '⛔ 补给线被切断：国库见底或遭封锁' : '补给线畅通：首都 → 前线';
      path.appendChild(tt);
      g.appendChild(path);
      if(w.nodeCtrl && w.nodeCtrl.heart === 1){
        var ring = el('circle');
        ring.setAttribute('cx',foe.cx); ring.setAttribute('cy',foe.cy); ring.setAttribute('r',16);
        ring.setAttribute('fill','none'); ring.setAttribute('stroke','var(--red)'); ring.setAttribute('stroke-width','2');
        ring.setAttribute('stroke-dasharray','4 3');
        g.appendChild(ring);
      }
    });
    svgEl.appendChild(g);
  }
  return { renderMap, overlayWar, overlayAnchors, overlayTrade, overlayTroops, overlaySupply:overlaySupply };
})();

function renderMap(svgEl, countries, getRel, playerId, selectedId, onSelect){
  MAP.renderMap(svgEl, countries, getRel, playerId, selectedId, onSelect);
}
function overlayWar(svgEl, G, playerId){ MAP.overlayWar(svgEl, G, playerId); }
function overlayAnchors(svgEl, G, playerId){ MAP.overlayAnchors(svgEl, G, playerId); }
function overlayTrade(svgEl, G, playerId){ MAP.overlayTrade(svgEl, G, playerId); }
function overlayTroops(svgEl, G, playerId){ MAP.overlayTroops(svgEl, G, playerId); }
function overlaySupply(svgEl, G, playerId){ MAP.overlaySupply(svgEl, G, playerId); }
