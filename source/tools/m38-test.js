/* m38-test.js — M38：遣使劳军破雾、节点图守军粉饰、固定布局小节点连线
   用法：node tools/m38-test.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process,
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','events-real.js','journal.js','leaders.js','war.js','graph.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext(`
;globalThis.__setG=function(v){G=v;}; globalThis.__NODE=NODEGRAPH;
`, sandbox);
const NODE = sandbox.__NODE;

let pass=0, fail=0;
function check(n,c,d){ if(c){pass++;console.log('[PASS] '+n+(d?'  '+d:''));}else{fail++;console.log('[FAIL] '+n+(d?'  '+d:''));} }

/* --- T1 遣使劳军：破雾两回合，到期复蒙 --- */
console.log('\n--- T1 遣使劳军破雾 ---');
(function(){
  const A = {court:{favoured:1,powerful:0,loyal:0}, secretPolice:false, treasury:50};
  check('T1 初始蒙蔽', NODE.intelVeiled(A)===true);
  NODE.clearVeil(A);
  check('T1 劳军后见真章', NODE.intelVeiled(A)===false, 'turns='+A._clearVeilTurns);
  NODE.stepSupply({}, A);
  check('T1 第一回合后仍真章', NODE.intelVeiled(A)===false, 'turns='+A._clearVeilTurns);
  NODE.stepSupply({}, A);
  check('T1 第二回合后复蒙', NODE.intelVeiled(A)===true, 'turns='+A._clearVeilTurns);
})();

/* --- T2 节点图守军粉饰：蒙蔽显示弱于实际，劳军后露实数 --- */
console.log('\n--- T2 图上守军粉饰 ---');
(function(){
  const A = {id:'A',name:'甲',mil:120,treasury:50,supply:1,court:{favoured:1},secretPolice:false,alive:true,gdp:100};
  const B = {id:'B',name:'乙',mil:80,treasury:50,alive:true,gdp:100};
  const G = {year:2000, countries:[A,B], _frontier:[['A','fort','B','fort']]};
  sandbox.__setG(G);
  NODE.ensure(G,A); NODE.ensure(G,B);
  const svg = {setAttribute(){}, innerHTML:''};
  NODE.renderGraph(svg, G, 'A', null);
  const realGar = Math.round(3*10 + B.mil/4);      // def=3 → 30 + 20 = 50
  const fakeGar = Math.round(realGar*0.6);         // 30
  check('T2 蒙蔽：图上守军为粉饰值 '+fakeGar, svg.innerHTML.includes('守军约 '+fakeGar), 'real='+realGar);
  check('T2 蒙蔽：实数 '+realGar+' 不上图', !svg.innerHTML.includes('守军约 '+realGar));
  NODE.clearVeil(A);
  const svg2 = {setAttribute(){}, innerHTML:''};
  NODE.renderGraph(svg2, G, 'A', null);
  check('T2 劳军后：图上露实数 '+realGar, svg2.innerHTML.includes('守军约 '+realGar));
})();

/* --- T3 固定布局：viewBox、连线、节点数上限、小球半径 --- */
console.log('\n--- T3 布局与数量 ---');
(function(){
  const A = {id:'A',name:'甲',mil:120,treasury:50,supply:1,court:{},secretPolice:false,alive:true,gdp:200};
  const B = {id:'B',name:'乙',mil:80,treasury:50,alive:true,gdp:100};
  const C = {id:'C',name:'丙',mil:60,treasury:50,alive:true,gdp:100};
  const G = {year:2000, countries:[A,B,C],
    _frontier:[['A','fort','B','fort'],['A','fort','C','fort']]};
  sandbox.__setG(G);
  NODE.ensure(G,A); NODE.ensure(G,B); NODE.ensure(G,C);
  const svg = {setAttribute(){}, innerHTML:''};
  NODE.renderGraph(svg, G, 'A', null);
  const lines = (svg.innerHTML.match(/<line /g)||[]).length;
  const circles = (svg.innerHTML.match(/<circle /g)||[]).length;
  check('T3 有连线（内部+前线）', lines >= 4, 'lines='+lines);
  check('T3 节点 ≤10', circles <= 10, 'circles='+circles);
  check('T3 我方小球 r=12', svg.innerHTML.includes('r="12"'));
  check('T3 敌要塞 r=11 红圈', svg.innerHTML.includes('r="11"'));
  check('T3 前线为红色虚线', svg.innerHTML.includes('stroke-dasharray'));
})();

console.log('\n==== M38 结果：'+pass+' PASS / '+fail+' FAIL ====');
process.exit(fail?1:0);
