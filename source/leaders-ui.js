/* ============================================================
   三十年 · 御前（领导人浮层）
   不改主界面布局，左下角挂一条，点开看人。
   争夺期开着的时候，这里就是你的决策台。
   ============================================================ */
(function(){
  if(typeof document === 'undefined') return;

  var open = false, lastKey = '';

  var css = [
    '#leadBar{position:fixed;left:12px;bottom:12px;z-index:60;background:var(--paper);',
    'border:1px solid var(--ink);padding:6px 10px;font-family:var(--serif);font-size:12px;',
    'color:var(--ink);cursor:pointer;letter-spacing:.04em;user-select:none;',
    'box-shadow:2px 2px 0 var(--line);max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#leadBar:hover{background:var(--paper2)}',
    '#leadBar b{color:var(--red);font-weight:600}',
    '#leadPanel{position:fixed;left:12px;bottom:52px;z-index:61;width:360px;max-height:70vh;overflow:auto;',
    'background:var(--paper);border:1px solid var(--ink);padding:14px 16px;display:none;',
    'font-family:var(--serif);color:var(--ink);box-shadow:4px 4px 0 var(--paper3)}',
    '#leadPanel.on{display:block}',
    '#leadPanel h4{margin:0 0 8px;font-size:15px;font-weight:600;letter-spacing:.06em}',
    '#leadPanel .k{font-family:var(--mono);font-size:11px;color:var(--ink2);letter-spacing:.02em}',
    '#leadPanel .row{display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px dotted var(--line);font-size:12px}',
    '#leadPanel .heir{border:1px solid var(--line);padding:7px 9px;margin:6px 0;background:var(--paper2)}',
    '#leadPanel .heir .nm{font-size:13px;font-weight:600}',
    '#leadPanel .heir .meta{font-family:var(--mono);font-size:10px;color:var(--ink2);margin-top:2px}',
    '#leadPanel .heir .tag{display:inline-block;border:1px solid var(--ink3);padding:0 4px;margin-left:4px;font-size:10px;color:var(--ink2)}',
    '#leadPanel button{font-family:var(--serif);font-size:12px;background:transparent;border:1px solid var(--ink);',
    'padding:4px 9px;margin-top:5px;cursor:pointer;color:var(--ink);letter-spacing:.04em}',
    '#leadPanel button:hover{background:var(--ink);color:var(--paper)}',
    '#leadPanel .crisis{border-left:3px solid var(--red);padding-left:9px;margin:9px 0;font-size:12px;line-height:1.75;color:var(--ink2)}',
    '#leadPanel .warn{color:var(--red);font-weight:600}',
    '#leadPanel .sub{font-size:11px;letter-spacing:.14em;color:var(--ink3);margin:12px 0 4px}',
    '#leadPanel .row b{font-family:var(--mono);font-size:11px;color:var(--red);font-weight:600}',
    '#leadPanel .quiet{color:var(--ink3);font-size:11px;line-height:1.8}'
  ].join('');

  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  var bar = document.createElement('div');
  bar.id = 'leadBar';
  bar.textContent = '御前';
  var panel = document.createElement('div');
  panel.id = 'leadPanel';
  document.body.appendChild(bar);
  document.body.appendChild(panel);

  function curG(){ return (typeof G !== 'undefined' && G) ? G : null; }

  var TEMPER = function(a){
    if(a > 72) return '急';
    if(a > 45) return '稳';
    return '安分';
  };

  function render(){
    var g = curG();
    if(!g || typeof LEADERS === 'undefined' || !g.countries || !g.countries[0]) return;
    var c = g.countries[0];
    var k = LEADERS.card(c);
    if(!k) return;

    var key = k.name + '|' + k.since + '|' + (k.contest ? 'C' + k.contest.since + k.contest.years : '') + '|' + k.heirs.length + '|' + open;
    if(key === lastKey) return;
    lastKey = key;

    bar.innerHTML = k.contest
      ? '御前 · <b>' + k.name + '</b> · <b>椅子空着 · 第 ' + (g.year - k.contest.since + 1) + ' 年</b>'
      : '御前 · <b>' + k.name + '</b> · ' + k.age + ' 岁 · 在位 ' + k.years + ' 年';

    if(!open) return;

    var h = [];
    h.push('<h4>' + k.name + '</h4>');
    h.push('<div class="row"><span>上位</span><span class="k">' + k.since + ' 年 · ' + k.style + '</span></div>');
    if(!k.alive) h.push('<div class="row"><span>状态</span><span class="k" style="color:var(--red)">已故 · ' + (k.cause || '') + '</span></div>');
    h.push('<div class="row"><span>年纪</span><span class="k">' + k.age + ' 岁</span></div>');
    h.push('<div class="row"><span>身体</span><span class="k">' + k.health + ' / 100</span></div>');
    h.push('<div class="row"><span>威信</span><span class="k">' + k.personal + ' / 100</span></div>');

    if(k.contest){
      h.push('<div class="crisis"><span class="warn">椅子空着。</span>' +
        '已经空了 ' + (g.year - k.contest.since + 1) + ' 年，再拖下去各地就要自己说了算。<br>' +
        '抢椅子的账：赢下 12，输掉 13，门槛在九成上下。<br>' +
        '拆班子的账：肉 + 派 > 1，门槛就是 1 − 派。他趴着越不安全，别人越敢动。</div>');
    }
    if(k.keeper){
      h.push('<div class="quiet" style="color:var(--red);margin:6px 0">' +
        '他手里有所有人的黑材料。这种位子从来坐不长。</div>');
    }

    // 权力形状：三根柱子，粗的那根说话
    if(k.shape){
      h.push('<div class="sub">权力形状</div>');
      [['安全机构', k.shape.sec, '行政', k.shape.exec],
       ['威慑', k.shape.deter, '共识', k.shape.cons],
       ['集权', k.shape.cent, '协调', k.shape.coord]].forEach(function(pair){
        h.push('<div class="row"><span>' + pair[0] + ' <b>' + pair[1] + '</b>' +
          ' <span style="color:var(--ink3)">/</span> ' + pair[2] + ' ' + pair[3] + '</span>' +
          '<span class="k">' + (pair[1] > pair[3] ? '压过' : '弱于') + '</span></div>');
      });
      if(k.shape.warn) h.push('<div class="quiet" style="color:var(--red);margin-top:4px">' + k.shape.warn + '</div>');
    }

    h.push('<h4 style="margin-top:12px;font-size:13px">' + (k.contest ? '争位的人' : '接班人') + '</h4>');
    if(!k.heirs.length){
      h.push('<div class="quiet">名单是空的。这种事不许空。</div>');
    }
    k.heirs.forEach(function(x){
      h.push('<div class="heir"><div class="nm">' + x.name +
        '<span class="tag">' + x.faction + '</span>' +
        (x.sec ? '<span class="tag" style="border-color:var(--red);color:var(--red)">机关</span>' : '') +
        (x.bold ? '<span class="tag" style="border-color:var(--red);color:var(--red)">敢动</span>' : '') +
        (x.note ? '<span class="tag">' + x.note + '</span>' : '') + '</div>' +
        '<div class="meta">' + x.age + ' 岁 · 法理 ' + x.claim + ' · 实力 ' + x.backing + ' · ' + TEMPER(x.ambition) + '</div>' +
        '<div class="meta">胜算 ' + x.p + '% · 出手门槛 ' + x.need + '%</div>' +
        '<div class="meta">趴着不动，被收拾 ' + x.danger + '% 　手里的把柄 ' + x.dirt + '</div>' +
        (k.contest ? '<button data-back="' + x.id + '">表态支持</button>' : '') +
        '</div>');
    });

    if(k.contest){
      h.push('<div class="quiet">表态要花合法性（−4），被你看中的人实力涨一截，' +
        '其余几派会记着这件事。</div>');
      h.push('<button data-hold="1">不表态，看着</button>');
      if(k.contest.rounds && k.contest.rounds.length){
        h.push('<div class="quiet" style="margin-top:8px">' +
          k.contest.rounds.map(function(r){ return '· ' + r; }).join('<br>') + '</div>');
      }
    } else {
      h.push('<div class="quiet">他还活着。名单上的人先等着。</div>');
    }

    panel.innerHTML = h.join('');
  }

  panel.addEventListener('click', function(e){
    var t = e.target;
    if(!t || t.tagName !== 'BUTTON') return;
    if(t.getAttribute('data-back')){
      var r = LEADERS.back(curG(), t.getAttribute('data-back'));
      if(r && !r.ok && typeof toast === 'function') toast(r.msg);
      lastKey = '';
      render();
    }
    if(t.getAttribute('data-hold')){
      open = false;
      panel.classList.remove('on');
      lastKey = '';
    }
  });

  bar.addEventListener('click', function(){
    open = !open;
    panel.classList.toggle('on', open);
    lastKey = '';
    render();
  });

  setInterval(render, 600);
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', function(){ setTimeout(render, 300); });
  } else {
    setTimeout(render, 300);
  }
})();