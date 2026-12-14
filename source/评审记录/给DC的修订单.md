# 给 DC 的修订单（针对那份 M1~M12 交接包）

一句话结论：**骨架对，参数和字段名错得很严重，照写会崩在第一个函数上。**

分四组。A 组是照写就报错，B 组是照写会倒退到我们踩过的坑，C 组是架构冲突会打架，D 组是你提得对、我们确实没有，我接。

---

## A 组：字段名错，照写直接 undefined 连锁

原包第 0 节写国家对象字段是 `gdp, treasury, debt, taxRate, unrest, corruption, stability, legitimacy, factions, tension, armyLoyal, patron, overreach, leader, heirs, king`。

**实际字段名（engine.js:56 附近，`buildCountry`）：**

```js
{
  id, name, cn, en, regime,
  pop, gdp, ind, agr, tech, mil,
  corr,      // 不是 corruption
  open, coh, // 开放度、凝聚力，原包完全没提
  stab,      // 不是 stability
  legit,     // 不是 legitimacy
  unrest, treasury, debt, rigid, gdpShock,
  alive, ai, pending, cause, hist
}
```

差异清单：

| 原包写法 | 实际写法 | 后果 |
|---|---|---|
| `c.corruption` | `c.corr` | 恒为 undefined，`corruption/300` → NaN |
| `c.stability` | `c.stab` | 同上 |
| `c.legitimacy` | `c.legit` | 同上 |
| `c.taxRate` | **不存在**，税率是 `rev = gdp × 0.34 × (1−corr/250) × (0.80+open/250)` 隐式算的 | 照着写会多出一个永不生效的字段 |
| `c.tension`（顶层） | `c.pow.tension`，由 POWER 模块管，三组 `sec/adm, det/con, conc/coord`，**和恒为 100** | 顶层读不到，且三组此消彼长，不能独立赋值 |
| `c.factions` | 有，但由 `FACTIONS.init(c)` 生成，且必须先调 `FACTIONS.init` 再读 | 直接构造对象会停在旧政体 |

`patron / overreach / armyLoyal / leader / heirs / king` 都在 `LEADERS.card(c)` 的返回里，但**存储位置是 `c.succ` / `c.dyn` 等子对象**，不是顶层。原包写得像顶层字段，读的时候会全空。

`G` 的形状也不对：原包写 `G = { year, player, countries, log, pendingChain }`，实际还有 `G.turn`、`G._shockedEvents`，且 `pendingChain` 是数组不是单值。

**这一组的修法**：让 DC 别自己臆造字段，直接以本文件为准；不确定的字段先 `console.log(Object.keys(c))` 再写。

---

## B 组：公式是我们第一版，实测已被否掉

### B1. `compliance`（原包 M1）

原包：
```js
compliance = CL(0.35 + D * 0.9 - gridlock/220 - hollow/260 - corruption/300, 0, 1)
```

实际（fiscal.js:85-95）：
```js
const v = 0.30
        + f.dep * 0.45          // 不是 0.9
        + (c.open||50) * 0.005  // 原包漏掉的第二条路
        - f.gridlock/220
        - f.hollow/260
        - (c.corr||50)/260;
return CL(v, 0, 1);
```

**为什么必须改**：原包只给了一条路（依赖度），且系数 0.9 太陡。后果是低依赖度国家执行率直接砸到 0.35 以下，一元统合制连自己的事都办不了。实测代价：世界存活从 21.1 掉到 18.2，等于给所有国家加税。

我们加的 `open × 0.005` 是第二条路：**依赖度是钱的路子，开放度是规矩的路子。两条都断，才叫真停转。**

必须成立的梯度（这才是这条机制唯一的验收标准）：
- 民主宪政 30 年 `gridlock` = 0
- 一元统合制 = 10（**不能是 0**，是 0 玩家永远看不见这条机制）
- 军政府 = 38
- 失败国家 = 60

### B2. 停转推进（原包 M2）

原包：`gridlock += (1-compliance)*6.5 - 恢复力`，恢复力"由 centralShare 和 legitimacy 决定"。

实际：
```js
推 = (1 - f.compliance) * 5 / (1 + f.gridlock/40)   // 分母是阻尼
恢复力 = CL(f.centralShare*1.7 + ((c.open||50)-50)*0.008 + (c.legit||50)/85
            + ((c.coh||50)-50)*0.02, 0, 5)
```

两个必须改的点：

1. **分母 `(1 + gridlock/40)` 不能省。**这是阻尼：越停越推不动。没有它，三十年内必爆。
2. **恢复力里 `open` 的系数是 `(open−50)×0.008`，不是 `open×0.019`。** 这一条是校准出来的：封闭体制没有外部约束，坏习惯改不了，自我修复能力本来就弱。用 `open×0.019` 会让健康的一元统合制也年年漏。

### B3. 维持成本乘子（原包 M8）

原包：`upkeepMultiplier = 1 + unrest/100*0.85 + gridlock/100*0.6`

实际：
```js
upkeepMultiplier = 1 + max(0, unrest - 8)/100 * 0.85
                   + gridlock/100 * 0.30 + hollow/100 * 0.22
```

`unrest − 8` 是拿基线值做扣减。**不做这个扣减，基线国家一开局就多交钱**，这是同类错误。

### B4. 崩解门槛（原包 M4）—— 这条最要命

原包写的开钟条件：

```
军力 < 35 且 国库 < 年支出 0.5 倍
停转 > 75 且持续三年
造王者越权 > 85 且合法 < 40
```

**停转 > 75 这扇门在真实对局里永远开不了。**

探针实测（30 国 × 30 年，`tools/probe-lifeline.js`）：动乱最高 **18**、停转最高 **33**、空心最高 **37**。这是踩过三次的坑——第一版崩解门槛定 55，机制只在构造数据里活过，真局里一次没触发。

实际（fiscal.js:234-246）：
```js
const broke  = (c.treasury||0) < annualExp(c) * 0.45;
const stopped = f.gridlock > 25 || f.hollow > 30
             || (DYNASTY && DYNASTY.isCritical(c));
const hurt   = (DYNASTY && c.dyn)
             ? (c.dyn.captured > 0.35 || c.dyn.trust < 45 || c.dyn.backbone < 35)
             : false;
return loy < 40 && broke && stopped && hurt;   // 四道门
```

**第四道门 `hurt` 不能省。**只靠"钱断+枪不认+停转"三道门，所有穷国一起判死，债务违约那条慢性病死法被吞掉。加 `hurt` 之后玩家死亡率从 33% 压回 25%。

另：原包写"结局三类 45% 军头割据 / 35% 嘴炮上位 / 20% 外部接管"，我们实测分布是 **45 / 32 / 23**，你那组 35/20 的数没对上，可能是随手写的。

### B5. M3 话语先行的符号写反了

原包写"第 1 段 narrativeShift 改措辞，**扣除合法性 6 点**"，同一段又写"合法性代价 +6"。**扣还是加，同一段里自相矛盾。**

实际：
```js
coverage = CL((100 - c.open)*0.006 + c.pow.tension.sec*0.004, 0, 1)
resistCut = coverage * 0.75
合法性代价 = -1.2         // 不是 5~6
胜负乘子 p *= (1 + coverage*0.30)，上限 0.92
coverage < 0.35 → 合法性代价翻倍（"话没说到位，这一手等于硬来"）
```

顺带：`coverage` 不是"宣传机关控制度 × 0.6 + 张力/200"，我们没有宣传机关那个变量。封闭程度和安全感张力才是实际能读到的两个数。

### B6. M6 速度不能做成按钮

原包 M6 给回 `fast` / `slow` 两档按钮。**我们明确没做，而且判断过为什么不做。**

做成按钮，就变成玩家随手能点的好选项。可现实里没人会选"慢"。慢是被动的，是换人换出来的。

实际做法：跟踪 `(leader.name, leader.since)` 是否变了：
```js
变了 且 retinue ≥ 50: decisionLatency += 10 + retinue*0.12; investHold += 8 + retinue*0.10
变了 但班底薄:         decisionLatency += 4
每年衰减:              decisionLatency -= 3; investHold -= (4 + latency*0.05)
investHold > 60:      gdp 增速 × 0.5
```

实测一年一换十二任，观望值 0→10→19→27→35→41→47→53→57→61→65→69，增速砍半。不换人的对照组峰值 0。

---

## C 组：架构冲突，塞进 FISCAL 会和现有模块打架

原包第 3 节要求"把 M9~M12 必须写进 `FISCAL.step`"。

**不对。M9~M12 已经在独立模块 `dynasty.js`（约 420 行）里落地了**，且变量命名和原包不一样：

| 原包 | 实际 | 说明 |
|---|---|---|
| `c.fiscal.lifeline = { active, type, strength }` | `c.dyn.lifeline`（**数值 0~1**）+ `c.dyn.cut`（布尔） | 对象和数值不兼容，读 `.strength` 会 undefined |
| `currencyCredit`（M9、M12 两处同名，指同一件事） | `c.dyn.trust` | 三个名字一个东西，必须统一 |
| 收割顺序"中产 → 基层官僚 → 农民" | `c.dyn.backbone`（基本盘，含中产+基层官僚，0~100）+ `c.dyn.captured`（累计收走的存量，按年支出倍数） | 原包写成三个群体分别收割，实际是一个连续变量 |
| — | `c.dyn.info`（征管信息能力）、`c.dyn.overlays`（税外加了几层） | 原包漏掉的死结所在 |

如果 DC 按原包把 M9~M12 塞进 `FISCAL.step`，会和 `DYNASTY.step` 重复推进同一批变量，**每年扣两次信用**。

正确挂法：`fiscal.js` 只在四处调 `DYNASTY`（`growthMul` / `isCritical` / `decayBonus` / `startCollapse` 里断管），其余归 `DYNASTY.step` 自己走。

---

## D 组：你提得对、我们确实没有的（这三条我接）

### D1. M11 改革者反噬 —— 真缺，而且这是用户材料的核心论点

原包写：`reformerBacklash` 到 3 触发反噬，改革者本人被清，合法性 +4（买路钱），`structuralReformDead = true`。

我们代码里搜不到 `reformerBacklash` / `structuralReformDead`，**确实没做。**

这条必须接。它就是用户那段话里那句"凡是真去动财政的人，最后都被收拾了"——刘晏被杨炎杀，杨炎一年后被赐死；脱脱被贬；钱江第二年就被上司收拾；王云五被逼下台；蒋经国登报谢罪。

**结构性的无解在这里**：真能解决财政问题的办法，第一招动的都是权力结构，而权力结构动不了。所以改革者必然被清，清掉之后那条结构性解法永久锁死。

### D2. §4 变号点函数 —— 真缺

原包要求"计算 `riskPassive` 达到多少时，先动比不动更划算"。搜 `riskPassive` / `grabChance` / `breakeven`，**全部不存在。**

我们的继承博弈有搏命胜率 `p`（动态门槛那个公式），有 `coupBonus`，但确实没有显式的"苟着 vs 先动手"两笔账对照。这个视角是对的：**不动不是零风险，不动是被动挨清洗。**

### D3. demo.html 那种形态 —— 真缺

原包要"实时表格 + 折线图 + 重跑 + 结局分布"的批量推演页。

我们只有单局交互页（`index.html`）和命令行 sim（`tools/sim-full.js`）。**批量推演的可视化页面确实没有**，30 国 × 30 年的分布只能看终端文字。这个形态值得做。

---

## 附：真实参数速查（DC 写代码时照这个）

```js
// 政体初值（FISCAL.initCountry）
dep  = 转移支付/地方支出，0.16 ~ 0.62
lifeline（dynasty）= 一元统合 0.42 / 神权 0.45 / 世袭 0.40 / 军政府 0.38
                    / 技术官僚 0.32 / 失败国家 0.22 / 民主 0.18 / 自由放任 0.14
info = CL(45 - corr*0.2 + open*0.4, 10, 95)
backbone 初值 78，trust 初值 68

// 六种搞钱手段（按年支出计进账 / 信用 / 基本盘 / 冷却年）
税外加税    12%  / -2  / -2  / 1
卖官        15%  / -2  / -1  / 2
加抽核心财源 25%  / -1  / -4  / 2
借外债      60%  / -3  /  0  / 2
改钞        35%  / -12 / -9  / 3
强制兑换    90%  / -26 / -30 / 6

// 征管死结（这条是设计核心，别改）
eff      = CL(0.45 + capacity*0.55, 0.3, 1)
capacity = CL(0.35 + info/160 - overlays*0.04, 0.15, 1)
// 税外加得越多，账越看不清，下一手能收到的越少

// 崩解加速（decayBonus，加在 perDay 上）
(trust<45 ? (45-trust)*0.004 : 0)
+ (backbone<50 ? (50-backbone)*0.006 : 0)
+ min(0.10, infl/900)
+ (cut ? 0.10 : 0)
```

---

## 最后一条，写给 DC 的规矩

原包第 5 节验收线写的是"用构造数据测通过"。**这条不够，我们已经栽过三次。**

构造数据能过的机制，不等于真实对局里会发生。必须先跑探针，看实际分布——`max(unrest)` 多少、`max(gridlock)` 多少、`max(hollow)` 多少——再定门槛。

三次栽的地方：
1. 造王者 `payRetinue` 阈值定 30 → 20 局触发 210 次大换人，走马灯
2. 崩解门槛定 55 → 三十年一次没触发
3. 输血管随机断管 → 门槛挂稳定度，而稳定度常年 80 以上，0 次

所以验收线必须加一条：**"这个机制在 30 年真实对局里至少发生 N 次"**，跑不出这个数就回去改门槛。原包第 5 节列的八条测试里，只有 M10 那条"20 年内必出现"沾到边，其余全是构造数据。

---

## 补一条：我自己也踩了同一个坑，写在这里省你一次

写 M11 的时候我用了 `FISCAL.annualExp(c)` 算年度支出。这个函数**当时根本没导出**——`fiscal.js` 和 `dynasty.js` 各有一份一模一样的私有实现，谁也没往外给。

我写的是：

```js
var exp = (typeof FISCAL !== 'undefined' && FISCAL.annualExp)
  ? FISCAL.annualExp(c) : (c.gdp||100) * 0.2;
```

代码不崩，跑得比谁都顺，测试也过了。因为它静默走了兜底分支，用 `gdp × 0.2` 当年度支出。

而这个假估算比真值**高了大约七成**（真公式是 `gdp*0.12 + mil*0.05 + debt*0.05 + ...`）。结果所有门槛都算错，机制该触发的全没触发，跑出来"封路 0 国"，我还以为是概率调得保守。

**教训：`typeof` 保护会把错误变成静默的。**有保护不等于接对了。

所以给你两条硬规矩：

1. **调用任何跨模块的函数之前，先 `grep -n "return {" 那个文件` 看它到底导出了什么。**别凭名字猜。
2. **兜底分支必须打日志**。上面那段正确的写法是：

```js
if(!(typeof FISCAL !== 'undefined' && FISCAL.annualExp)){
  console.warn('[接口缺失] FISCAL.annualExp 不存在，engine 会静默降级到 gdp*0.2');
}
```

跑一次就能看见的错，别让它活到"调参数"那一步。我当时调了三轮 heat 系数，全是在给一个接口 bug 打补丁。
