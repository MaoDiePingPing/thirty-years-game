/* ============================================================
   M41 / M42 地缘底表：接壤邻接、沿海港口、节点物理锚点
   —— 不依赖外网，手写 25 国的简化现实邻接关系。
   —— 接壤国关系天然逐年摩擦下降；跨海宣战需己方港口或盟友接壤跳板。
   依赖：WORLD（world.js）；NODEGRAPH 可选（节点锚点）。
   ============================================================ */
const GEO = (function(){

  /* 简化现实接壤表（只收录本表 25 国之间的陆上边界，群岛与岛国不连） */
  const BORDERS = {
    'China': ['Russia','India','Vietnam','Pakistan'],
    'Russia': ['China','Poland'],
    'India': ['China','Pakistan'],
    'Pakistan': ['India','China','Iran'],
    'Vietnam': ['China'],
    'Germany': ['Poland','France'],
    'Poland': ['Germany','Russia'],
    'France': ['Germany'],
    'United States of America': ['Canada','Mexico'],
    'Canada': ['United States of America'],
    'Mexico': ['United States of America'],
    'Saudi Arabia': ['Turkey','Egypt','Iran'],
    'Turkey': ['Saudi Arabia','Egypt','Iran'],
    'Egypt': ['Saudi Arabia','Turkey'],
    'Iran': ['Saudi Arabia','Turkey','Pakistan']
  };

  /* 沿海国：拥有港口，可跨海远征 */
  const COASTAL = {
    'China':1,'United States of America':1,'Canada':1,'Mexico':1,'Brazil':1,
    'United Kingdom':1,'Japan':1,'Germany':1,'France':1,'India':1,
    'Indonesia':1,'Australia':1,'Saudi Arabia':1,'Turkey':1,'Egypt':1,
    'South Korea':1,'Vietnam':1,'Nigeria':1,'Argentina':1,'Singapore':1
  };

  function adjacent(aId, bId){
    const l = BORDERS[aId];
    return !!(l && l.indexOf(bId) >= 0);
  }

  function coastal(id){ return !!COASTAL[id]; }

  /* 港口跳板：己方沿海，或盟友与目标接壤可借道 */
  function portBridge(G, aId, bId){
    if(coastal(aId)) return true;
    const ally = (G.alliance||{});
    return G.countries.some(function(c){
      if(!c.alive || c.id === aId) return false;
      const k1 = [aId,c.id].sort().join('-');
      const k2 = [c.id,aId].sort().join('-');
      if(!(ally[k1] || ally[k2])) return false;
      return adjacent(c.id, bId);
    });
  }

  /* M41 节点物理锚点：相对首都 cx,cy 的偏移（WORLD 投影坐标，约 1000×400） */
  const ANCHOR = {
    capital:    [0, 0],
    industrial: [16, -7],
    agrarian:   [13, 13],
    port:       [-13, 15],
    fort:       [-15, -11]
  };
  function anchor(w, type){
    const off = ANCHOR[type] || [0,0];
    return {x: w.cx + off[0], y: w.cy + off[1]};
  }

  /* 关系地缘标签：接壤 / 隔海 / 盟友跳板 */
  function geoTag(G, aId, bId){
    if(adjacent(aId,bId)) return '接壤';
    if(coastal(aId)) return '隔海（己方有港口）';
    if(portBridge(G,aId,bId)) return '盟友跳板';
    return '跨海（无港口无跳板）';
  }

  return {adjacent:adjacent, coastal:coastal, portBridge:portBridge,
          anchor:anchor, geoTag:geoTag, BORDERS:BORDERS, COASTAL:COASTAL};
})();
