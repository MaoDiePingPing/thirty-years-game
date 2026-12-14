/* 生成截图用页面：把 index.html 的脚本原样加载，再注入一段驱动，摆出要看的局面 */
const fs=require('fs');
let h=fs.readFileSync('index.html','utf8');

const drv=`
<script>
(function(){
  window.__errs=[];
  window.onerror=function(m,src,l){ window.__errs.push(m+' @'+(src||'').split('/').pop()+':'+l); };
  try{ localStorage.clear(); }catch(e){}

  function clean(){
    document.querySelectorAll('.modal').forEach(function(e){ e.classList.remove('on'); });
    document.body.style.overflow='';
  }
  /* 关掉开局的国家创建器：boot 里 400ms 后会弹，这里每 200ms 压一次 */
  var killer=setInterval(function(){
    var c=document.getElementById('creator'); if(c) c.classList.remove('on');
  },200);
  setTimeout(function(){ clearInterval(killer); },3000);

  try{
  newGame('China',null);
  if(typeof DIPLO!=='undefined') DIPLO.init(G);

  var foe=null;
  if(typeof WAR!=='undefined'){
    G.countries.forEach(function(c){
      if(foe||!c.alive||c.id==='China') return;
      try{ DIPLO.add(G,'China',c.id,-80); }catch(e){}
      var r=WAR.declare(G,'China',c.id,'border');
      if(r&&r.ok) foe=c;
    });
  }
  if(typeof NOTIF!=='undefined'&&foe){
    [['⚔','向 '+foe.name+' 宣战'],['📯','阶段指令：推进'],['🏁','议程完成：保持增长'],
     ['✖','议程失败：摆脱制裁'],['📒','分类账已更新'],['🛢','油价上涨 8%'],
     ['🤝','与德国签署贸易协定'],['⚠','边境摩擦升级'],['🎖','新将领上任']].forEach(function(x){
      NOTIF.push(G,{icon:x[0],label:x[1],action:function(){}});
    });
  }
  if(typeof AGENDA!=='undefined'&&G&&!G.agendas) AGENDA.generate(G,player());

  G.pendingChain=null; G._news=null; G.lastPeace=null;
  clean(); renderAll(); clean();
  }catch(e){
    var e1=document.createElement('pre'); e1.id='probe';
    e1.textContent=JSON.stringify({fatal:String(e&&e.stack||e)});
    document.body.appendChild(e1);
  }

  setTimeout(function(){
    clean();
    if(location.hash==='#map'){
      var g=document.querySelector('.grid'); if(g) g.style.display='none';
      var mn=document.querySelector('main'); if(mn) mn.style.paddingTop='0';
      window.scrollTo(0,0);
    }
    if(location.hash==='#attack'&&window.ATTACK) window.ATTACK.open(G,'China');
  },600);

  setTimeout(function(){
    if(location.hash!=='#attack') clean();
    var mp=document.getElementById('map');
    var r=mp?mp.getBoundingClientRect():{width:0,height:0};
    var pr=document.createElement('pre'); pr.id='probe';
    pr.textContent=JSON.stringify({
      errs:window.__errs,
      foe:foe?foe.id:null,
      wars:Object.keys(G.war||{}),
      mapW:Math.round(r.width), mapH:Math.round(r.height),
      tbl:(function(){
        var tb=document.querySelector('#worldBody');
        if(!tb) return 'none';
        var t=tb.closest('table'), pn=tb.closest('.panel-b');
        var last=t.querySelector('thead th:last-child').getBoundingClientRect();
        var pr=pn.getBoundingClientRect();
        return 'tblR='+Math.round(last.right)+' panelR='+Math.round(pr.right)+
               ' tblW='+Math.round(t.getBoundingClientRect().width)+' panelW='+Math.round(pr.width);
      })(),
      atkBody:(document.getElementById('attackBody')||{}).textContent
        ? (document.getElementById('attackBody').textContent.slice(0,160)) : 'none'
    });
    document.body.appendChild(pr);
  },1200);
})();
<\/script>
`;
h=h.replace('</body>', drv+'</body>');
fs.writeFileSync('_shot.html',h,'utf8');
console.log('ok');
