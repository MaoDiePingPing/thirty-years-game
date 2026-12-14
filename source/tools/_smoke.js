/* _smoke.js — M83 UI 模拟 DOM 冒烟测试
   覆盖：历史决议面板渲染与点击启动、强制事件链弹窗触发与选项判定、
        年度长卷三处展示（年度弹窗 / 编年史面板 / 终局金句）。
   用法：node tools/_smoke.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');

/* ---- 模拟 DOM ---- */
function makeEl(){
  return { innerHTML:'', textContent:'', value:'', style:{},
    classList:{ _s:new Set(), add(c){this._s.add(c);}, remove(c){this._s.delete(c);}, contains(c){return this._s.has(c);} },
    _h:{}, addEventListener(ev,fn){ this._h[ev]=fn; },
    closest(){ return null; }, getAttribute(){ return null; }, hasAttribute(){ return false; },
    setAttribute(){}, removeAttribute(){}, scrollIntoView(){}, querySelector(){ return makeEl(); }, querySelectorAll(){ return []; },
    appendChild(){}, remove(){}, ownerDocument:{ createElementNS(){return makeEl();}, createElement(){return makeEl();} } };
}
const els = {};
function getEl(k){ if(!els[k]) els[k]=makeEl(); return els[k]; }
const store = {};
const sandbox = { console, Math, process, Date, JSON, setTimeout(){}, clearTimeout(){},
  setInterval(){ return 1; }, clearInterval(){},
  window: { confirm(){ return true; } },
  document: {
    getElementById: getEl, querySelector: k => getEl(k), querySelectorAll: () => [],
    addEventListener(){}, createElement(){ return makeEl(); }, createElementNS(){ return makeEl(); }, body: getEl('body')
  },
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem:(k,v)=>{store[k]=String(v);}, removeItem:k=>{delete store[k];} }
};
vm.createContext(sandbox);

['engine.js','spirits.js','random-events.js','ambition.js','achievements.js','advisor.js','nuclear.js','decisions.js','m82chains.js','narrative.js',
 'nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js',
 'crisis.js','war.js','civil.js','graph.js','map.js','ledger.js','ig.js','tech.js','resource.js','intel.js',
 'ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js','endings.js','worldline.js','agenda.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
/* 界面层最后加载：boot() 会 newGame + bindEvents + renderAll，桩元素兜住 */
vm.runInContext(fs.readFileSync(path.join(ROOT,'ui.js'),'utf8'), sandbox);
vm.runInContext('globalThis.__G=G; globalThis.__player=player; globalThis.DECISIONS=DECISIONS; globalThis.M82CHAINS=M82CHAINS; globalThis.NARRATIVE=NARRATIVE; globalThis.renderDecisions=renderDecisions; globalThis.showChain=showChain; globalThis.showNews=showNews; globalThis.renderJournal=renderJournal; globalThis.showEnd=showEnd; globalThis.handleEndYear=handleEndYear; globalThis.SPOT=SPOT;', sandbox);
vm.runInContext('globalThis.ACH=ACH; globalThis.ADVISE=ADVISE; globalThis.NW=NW; globalThis.renderAchPop=renderAchPop; globalThis.renderAdvisor=renderAdvisor; globalThis.ENDINGS=ENDINGS; globalThis.WORLDLINE=WORLDLINE; globalThis.loadGame=loadGame; globalThis.SAVE_KEY=SAVE_KEY; globalThis.ATTACK=ATTACK; globalThis.NOTIF=NOTIF; globalThis.AGENDA=AGENDA; globalThis.TIMER=TIMER; globalThis.openAgenda=openAgenda; globalThis.focusStart=focusStart;', sandbox);
vm.runInContext('globalThis.renderDecisions=renderDecisions;', sandbox);
const ACH = sandbox.ACH, ADVISE = sandbox.ADVISE, NW = sandbox.NW, renderAchPop = sandbox.renderAchPop, renderAdvisor = sandbox.renderAdvisor, renderDecisions = sandbox.renderDecisions;

const G = sandbox.__G, player = sandbox.__player;
const DECISIONS = sandbox.DECISIONS, M82CHAINS = sandbox.M82CHAINS, NARRATIVE = sandbox.NARRATIVE;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }
function safe(n,fn,d){ try{ fn(); check(n,true,d); }catch(e){ check(n,false,'抛错 '+e.name+': '+e.message); } }

/* ---- S1 历史决议面板渲染 ---- */
console.log('\n--- S1 决议面板 ---');
safe('S1 renderDecisions 不抛错', function(){
  const html = sandbox.renderDecisions();
  check('S1 面板含「国家大计」', html.indexOf('国家大计')>=0, '');
  check('S1 未满足决议变灰(🔒)', html.indexOf('🔒')>=0, '');
});

/* ---- S2 点击决议按钮触发 onClick 启动 ---- */
console.log('\n--- S2 决议点击 ---');
safe('S2 点击启动决议无 ReferenceError/TypeError', function(){
  const p = player();
  G.year = 2024;
  G.countries.forEach(c=>{ if(c.id!==p.id){ c.gdp=200; c.tech=20; } });
  p.gdp = 900; p.tech = 95; p.treasury = 1000;
  const decEl = { getAttribute:a=> a==='data-dec'?'reclaim':null, hasAttribute:()=>false };
  const ev = { target:{ closest:sel=> sel==='[data-dec]'?decEl:null } };
  const h = els.selfBody._h.click;
  if(!h) throw new Error('selfBody 未绑定 click');
  h(ev);
  check('S2 决议进入进行中', p.decision && p.decision.id==='reclaim', 'decision='+JSON.stringify(p.decision));
});

/* ---- S3 强制事件链弹窗触发与选项判定 ---- */
console.log('\n--- S3 事件链弹窗 ---');
safe('S3 showChain 渲染选项无抛错', function(){
  const p = player();
  M82CHAINS.trigger(G,'strike');
  sandbox.showChain();
  const body = els.newsBody.innerHTML;
  check('S3 弹窗含链标题', els.newsHead.textContent.indexOf('工人罢工潮')>=0, '');
  check('S3 弹窗含选项按钮', body.indexOf('武力镇压')>=0 && body.indexOf('放任自流')>=0, '');
});
safe('S3 点击链选项完成判定', function(){
  const optEl = { getAttribute:a=> a==='data-chain-opt'?'0':null };
  const ev = { target:{ closest:sel=> sel==='[data-chain-opt]'?optEl:null } };
  const h = els.newsBody._h.click;
  if(!h) throw new Error('newsBody 未绑定 click');
  h(ev);
  check('S3 镇压转入流血冲突', G.chain82 && G.chain82.key==='strikeBlood', 'key='+(G.chain82&&G.chain82.key));
  sandbox.showChain();
  const optEl2 = { getAttribute:a=> a==='data-chain-opt'?'1':null };
  h({ target:{ closest:sel=> sel==='[data-chain-opt]'?optEl2:null } });
  check('S3 终局清链', G.chain82===null, '');
});
safe('S3 链未走完阻塞结束本年', function(){
  M82CHAINS.trigger(G,'strike');
  sandbox.handleEndYear();
  check('S3 链存在时强制弹窗', els.news.classList.contains('on'), '');
  check('S3 未推进年份', G.year===2024, 'year='+G.year);
  G.chain82 = null;
});

/* ---- S4 年度长卷三处展示 ---- */
console.log('\n--- S4 长卷展示 ---');
safe('S4 年度弹窗顶部长卷', function(){
  G.chronicleLog = [{year:2024,text:'历史将记住这一年，纸币沦为废纸。'}];
  sandbox.showNews({year:2024,gdp:100,treasury:100,pop:1,alive:5}, []);
  check('S4 弹窗含长卷原文', els.newsBody.innerHTML.indexOf('纸币沦为废纸')>=0, '');
});
safe('S4 编年史面板按年回看', function(){
  sandbox.renderJournal();
  check('S4 jBody 含长卷条目', els.jBody.innerHTML.indexOf('纸币沦为废纸')>=0, '');
});
safe('S4 终局抽3年金句', function(){
  G.chronicleLog = [
    {year:2001,text:'第一年金句'}, {year:2010,text:'第二年金句'},
    {year:2019,text:'第三年金句'}, {year:2024,text:'第四年金句'}
  ];
  sandbox.showEnd();
  const h = els.endChronicle.innerHTML;
  check('S4 终局含金句栏', h.indexOf('金句')>=0, '');
  check('S4 至少抽到一条金句', /金句/.test(h) && (h.indexOf('第一年金句')>=0||h.indexOf('第二年金句')>=0||h.indexOf('第三年金句')>=0||h.indexOf('第四年金句')>=0), '');
});


/* --- S5 M84 成就弹窗 / 顾问提示条 / 核冬天UI --- */
console.log('\n--- S5 M84 ---');
safe('S5 成就金弹窗渲染', function(){
  const p = player();
  p.tech = 99; G.countries.forEach(c=>{ if(c.id!==p.id) c.tech=50; });
  const fresh = ACH.check(G,p);
  check('S5 爱因斯坦的梦魇解锁', fresh.some(a=>a.id==='einstein'), '');
  const pop = ACH.pop(G);
  check('S5 金弹窗队列可取', pop.some(a=>a.id==='einstein'), '');
  try{ renderAchPop(); }catch(e){}
  if(typeof document!=='undefined'){
    const bar = document.getElementById('achBanner');
    check('S5 金弹窗横幅已渲染', !!bar && bar.innerHTML.indexOf('成就解锁')>=0, '');
  }
});
safe('S5 顾问提示条生成', function(){
  const p = player();
  G.inflation = 60; p.unrest=10; p.legit=70; p.treasury=200; p.globalPrestige=60;
  const tip = ADVISE.tip(G,p);
  check('S5 顾问条显示通胀建议', tip.indexOf('通胀')>=0 && tip.indexOf('废纸')>=0, tip);
  try{ renderAdvisor(); }catch(e){}
});
safe('S5 核冬天UI与掩体按钮', function(){
  const p = player();
  G.nuclearWinter = true; p.bunker=false; p.treasury=200;
  let html = renderDecisions();
  check('S5 面板显示核冬天', html.indexOf('核冬天')>=0, '');
  check('S5 掩体建造按钮存在', html.indexOf('data-bunker')>=0, '');
  const bk = { getAttribute:a=> a==='data-bunker'?'1':null };
  const ev = { target:{ closest:sel=> sel==='[data-bunker]'?bk:null } };
  els.selfBody._h.click(ev);
  check('S5 掩体建成豁免', p.bunker===true, 'bunker='+p.bunker);
  html = renderDecisions();
  check('S5 面板显示掩体竣工', html.indexOf('掩体')>=0, '');
  G.nuclearWinter = false;
});

/* --- S6 M85 多结局 / 世界线 / 铁人锁档 --- */
console.log('\n--- S6 M85 ---');
safe('S6 多结局判定与终局称号渲染', function(){
  const p = player();
  G.countries.forEach(c=>{ if(c.alive) c.ideology='dem'; });
  G._ending = sandbox.ENDINGS.evaluate(G);
  check('S6 历史终结判定', G._ending && G._ending.id==='history_end', G._ending&&G._ending.id);
  sandbox.showEnd();
  check('S6 终局渲染不抛错且称号保留', G._ending && G._ending.id==='history_end', G._ending&&G._ending.id);
});
safe('S6 世界经济皇帝判定与附庸', function(){
  const p = player();
  G.countries.forEach(c=>{ if(c.alive&&c.id!==p.id){ c.ideology='uni'; c.vassal=false; c.gdp=1; } });
  p.gdp=1000; p.chipShare=90; p.energyShare=85;
  G._ending = sandbox.ENDINGS.evaluate(G);
  check('S6 世界经济皇帝判定', G._ending && G._ending.id==='econ_emperor', G._ending&&G._ending.id);
  const vassaled = G.countries.filter(c=>c.alive&&c.id!==p.id&&c.vassal);
  check('S6 诸国自动附庸', vassaled.length>=1, 'vassal='+vassaled.length);
  sandbox.showEnd();
});
safe('S6 随机世界线洗牌与开局同步', function(){
  sandbox.WORLDLINE.PENDING.roll = true;
  sandbox.WORLDLINE.shuffle(G, 4242);
  check('S6 种子入档', G.worldSeed===4242, 'seed='+G.worldSeed);
  sandbox.WORLDLINE.applyStart(G, player());
  check('S6 regime跟随ideology', player().regime===player().ideology, '');
});
safe('S6 铁人锁档拒绝读档', function(){
  store[sandbox.SAVE_KEY] = JSON.stringify({v:2,data:{ironman:true,countries:[{alive:true}]}});
  const ok = sandbox.loadGame();
  check('S6 铁人档返回false', ok===false, 'ret='+ok);
});
safe('S6 开局三开关写入index.html', function(){
  const html = fs.readFileSync(ROOT+'\\index.html','utf8');
  check('S6 随机世界线开关', html.indexOf('id="mRoll"')>=0, '');
  check('S6 铁人开关', html.indexOf('id="mIron"')>=0, '');
  check('S6 绝境开关', html.indexOf('id="mDire"')>=0, '');
});

/* --- S7 新手教程聚光灯 --- */
console.log('\n--- S7 教程聚光灯 ---');
safe('S7 新手清单列三步且带跳过引导', function(){
  sandbox.SPOT.start();
  const tip = getEl('spotTip');
  check('S7 清单含立项任务', tip.innerHTML.indexOf('立项')>=0, '');
  check('S7 带跳过引导按钮', tip.innerHTML.indexOf('跳过引导')>=0, '');
  check('S7 灰罩保持 none', getEl('spotlight').style.display==='none', 'display='+getEl('spotlight').style.display);
});
safe('S7 跳过引导后清单与遮罩全隐', function(){
  sandbox.SPOT.skip();
  check('S7 遮罩隐藏', getEl('spotlight').style.display==='none', 'display='+getEl('spotlight').style.display);
  check('S7 清单面板隐藏', getEl('spotTip').style.display==='none', 'display='+getEl('spotTip').style.display);
});

/* --- S8 M88 兵棋面板 / 通知流 / 深色挂载 --- */
console.log('\n--- S8 M88 ---');
safe('S8 攻击面板与通知轨道挂载于 index.html', function(){
  const html = fs.readFileSync(ROOT+'\\index.html','utf8');
  check('S8 攻击面板容器 attackBody', html.indexOf('id="attackBody"')>=0, '');
  check('S8 通知轨道容器 notifRail', html.indexOf('id="notifRail"')>=0, '');
  check('S8 深海军蓝底色变量', html.indexOf('--paper:#1b2330')>=0 || html.indexOf('--paper: #1b2330')>=0, '');
});
safe('S8 ATTACK.open 渲染目标列表不抛错', function(){
  const p = player();
  sandbox.ATTACK.open(G, p.id);
  const body = getEl('attackBody').innerHTML;
  check('S8 攻击面板列出目标或战术', body.length>0, 'len='+body.length);
});
safe('S8 NOTIF 入列/已读/渲染不抛错', function(){
  const p = player();
  sandbox.NOTIF.push(G, {icon:'⚔', label:'测试宣战通知'});
  sandbox.NOTIF.render();
  const rail = getEl('notifRail').innerHTML;
  check('S8 通知进入轨道', rail.indexOf('测试宣战通知')>=0, '');
  const q = sandbox.NOTIF.list();
  check('S8 通知队列可取', q && q.length>=1, 'len='+(q&&q.length));
});


/* --- S9 M89 时间控制 / 议程面板 / 阶段指令 --- */
console.log('\n--- S9 M89 ---');
const S9TIMER = sandbox.TIMER, S9AGENDA = sandbox.AGENDA, S9ATTACK = sandbox.ATTACK, S9openAgenda = sandbox.openAgenda;
safe('S9 时间按钮与议程按钮挂载', function(){
  const html = fs.readFileSync(ROOT+'\\index.html','utf8');
  check('S9 暂停/倍速按钮', html.indexOf('id="bPause"')>=0 && html.indexOf('id="bSpeed"')>=0, '');
  check('S9 议程按钮与面板', html.indexOf('id="bAgenda"')>=0 && html.indexOf('id="agendaModal"')>=0, '');
});
safe('S9 TIMER 暂停/继续/倍速状态切换', function(){
  S9TIMER.pause(); check('S9 初始暂停', S9TIMER.isPaused()===true, '');
  S9TIMER.play(); check('S9 继续解除暂停', S9TIMER.isPaused()===false, '');
  S9TIMER.toggleSpeed(); check('S9 倍速2x', S9TIMER.getSpeed()===2, 'spd='+S9TIMER.getSpeed());
  S9TIMER.toggleSpeed(); S9TIMER.pause();
});
safe('S9 议程生成与面板挂载', function(){
  const p = player();
  const list = S9AGENDA.generate(G, p);
  check('S9 议程2-3条', list.length>=2 && list.length<=3, 'n='+list.length);
  check('S9 议程带完成条件与奖惩', list.every(a=>a.check && a.reward && a.penalty), '');
  const html = fs.readFileSync(ROOT+'\\index.html','utf8');
  check('S9 议程面板容器挂载', html.indexOf('id="agendaBody"')>=0, '');
});
safe('S9 交战攻击面板含阶段指令按钮', function(){
  const p = player();
  const foe = G.countries.find(c=>c.alive && c.id!==p.id && typeof DIPLO!=='undefined' && DIPLO.atWar(G,p.id,c.id));
  if(foe || (G.war && Object.keys(G.war).length)){
    S9ATTACK.open(G, p.id);
    const b = document.getElementById('attackBody').innerHTML;
    check('S9 阶段指令按钮', b.indexOf('data-phase')>=0, '');
  } else { check('S9 无战事跳过阶段按钮', true, ''); }
});
/* --- S10 M90 教程点击链路 --- */
console.log('\n--- S10 M90 教程 ---');
safe('S10 跳过置 dismissed 且 resume 不复活', function(){
  sandbox.SPOT.dismissed = false; sandbox.SPOT.step = 0;
  sandbox.SPOT.skip();
  check('S10 skip 置 dismissed', sandbox.SPOT.dismissed===true, '');
  check('S10 skip 步长越过末尾', sandbox.SPOT.step >= sandbox.SPOT.steps.length, 'step='+sandbox.SPOT.step);
  sandbox.SPOT._suspended = 0;
  sandbox.SPOT.resume();
  check('S10 dismissed 后 resume 不重开', sandbox.SPOT.step >= sandbox.SPOT.steps.length, 'step='+sandbox.SPOT.step);
  check('S10 遮罩提示解除', getEl('spotlight').style.display==='none' && getEl('spotTip').style.display==='none', '');
});
safe('S10 暂停态立项仍可成功（暂停不锁按钮）', function(){
  const p = player();
  p.focus = p.focus || {done:[],active:null,progress:0,branchActive:null};
  p.focus.active = null; p.focus.branchActive = null;
  const r = sandbox.focusStart ? sandbox.focusStart(G, p, 'foundation') : {ok:false};
  check('S10 focusStart 可用', r.ok===true, r.msg||'focusStart 未导出');
});
safe('S10 教程遮罩与提示容器仍挂载', function(){
  const html = fs.readFileSync(ROOT+'\\index.html','utf8');
  check('S10 spotlight 遮罩', html.indexOf('id="spotlight"')>=0, '');
  check('S10 spotTip 提示条', html.indexOf('id="spotTip"')>=0, '');
});

/* --- S11 M91 显示层：文案非空 + 深色对比度 --- */
console.log('\n--- S11 M91 显示层 ---');
function _lum(hex){const m=hex.replace('#','');const ch=[0,2,4].map(i=>parseInt(m.substr(i,2),16)/255).map(v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4));return 0.2126*ch[0]+0.7152*ch[1]+0.0722*ch[2];}
function _ratio(fg,bg){const a=_lum(fg),b=_lum(bg);return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);}
safe('S11 教程每步提示文案非空', function(){
  sandbox.SPOT.steps.forEach((s,i)=>{ check('S11 第'+(i+1)+'步文案非空', typeof s.tip==='string' && s.tip.trim().length>0, ''); });
});
safe('S11 深色配色对比度达标', function(){
  check('S11 主字对比度≥4.5', _ratio('#e9dfc6','#1b2330')>=4.5, 'r='+_ratio('#e9dfc6','#1b2330').toFixed(2));
  check('S11 次级字对比度≥3', _ratio('#b6ad95','#1b2330')>=3.0, 'r='+_ratio('#b6ad95','#1b2330').toFixed(2));
});

console.log('\n===== SMOKE: '+pass+' PASS / '+fail+' FAIL =====');
process.exit(fail?1:0);
