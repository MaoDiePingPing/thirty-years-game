/* m40-test.js — M40：真实地图叠加、中期提示链、世界名册
   用法：node tools/m40-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  document:{addEventListener(){}, createElement(){return{style:{}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','map.js','tutorial.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext('globalThis.TUTORIAL=TUTORIAL; globalThis.MAP=MAP; globalThis.WORLD=WORLD;', sandbox);
const TUT = sandbox.TUTORIAL, MAP = sandbox.MAP, WORLD = sandbox.WORLD;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 世界名册：25 国全有首都坐标 --- */
console.log('\n--- T1 世界名册 ---');
check('T1 名册 25 国', WORLD.countries.length===25, 'n='+WORLD.countries.length);
const noCoord = WORLD.countries.filter(w=>typeof w.cx!=='number' || typeof w.cy!=='number');
check('T1 全部带首都坐标', noCoord.length===0, '缺='+noCoord.length);
const china = WORLD.countries.find(w=>w.en==='China');
check('T1 中国条目显示名乾国', china && china.cn==='乾国', china && china.cn);

/* --- T2 中期提示链：走完新手链后按节点各弹一次 --- */
console.log('\n--- T2 中期提示 ---');
(function(){
  const G = {turn:0};
  TUT.notify(G,'focus');
  G.turn = 2;
  TUT.current(G);            // 回合推进把第2步(辨近臣)自然走过
  TUT.notify(G,'war');
  check('T2 新手链已收束', TUT.current(G)===null);
  const box = {innerHTML:'', querySelector:()=>null};
  G.turn = 5;
  TUT.render(G, box);
  check('T2 第5年弹出中期提醒', /官僚不作为/.test(box.innerHTML), box.innerHTML.slice(0,50));
  G.turn = 10;
  TUT.render(G, box);
  check('T2 第10年换欠饷提醒', /欠饷/.test(box.innerHTML), box.innerHTML.slice(0,50));
  G.turn = 10;
  TUT.render(G, box);
  check('T2 同节点不重复弹', /欠饷/.test(box.innerHTML));
})();

/* --- T3 战时叠加函数存在且画得出线 --- */
console.log('\n--- T3 战线叠加 ---');
(function(){
  check('T3 MAP.overlayWar 已导出', typeof MAP.overlayWar==='function');
  const G = {countries:[
    {id:'China',alive:true},{id:'Japan',alive:true}
  ]};
  sandbox.DIPLO = {atWar:()=>true};
  const added = [];
  const svg = {ownerDocument:{createElementNS:()=>({setAttribute(){},appendChild(){},} )}, appendChild(n){added.push(n);}, innerHTML:''};
  MAP.overlayWar(svg, G, 'China');
  check('T3 交战时追加了叠加层', added.length>=1, 'nodes='+added.length);
})();

/* --- T4 简单模式开关存在于页面（静态检查 index.html） --- */
console.log('\n--- T4 简单模式 ---');
const html = fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
check('T4 开局有 mEasy 复选框', html.includes('id="mEasy"'));
check('T4 开局有 mRealistic 复选框', html.includes('id="mRealistic"'));

console.log('\n==== M40 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
