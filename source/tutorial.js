/* ============================================================
   M39 新手引导 + 全局悬浮提示 + 内置百科
   —— 纯 UI 层，不改结算。tutorial.js 在 ui.js 之后加载。
   TUTORIAL：三步任务链（立国策 / 辨近臣 / 看防线）
   TOOLTIPS：数字与行动的悬浮解释
   CODEX：玩法百科五板块
   ============================================================ */

const TUTORIAL = (function(){

  var STEPS = [
    {act:'focus', g:'第 1 步 · 开局先打底',
     hint:'国库见底了，别乱花钱。点开左侧「国策树」，给「基建投资」立项打底；财政稳住之前，扩军和清洗都是奢侈品。'},
    {act:'court', g:'第 2 步 · 听听谁在说话',
     hint:'情报官递了奏折。点开「内廷生态」面板，看看在朝的是直臣还是宠臣；近臣掌权时，战报和账目都可能被粉饰，你看到的未必是真的。'},
    {act:'war', g:'第 3 步 · 认清你的防线',
     hint:'边境有摩擦。看底部「战略节点图」，认清自己的要塞和接壤敌国；一旦开战，「遣使劳军」能花政治资本换两回合真情报。'}
  ];
  var DONE = '你已掌握基本生存技巧：立国策、辨近臣、看防线。接下来的三十年，祝你好运。';

  /* M40 中期提示链：前三步走完后，按回合在关键节点各提醒一次 */
  var LATE = [
    {turn:5,  g:'第 5 年 · 中期提醒', hint:'盯一眼官僚不作为度：超过 60 体制停转、政策执行率减半。高压追责压腐败，会把它越推越高，别只盯腐败一个数。'},
    {turn:10, g:'第 10 年 · 欠饷红线', hint:'军队欠饷连续两年超过两成，就会私有化、将领带兵独立。发不出薪的年份，优先裁军或举债发饷。'},
    {turn:15, g:'第 15 年 · 财政缓冲', hint:'国库见底前线补给归零、攻势停滞。赤字年份提前留一笔缓冲，别把每一分钱都花进国策。'},
    {turn:20, g:'第 20 年 · 决战看真章', hint:'近臣在朝时战报是粉饰过的。重大决战前，先劳军换两回合真情报，或设特务机构。'}
  ];

  function state(G){
    if(!G._tut) G._tut = {step:0, done:false, dismissed:false, cheered:false, lateIdx:-1};
    return G._tut;
  }

  function latestLate(G){
    var hit = null;
    LATE.forEach(function(item, idx){
      if(G.turn >= item.turn) hit = {item:item, idx:idx};
    });
    return hit;
  }

  /* 每回合自然前进一步；动作提前做完可跳步 */
  function sync(G){
    var t = state(G);
    if(t.done || t.dismissed) return;
    while(t.step < STEPS.length-1 && G.turn > t.step) t.step++;
  }

  function current(G){
    sync(G);
    var t = state(G);
    if(t.done || t.dismissed) return null;
    return STEPS[t.step];
  }

  /* 玩家完成对应动作 → 提前推进 */
  function notify(G, act){
    var t = state(G);
    if(t.done || t.dismissed) return;
    if(STEPS[t.step] && STEPS[t.step].act === act){
      t.step++;
      if(t.step >= STEPS.length) t.done = true;
    }
  }

  function dismiss(G){ state(G).dismissed = true; }
  function cheered(G){ return state(G).cheered; }
  function markCheered(G){ state(G).cheered = true; }

  /* M44 动态上下文警告：不走固定回合，读实时字段，各键只弹一次 */
  var DYNAMIC = [
    {key:'apathy',  test:function(G){ return (G.countries[0].bureaucraticApathy||0) > 60; },
     g:'⚠ 官僚停转', hint:'官僚不作为度已破 60，政令出不了皇宫，政策执行率减半。设特务机构压不回来，得先松高压、整顿衙门。'},
    {key:'broke',   test:function(G){ return G.countries[0].treasury <= 5; },
     g:'⚠ 国库见底', hint:'国库只剩个零头，前线补给马上归零、攻势停滞。赤字年份别再立项新国策，先止血。'},
    {key:'arrears', test:function(G){ return (G.countries[0].milArrears||0) > 0.2; },
     g:'⚠ 欠饷红线', hint:'军队欠饷超过两成，再拖一年将领带兵私有化、割据独立。发饷或裁军，二选一。'},
    {key:'supply',  test:function(G){ return (G.countries[0].supply!=null && G.countries[0].supply <= 0.05); },
     g:'⚠ 补给断绝', hint:'前线补给线断了，推不动也守不稳。先停战回防，别再强攻节点。'}
  ];

  function dynamicHit(G){
    var t = state(G);
    t.dyn = t.dyn || {};
    if(!G.countries || !G.countries[0]) return null;
    for(var i=0;i<DYNAMIC.length;i++){
      var d = DYNAMIC[i];
      if(t.dyn[d.key]) continue;
      if(d.test(G)){ t.dyn[d.key] = true; return d; }
    }
    return null;
  }

  /* 顶部任务条渲染：container = #tutBar */
  function render(G, container){
    if(!container) return;
    var cur = current(G);
    if(!cur){
      /* 新手链走完：中期提示按节点弹出，各只弹一次 */
      var late = latestLate(G);
      if(late && late.idx > state(G).lateIdx){
        state(G).lateIdx = late.idx;
        container.innerHTML = '<div class="tut-inner"><b>📌 '+late.item.g+'</b><span>'+late.item.hint+'</span>'+
          '<button class="tut-x" data-tut="dismiss">知道了</button></div>';
        bindDismiss(container, G);
        return;
      }
      /* 中期链未走完：保持已弹的条不被覆盖；链走完或未到节点，才让位给 M44 动态警告 */
      if(late && state(G).lateIdx < LATE.length-1) return;
      /* M44 动态警告：中期链走完后，实时读值，命中即弹 */
      var dyn = dynamicHit(G);
      if(dyn){
        container.innerHTML = '<div class="tut-inner"><b>'+dyn.g+'</b><span>'+dyn.hint+'</span>'+
          '<button class="tut-x" data-tut="dismiss">知道了</button></div>';
        bindDismiss(container, G);
        return;
      }
      if(state(G).done && !state(G).cheered){
        container.innerHTML = '<div class="tut-inner"><b>🎓 新手引导完成</b><span>'+DONE+'</span>'+
          '<button class="tut-x" data-tut="dismiss">收起</button></div>';
        bindDismiss(container, G);
      } else {
        container.innerHTML = '';
      }
      return;
    }
    container.innerHTML = '<div class="tut-inner"><b>📋 '+cur.g+'</b><span>'+cur.hint+'</span>'+
      '<button class="tut-x" data-tut="dismiss">跳过引导</button></div>';
    bindDismiss(container, G);
  }

  function bindDismiss(container, G){
    if(!container.querySelector) return;
    var b = container.querySelector('[data-tut="dismiss"]');
    if(b) b.addEventListener('click', function(){
      if(state(G).done){ markCheered(G); } else { dismiss(G); }
      container.innerHTML = '';
    });
  }

  return {current:current, notify:notify, render:render, dismiss:dismiss,
          cheered:cheered, markCheered:markCheered, STEPS:STEPS, LATE:LATE, DONE:DONE};
})();

/* ---------- 悬浮提示词典：data-tip 命中这里，否则用 data-tip 原文 ---------- */
const TOOLTIPS = {
  '国库':'国库余额。年底税收入账，赤字逐年吃掉补给；见底则前线补给归零、攻势停滞。花钱前先看这个数。',
  '行动点':'每年可用的施政次数。点一次行动扣 1，用完只能等明年；开局每年 2 点，省着用。',
  '存续':'当前还活着的国家数 / 世界总数。国家崩溃就从这张表上划掉。',
  '人口':'百万人口。影响税基和兵源，人口萎缩则税收与兵源一起缩水。',
  'GDP':'经济体量。决定行动成本的放大系数：GDP 翻三倍，办同样的事也贵三倍。',
  '工业':'工业化水平。越高，长期产能和税收上限越高；不投资每年自然折旧。',
  '农业':'粮食与农村基本盘。低则饥荒、动乱抬头；不投资每年自然折旧。',
  '科技':'技术水平。科研投入 5 年后才见效，属于长线投资。',
  '军力':'常备兵力。打仗的硬底子，但欠饷超过两成连续两年，军队会私有化、将领割据。',
  '稳定':'社会安定度。低则动乱、事件频发；福利能抬，但会形成砍不掉的刚性支出。',
  '合法':'政权合法性。低则政令难行、官僚消极；高压和强征都会往下掉。',
  '腐败':'贪腐程度，越高越危险。高压追责能压，但会逼出官僚不作为。',
  '开放':'对外交流度。高开科技、低开保守；开放也带来外部冲击。',
  '动乱':'社会动荡度。高了直接冲击稳定与合法性，镇压能压但抬腐败。',
  '债务':'累计借款。利滚利，只能靠违约终止；越拖越重。',
  '财政门':'国库相对经济体量的余量。见底即断供前线，是第一道生死线；低于下一年国策抽款，工程直接烂尾。',
  '军队门':'军队忠诚度。欠饷、断供会一路往下掉；低于 35 随时哗变，归零则将领带兵叛投独立。',
  '官僚门':'100 − 官僚不作为度。低于 40 体制停转，政策执行率减半；越低政令越出不了衙门。',
  '信息门':'100 − 账面虚胖比例。被近臣蒙蔽时，你看到的国库和战报都可能是假的；设特务机构才能见真章。',
  '政治资本':'推动国策、清洗、劳军的筹码。镇压、收买、递黑材料能攒，花掉就没了。',
  '五年计划':'旧版长线工程，按年抽国库与政治资本；中途断资会烂尾、全国爆雷。',
  '特务机构':'建立后战报账目见真章，不再被近臣粉饰；代价是官僚愤怒、财政年耗。',
  '国策树':'有向无环图：基建打底，才分叉重工业 / 军工 / 民用。前置没点，后面锁死。'
};

/* ---------- 全局悬浮层：委托监听，任何带 data-tip 的元素都能弹 ---------- */
(function(){
  if(typeof document === 'undefined') return;
  var box = null;
  document.addEventListener('mouseover', function(e){
    var el = e.target.closest && e.target.closest('[data-tip]');
    if(!el) return;
    if(!box){
      box = document.createElement('div');
      box.id = 'tipBox';
      document.body.appendChild(box);
    }
    var key = el.getAttribute('data-tip');
    box.textContent = TOOLTIPS[key] || key;
    box.style.display = 'block';
    move(e);
  });
  document.addEventListener('mousemove', move);
  document.addEventListener('mouseout', function(e){
    var el = e.target.closest && e.target.closest('[data-tip]');
    if(el && box) box.style.display = 'none';
  });
  function move(e){
    if(!box) return;
    var x = e.clientX + 14, y = e.clientY + 16;
    if(x + 260 > window.innerWidth) x = e.clientX - 274;
    box.style.left = x + 'px';
    box.style.top = y + 'px';
  }
})();

/* ---------- 内置百科：五板块 ---------- */
const CODEX = [
  {t:'一、财政与执行', html:
    '<p><b>国库</b>是全年的钱袋子。年底税收入账，平时每笔行动都按 GDP 放大后的价格扣钱。国库见底（接近 0），前线军队补给度逐年掉到零，攻势直接停滞；连续欠饷（arrearsRatio&gt;0.2 两年）军队私有化，将领带兵独立。</p>'+
    '<p><b>执行率</b>看官僚门：官僚不作为度超过 60，体制停转，政策执行率减半。高压追责压腐败的同时，会把不作为越推越高。</p>'+
    '<p><b>债务</b>利滚利，没有自然还清这一说，只能违约终止；借的时候就要想好怎么收场。</p>'},
  {t:'二、内廷与情报', html:
    '<p>现实模式下，内廷五种人在朝：<b>宠臣</b>绕开衙门替内廷搞钱、<b>权臣</b>攥着满朝黑材料、<b>墙头草</b>危局先哭穷转家产、<b>直臣</b>整顿得罪人、<b>躺平吏员</b>拿假报表糊弄。</p>'+
    '<p>宠臣或权臣在朝、又没设特务机构、也没直臣压阵，你看到的战报就是粉饰过的：自家兵力夸大、敌方压低、补给报满。节点图上的敌要塞守军同样做小。</p>'+
    '<p>破雾三条路：设特务机构、直臣在朝、或花 3 政治资本「遣使劳军」换两回合真情报。</p>'},
  {t:'三、战略与战争', html:
    '<p>真实世界地图为底，每国的<b>首都、工业区、农业区、港口、边境要塞</b>用小方块钉在本国板块内；节点被攻占，方块变红易主。下方另有战略节点图：相邻才能打。</p>'+
    '<p><b>跨海远征</b>：不接壤的国家，己方须有港口，或盟友与目标接壤作跳板，否则宣战按钮锁住。陆上接壤国关系会逐年摩擦下滑，大洋彼岸更容易维持。</p>'+
    '<p>打法：从己方节点攻击接壤的敌方节点；敌方节点的所有相邻节点都被你拿下，守军不战而降（包围）。国库断供，前线补给归零，推不动也守不稳。议和按当前战线交割节点。</p>'},
  {t:'四、国策与政治', html:
    '<p><b>政治资本</b>是国策货币：镇压 +2、收买 +2、递黑材料 +2、特务机构 +1。</p>'+
    '<p><b>国策树 DAG</b>：基建投资（8 年）打底，完成后分叉重工业、军工、民用。前置没点，后面整条锁死。每条国策每年抽国库和政治资本，中途断资直接烂尾，GDP 受冲击、动乱暴涨。</p>'+
    '<p>行动点每年刷新，开局 2 点；国策立项本身不花行动点，但供资年年出血，立项前算好账。</p>'},
  {t:'五、危机与崩溃', html:
    '<p>这游戏不怕你崩，怕你被蒙在鼓里。财政破产、军队哗变、官僚停转、情报粉饰，任何一条走到头都可能换壳收场：附庸、割据、傀儡，三种永久 Debuff 挂到底。</p>'+
    '<p>活命口诀：国库别见底、欠饷别过两成、腐败别让官僚躺平、近臣别让遮住眼。顶栏四道门就是你的体检表，绿了再往前推。</p>'}
];
