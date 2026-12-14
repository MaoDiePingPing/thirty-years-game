/* ============================================================
   三十年 · 国家名册
   初始数值为「游戏平衡设定」，不是对任何现实国家的评价。
   只区分物质条件（人口/经济/工业/农业/科技/军力），
   政治类数值统一从 50 起，由玩家决策改变。
   ============================================================ */

const NATIONS = [
  {en:"United States of America", cn:"美国",       regime:"民主宪政", pop:340,  gdp:220, ind:88, agr:70, tech:95, mil:98},
  {en:"China",                    cn:"乾国",       regime:"unitary_syncretic", pop:1410, gdp:190, ind:95, agr:55, tech:78, mil:82},
  {en:"Germany",                  cn:"德国",       regime:"民主宪政", pop:84,   gdp:110, ind:85, agr:50, tech:85, mil:45},
  {en:"Japan",                    cn:"日本",       regime:"民主宪政", pop:124,  gdp:105, ind:82, agr:35, tech:88, mil:45},
  {en:"India",                    cn:"印度",       regime:"民主宪政", pop:1430, gdp:95,  ind:60, agr:70, tech:55, mil:70},
  {en:"United Kingdom",           cn:"英国",       regime:"民主宪政", pop:68,   gdp:95,  ind:65, agr:45, tech:80, mil:62},
  {en:"France",                   cn:"法国",       regime:"民主宪政", pop:68,   gdp:90,  ind:68, agr:65, tech:78, mil:65},
  {en:"Russia",                   cn:"俄罗斯",     regime:"unitary_syncretic", pop:144,  gdp:70,  ind:62, agr:50, tech:60, mil:85},
  {en:"Brazil",                   cn:"巴西",       regime:"民主宪政", pop:216,  gdp:75,  ind:55, agr:75, tech:45, mil:40},
  {en:"Canada",                   cn:"加拿大",     regime:"民主宪政", pop:39,   gdp:70,  ind:60, agr:60, tech:75, mil:30},
  {en:"South Korea",              cn:"韩国",       regime:"民主宪政", pop:52,   gdp:70,  ind:80, agr:30, tech:85, mil:68},
  {en:"Australia",                cn:"澳大利亚",   regime:"民主宪政", pop:26,   gdp:65,  ind:55, agr:55, tech:72, mil:35},
  {en:"Mexico",                   cn:"墨西哥",     regime:"民主宪政", pop:129,  gdp:60,  ind:58, agr:55, tech:40, mil:25},
  {en:"Indonesia",                cn:"印度尼西亚", regime:"民主宪政", pop:280,  gdp:55,  ind:50, agr:65, tech:35, mil:35},
  {en:"Turkey",                   cn:"土耳其",     regime:"unitary_syncretic", pop:85,   gdp:45,  ind:55, agr:60, tech:45, mil:60},
  {en:"Saudi Arabia",             cn:"沙特阿拉伯", regime:"神权国家", pop:36,   gdp:45,  ind:45, agr:15, tech:40, mil:45},
  {en:"Poland",                   cn:"波兰",       regime:"民主宪政", pop:37,   gdp:40,  ind:58, agr:55, tech:55, mil:40},
  {en:"Argentina",                cn:"阿根廷",     regime:"民主宪政", pop:46,   gdp:38,  ind:45, agr:70, tech:42, mil:25},
  {en:"Iran",                     cn:"伊朗",       regime:"神权国家", pop:89,   gdp:35,  ind:45, agr:40, tech:38, mil:50},
  {en:"South Africa",             cn:"南非",       regime:"民主宪政", pop:60,   gdp:30,  ind:42, agr:45, tech:40, mil:25},
  {en:"Egypt",                    cn:"埃及",       regime:"军政府",   pop:112,  gdp:28,  ind:40, agr:55, tech:30, mil:45},
  {en:"Nigeria",                  cn:"尼日利亚",   regime:"民主宪政", pop:223,  gdp:22,  ind:25, agr:60, tech:20, mil:25},
  {en:"Vietnam",                  cn:"越南",       regime:"unitary_syncretic", pop:100,  gdp:20,  ind:50, agr:65, tech:38, mil:40},
  {en:"Pakistan",                 cn:"巴基斯坦",   regime:"民主宪政", pop:240,  gdp:18,  ind:30, agr:65, tech:25, mil:55},
  {en:"Singapore",                cn:"新加坡",     regime:"技术官僚", pop:6,    gdp:30,  ind:70, agr:5,  tech:82, mil:30}
];

/* 按英文名索引，方便和 WORLD 对应 */
const NATION_BY_EN = {};
NATIONS.forEach(function(n){ NATION_BY_EN[n.en] = n; });
