/* ============================================================
   关系矩阵 renderMatrix(svgEl, countries, getRel)
   N×N 矩阵：行=主动方，列=被动方；对角线留空。
   纯原生 JS + SVG，无依赖；颜色全部取自页面 CSS 变量。
   ============================================================ */
function renderMatrix(svgEl, countries, getRel) {
  if (!svgEl || !countries || !countries.length) return;

  var doc = svgEl.ownerDocument;
  var NS = 'http://www.w3.org/2000/svg';
  var N = countries.length;

  /* ---------- 尺寸常量（随国家数量自适应） ---------- */
  var CELL = 28;   // 格子边长
  var HEAD = 62;   // 表头留白（行名 / 列名）
  var PAD  = 2;    // 画布外边距
  var LEG  = 26;   // 底部图例区高度
  var gridW = N * CELL;
  var gridH = N * CELL;

  /* ---------- 关系值 → 颜色分档 ---------- */
  var BUCKETS = [
    { max: -60, fill: 'var(--red)' },              // 宿敌
    { max: -20, fill: 'rgba(168,38,27,.28)' },     // 紧张
    { max:  19, fill: 'var(--paper3)' },           // 中立
    { max:  59, fill: 'rgba(44,107,74,.28)' },     // 友好
    { max: 100, fill: 'var(--green)' }             // 盟友
  ];
  function fillFor(v) {
    for (var i = 0; i < BUCKETS.length; i++) {
      if (v <= BUCKETS[i].max) return BUCKETS[i].fill;
    }
    return 'var(--paper3)';
  }

  /* ---------- 图例（先量宽，再决定画布宽度） ---------- */
  var LEGEND = [
    ['var(--red)', '宿敌'],
    ['rgba(168,38,27,.28)', '紧张'],
    ['var(--paper3)', '中立'],
    ['rgba(44,107,74,.28)', '友好'],
    ['var(--green)', '盟友']
  ];
  var LEG_SW = 9, LEG_GAP = 3, LEG_SP = 13; // 色块边长 / 块与字间距 / 项间距
  var legendW = 0;
  LEGEND.forEach(function (it, i) {
    legendW += LEG_SW + LEG_GAP + it[1].length * 9 + (i < LEGEND.length - 1 ? LEG_SP : 0);
  });

  /* ---------- 画布总尺寸 ---------- */
  var W = PAD * 2 + Math.max(HEAD + gridW, legendW);
  var H = PAD * 2 + HEAD + gridH + LEG;
  var gx = PAD + HEAD;   // 网格左上角 x
  var gy = PAD + HEAD;   // 网格左上角 y

  /* ---------- 小工具 ---------- */
  function el(tag, attrs) {
    var n = doc.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  // 名字过长时截断，避免撑破表头
  function shortName(name) {
    var s = String(name == null ? '' : name);
    return s.length > 6 ? s.slice(0, 5) + '…' : s;
  }

  /* ---------- 重置 svg ---------- */
  svgEl.innerHTML = '';
  svgEl.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svgEl.setAttribute('preserveAspectRatio', 'xMinYMin meet');
  svgEl.setAttribute('width', '100%');
  svgEl.removeAttribute('height');
  svgEl.style.display = 'block';
  svgEl.style.height = 'auto';

  var root = el('g');
  svgEl.appendChild(root);

  /* ---------- 左上角轴向提示 ---------- */
  var hint = el('text', {
    x: PAD + 3, y: PAD + 20,
    'font-family': 'var(--mono)', 'font-size': 9,
    fill: 'var(--ink3)', 'letter-spacing': '.04em'
  });
  ['行·主动', '列·被动'].forEach(function (s, i) {
    var ts = el('tspan', { x: PAD + 3, y: PAD + 20 + i * 12 });
    ts.textContent = s;
    hint.appendChild(ts);
  });
  root.appendChild(hint);

  /* ---------- 单元格 ---------- */
  var cells = el('g');
  for (var r = 0; r < N; r++) {
    var rowC = countries[r];
    for (var c = 0; c < N; c++) {
      if (r === c) continue;                      // 对角线留空
      var colC = countries[c];
      var raw = Number(getRel(rowC.id, colC.id));
      var v = isFinite(raw) ? Math.max(-100, Math.min(100, Math.round(raw))) : 0;

      var rect = el('rect', {
        x: gx + c * CELL, y: gy + r * CELL,
        width: CELL, height: CELL,
        fill: fillFor(v),
        stroke: 'var(--line)', 'stroke-width': 0.6
      });
      // 任一方崩溃 → 该格淡出
      if (!rowC.alive || !colC.alive) rect.setAttribute('opacity', 0.35);

      var title = el('title');
      var geo = (typeof GEO !== 'undefined')
        ? (GEO.adjacent(rowC.id, colC.id) ? '｜陆上接壤' : (GEO.coastal(rowC.id) ? '｜隔海' : '｜跨海'))
        : '';
      title.textContent = rowC.name + ' → ' + colC.name + ' : ' + v + geo;
      rect.appendChild(title);
      cells.appendChild(rect);
    }
  }
  root.appendChild(cells);

  /* ---------- 网格外框 ---------- */
  root.appendChild(el('rect', {
    x: gx - 0.5, y: gy - 0.5,
    width: gridW + 1, height: gridH + 1,
    fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1
  }));

  /* ---------- 列名（竖排，逐字堆叠） ---------- */
  var LH = 9.5;
  for (var cc = 0; cc < N; cc++) {
    var ccDead = !countries[cc].alive;
    var chars = (shortName(countries[cc].name) + (ccDead ? '†' : '')).split('');
    var cx = gx + cc * CELL + CELL / 2;
    var y0 = gy - 9 - (chars.length - 1) * LH;
    var ct = el('text', {
      x: cx, y: y0, 'text-anchor': 'middle',
      'font-family': 'var(--mono)', 'font-size': 9, fill: 'var(--ink)'
    });
    if (ccDead) ct.setAttribute('opacity', 0.35);
    chars.forEach(function (ch, i) {
      var ts = el('tspan', { x: cx, y: y0 + i * LH });
      ts.textContent = ch;
      ct.appendChild(ts);
    });
    root.appendChild(ct);
  }

  /* ---------- 行名（右对齐） ---------- */
  for (var rr = 0; rr < N; rr++) {
    var rrDead = !countries[rr].alive;
    var rt = el('text', {
      x: gx - 7, y: gy + rr * CELL + CELL / 2 + 3.2,
      'text-anchor': 'end',
      'font-family': 'var(--mono)', 'font-size': 9, fill: 'var(--ink)'
    });
    if (rrDead) rt.setAttribute('opacity', 0.35);
    rt.textContent = shortName(countries[rr].name) + (rrDead ? ' †' : '');
    root.appendChild(rt);
  }

  /* ---------- 图例（底部居中） ---------- */
  var lx = PAD + (Math.max(HEAD + gridW, legendW) - legendW) / 2;
  var ly = gy + gridH + 13;
  LEGEND.forEach(function (it) {
    root.appendChild(el('rect', {
      x: lx, y: ly, width: LEG_SW, height: LEG_SW,
      fill: it[0], stroke: 'var(--line)', 'stroke-width': 0.8
    }));
    var t = el('text', {
      x: lx + LEG_SW + LEG_GAP, y: ly + LEG_SW - 1,
      'font-family': 'var(--mono)', 'font-size': 9, fill: 'var(--ink2)'
    });
    t.textContent = it[1];
    root.appendChild(t);
    lx += LEG_SW + LEG_GAP + it[1].length * 9 + LEG_SP;
  });
}
