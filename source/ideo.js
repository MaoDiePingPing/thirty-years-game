/* ============================================================
   M66 意识形态：民主宪政 / 一元统合 / 神权保守 / 左翼革命
   同意识形态天然 +30 好感，异质 −30；颜色革命可翻转。
   ============================================================ */
const IDEO = (function(){
  var CL = (typeof clamp === 'function') ? clamp
        : function(v,a,b){ a=(a==null?-100:a); b=(b==null?100:b); return Math.max(a,Math.min(b,v)); };

  const LIST = {
    dem:  {n:'民主宪政', color:'#3a7bd5'},
    uni:  {n:'一元统合', color:'#d53a3a'},
    the:  {n:'神权保守', color:'#3aa856'},
    left: {n:'左翼革命', color:'#e08a3a'}
  };

  function of(c){
    if(!c) return 'dem';
    if(c.ideology) return c.ideology;
    if(c.id==='Russia' || c.id==='Iran') return 'the';
    if(c.id==='China' || c.regime==='unitary_syncretic') return 'uni';
    if(c.id==='India' || c.id==='United States of America' || c.id==='Germany' || c.id==='Japan' || c.id==='France' || c.id==='United Kingdom') return 'dem';
    return 'dem';
  }

  /* 意识形态关系修正：同质 +30，异质 −30 */
  function relMod(a, b){ return of(a)===of(b) ? 30 : -30; }

  function flip(c, ideo){
    if(!LIST[ideo]) return false;
    c.ideology = ideo;
    return true;
  }

  /* 开局落定 */
  function init(G){
    if(!G || !G.countries) return;
    G.countries.forEach(function(c){ c.ideology = of(c); });
  }

  return { LIST, of, relMod, flip, init };
})();
