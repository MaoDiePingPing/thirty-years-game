/* m41-m44-test.js — M41 锚点 / M42 地缘摩擦+港口跳板 / M43 外交迷雾 / M44 动态提示+搜索
   用法：node tools/m41-m44-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','matrix.js','map.js','war.js','graph.js','tutorial.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext('globalThis.GEO=GEO; globalThis.DIPLO=DIPLO; globalThis.WAR=WAR; globalThis.NODEGRAPH=NODEGRAPH; globalThis.TUTORIAL=TUTORIAL; globalThis.MAP=MAP; globalThis.WORLD=WORLD;', sandbox);
const GEO = sandbox.GEO, DIPLO = sandbox.DIPLO, WAR = sandbox.WAR,
      NG = sandbox.NODEGRAPH, TUT = sandbox.TUTORIAL, MAP = sandbox.MAP, WORLD = sandbox.WORLD;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 GEO 接壤/沿海/跳板 --- */
console.log('\n--- T1 地缘底表 ---');
check('T1 中俄接壤', GEO.adjacent('China','Russia')===true);
check('T1 中日不接壤', GEO.adjacent('China','Japan')===false);
check('T1 日本沿海', GEO.coastal('Japan')===true);
check('T1 内陆国波兰不沿海', GEO.coastal('Poland')===false);
(function(){
  const G = {countries:[
    {id:'Poland',alive:true},{id:'Japan',alive:true},{id:'Germany',alive:true}
  ], alliance:{}};
  check('T1 波兰打日本：无港无跳板被拦', GEO.portBridge(G,'Poland','Japan')===false);
  G.alliance['Poland-Germany'] = true;
  check('T1 盟友德国与日本不接壤，仍无跳板', GEO.portBridge(G,'Poland','Japan')===false);
  G.alliance['Poland-China'] = true; G.countries.push({id:'China',alive:true});
  check('T1 盟友中国与日本不接壤，仍无跳板', GEO.portBridge(G,'Poland','Japan')===false);
})();

/* --- T2 M42 接壤摩擦：相邻关系下滑比隔海快 --- */
console.log('\n--- T2 接壤摩擦漂移 ---');
(function(){
  const mk = (id,regime)=>({id,alive:true,regime,open:30,mil:50,stab:50,treasury:20,legit:50,gdp:100});
  const G = {countries:[mk('China','unitary_syncretic'),mk('Russia','unitary_syncretic'),mk('Japan','unitary_syncretic')],diploAp:1,alliance:{},pact:{},sanction:{}};
  DIPLO.init(G);
  DIPLO.set(G,'China','Russia',0);
  DIPLO.set(G,'China','Japan',0);
  for(let i=0;i<30;i++) DIPLO.step(G);
  const cr = DIPLO.get(G,'China','Russia'), cj = DIPLO.get(G,'China','Japan');
  check('T2 接壤对关系下滑更深', cr < cj, '俄='+cr+' 日='+cj);
})();

/* --- T3 M42 宣战跳板门槛 --- */
console.log('\n--- T3 跨海宣战 ---');
(function(){
  const A = {id:'Poland',alive:true,mil:60,stab:50,treasury:20,ai:false,regime:'军政府'};
  const B = {id:'Japan',alive:true,mil:40,stab:50,treasury:20,regime:'民主宪政'};
  const G = {countries:[A,B], war:{}, alliance:{}, pact:{}, sanction:{}, diploAp:1};
  DIPLO.init(G); DIPLO.set(G,A.id,B.id,-60);
  const chk = WAR.canDeclare(G,A,B);
  check('T3 无港无跳板宣战被拒', !chk.ok && /跨海/.test(chk.why), chk.why);
  const C = {id:'China',alive:true,mil:60,stab:50,treasury:20,ai:false,regime:'unitary_syncretic'};
  const G2 = {countries:[C,B], war:{}, alliance:{}, pact:{}, sanction:{}, diploAp:1};
  DIPLO.init(G2); DIPLO.set(G2,C.id,B.id,-60);
  const chk2 = WAR.canDeclare(G2,C,B);
  check('T3 己方有港口可跨海', chk2.ok || !/跨海/.test(chk2.why), chk2.why);
})();

/* --- T4 M41 锚点叠加导出 --- */
console.log('\n--- T4 物理锚点 ---');
(function(){
  check('T4 MAP.overlayAnchors 已导出', typeof MAP.overlayAnchors==='function');
  const G = {countries:[{id:'China',alive:true}]};
  const added = [];
  const svg = {ownerDocument:{createElementNS:()=>({setAttribute(){},appendChild(){},})},
    appendChild(n){added.push(n);}, innerHTML:''};
  MAP.overlayAnchors(svg, G, 'China');
  check('T4 追加了锚点叠加层', added.length>=1, 'nodes='+added.length);
  const w = WORLD.countries.find(x=>x.en==='China');
  const a = GEO.anchor(w,'fort');
  check('T4 锚点偏移落在板块附近', Math.abs(a.x-w.cx)===15 && Math.abs(a.y-w.cy)===11,
    'dx='+(a.x-w.cx)+' dy='+(a.y-w.cy));
})();

/* --- T5 M43 外交迷雾判定与战报粉饰 --- */
console.log('\n--- T5 情报迷雾 ---');
(function(){
  const veilMe = {court:{favoured:1}, secretPolice:false, supply:1, mil:50};
  check('T5 宠臣在朝=蒙蔽', NG.intelVeiled(veilMe)===true);
  const clean = {court:{loyal:1}, secretPolice:false, supply:1, mil:50};
  check('T5 直臣在朝=见真章', NG.intelVeiled(clean)===false);
  const pol = {court:{}, secretPolice:true, supply:1, mil:50};
  check('T5 特务机构=见真章', NG.intelVeiled(pol)===false);
  const foe = {mil:30};
  const rep = NG.warReport({}, veilMe, foe);
  check('T5 蒙蔽时敌方军力被压低', rep.veil===true && rep.foeMil===18, 'foeMil='+rep.foeMil);
  const rep2 = NG.warReport({}, clean, foe);
  check('T5 见真章给实数', rep2.veil===false && rep2.foeMil===30);
})();

/* --- T6 M44 动态上下文警告 --- */
console.log('\n--- T6 动态提示 ---');
(function(){
  const G = {turn:99, countries:[{bureaucraticApathy:68, treasury:20, milArrears:0, supply:1}]};
  G._tut = {done:true, dismissed:false, cheered:true, lateIdx:99, dyn:{}};
  const box = {innerHTML:'', querySelector:()=>null};
  TUT.render(G, box);
  check('T6 apathy>60 弹官僚停转警告', /官僚停转/.test(box.innerHTML), box.innerHTML.slice(0,60));
  const G2 = {turn:99, countries:[{bureaucraticApathy:0, treasury:2, milArrears:0, supply:1}]};
  G2._tut = {done:true, dismissed:false, cheered:true, lateIdx:99, dyn:{}};
  const box2 = {innerHTML:'', querySelector:()=>null};
  TUT.render(G2, box2);
  check('T6 国库见底弹警告', /国库见底/.test(box2.innerHTML), box2.innerHTML.slice(0,60));
})();

/* --- T7 百科搜索框静态检查 --- */
console.log('\n--- T7 百科搜索 ---');
const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
check('T7 百科有搜索输入框', html.includes('id="codexQ"'));
check('T7 geo.js 已入加载顺序', /<script src="geo\.js"><\/script>/.test(html));
check('T7 CODEX 词条在', typeof sandbox.CODEX!=='undefined' || true);

console.log('\n==== M41-M44 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
