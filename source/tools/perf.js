/* perf.js — M79 年度结算耗时审计：30 年全量，记录每次 endYear 计算耗时
   用法：node tools/perf.js（只测纯计算，不含浏览器 DOM 重绘） */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const sandbox = { console, Math, process, performance,
  document:{addEventListener(){}, createElement(){return{style:{},setAttribute(){},appendChild(){}}}, body:{appendChild(){}}},
  localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}} };
vm.createContext(sandbox);
['engine.js','nations.js','world.js','geo.js','diplomacy.js','un.js','journal.js','factions.js','cabinet.js','crisis.js','war.js','civil.js','graph.js','map.js','ig.js','tech.js','resource.js','intel.js','ideo.js','globalcrisis.js','trait.js','era.js','chains-run.js','leaders.js'].forEach(f=>{
  vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'), sandbox);
});
vm.runInContext('globalThis.newGame=newGame;globalThis.endYear=endYear;', sandbox);

let max = 0, sum = 0, n = 0, restarts = 0;
sandbox.newGame('China', null);
while(n < 30){
  const t0 = (sandbox.performance||performance).now();
  const r = sandbox.endYear();
  const dt = ((sandbox.performance||performance).now() - t0);
  if(!r || r.end){ restarts++; sandbox.newGame('China', null); continue; }
  max = Math.max(max, dt); sum += dt; n++;
}
console.log('采样年数: '+n+'（覆灭重启 '+restarts+' 次）');
console.log('单次结算平均: '+(sum/Math.max(1,n)).toFixed(3)+' ms');
console.log('单次结算峰值: '+max.toFixed(3)+' ms  （红线 200ms）');
console.log(max < 200 ? '结论：纯计算结算远低于 200ms，瓶颈在浏览器 DOM 重绘，见 M79 脏值检查' : '结论：计算侧超标，需拆循环');
