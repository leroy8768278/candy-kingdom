# 糖果王国 - WorkBuddy 落地执行计划

> 这份文档告诉你：**如何用 WorkBuddy 一步步把游戏真正做出来**。
> 每个阶段提供可直接使用的 WorkBuddy 指令（Prompt），复制粘贴即可执行。

---

## 🗺️ 总体路线图

```
Phase 1（第1-2周）核心玩法 Demo
  └─ 能玩通1关，手感验证完成

Phase 2（第3-5周）完整关卡系统
  └─ 90关全部可玩，难度曲线正常

Phase 3（第6周）社交分享
  └─ 微信分享、好友体力赠送上线

Phase 4（第7周）音效美术整合
  └─ 完整视听体验

Phase 5（第8-9周）测试优化上线
  └─ 真机测试通过，提审发布
```

---

## ⚡ Phase 1：核心玩法 Demo（第1-2周）

### 目标
- 能运行的 8×8 棋盘
- 拖拽交换糖果
- 3+ 匹配消除
- 下落补充
- 分数计数

### WorkBuddy Task 1.1 — 初始化 Cocos Creator 项目

```
帮我初始化一个 Cocos Creator 3.8 的微信小程序项目，项目名叫 candy-kingdom。
按照以下目录结构创建文件夹和空文件：

assets/scripts/core/
  - BoardManager.ts
  - CandyFactory.ts
  - MatchEngine.ts
  - ScoreManager.ts
  - GameStateManager.ts

assets/scripts/data/
  - LevelData.ts
  - LevelConfig.ts
  - UserData.ts

assets/scripts/utils/
  - EventBus.ts
  - AudioManager.ts
  - StorageManager.ts

在项目根目录创建 README.md，内容说明项目结构和启动方式。
```

---

### WorkBuddy Task 1.2 — 实现 EventBus

```
在 assets/scripts/utils/EventBus.ts 中实现一个全局事件总线。

要求：
- TypeScript 实现
- 支持 on(event, callback) 订阅
- 支持 off(event, callback) 取消订阅
- 支持 emit(event, ...args) 触发
- 支持 once(event, callback) 一次性订阅
- 用单例模式，全局唯一

同时在同目录下创建 Events.ts，定义所有游戏事件常量：
EVENT_CANDY_SWAPPED、EVENT_MATCH_FOUND、EVENT_CANDY_REMOVED、
EVENT_BOARD_SETTLED、EVENT_SCORE_UPDATED、EVENT_STEPS_UPDATED、
EVENT_LEVEL_WIN、EVENT_LEVEL_FAIL、EVENT_SPECIAL_TRIGGERED
```

---

### WorkBuddy Task 1.3 — 实现 MatchEngine 消除引擎

```
在 assets/scripts/core/MatchEngine.ts 中实现匹配消除引擎。

棋盘配置：8行 × 8列，糖果类型用 0-4 表示5种颜色。

需要实现以下方法：

1. scanBoard(board: number[][]): Match[]
   - 扫描整个棋盘，找出所有横向和纵向 3+ 连续相同糖果的匹配组
   - 合并 L型、T型连接的匹配（同一消除操作内）
   - 返回 Match 数组，每个 Match 包含：cells: Vec2[]、type: number

2. isValidSwap(board: number[][], posA: Vec2, posB: Vec2): boolean
   - 模拟交换后，判断是否产生至少1个有效匹配
   - 如果没有匹配则返回 false

3. detectSpecialCandy(match: Match): SpecialType | null
   - 4个直线 → 'RAINBOW'
   - 5个及以上直线 → 'ROCKET'
   - L型或T型 → 'BOMB'
   - 两种特殊糖同时消 → 'MAGIC'

4. checkDeadlock(board: number[][]): boolean
   - 遍历所有格子的4个方向，判断是否存在至少1个有效交换
   - 如果不存在，返回 true（死局）

请包含完整的 TypeScript 类型定义，并添加单元测试用例注释。
```

---

### WorkBuddy Task 1.4 — 实现 BoardManager 棋盘管理器

```
在 assets/scripts/core/BoardManager.ts 中实现棋盘管理器，作为 Cocos Creator 的 Component。

依赖：MatchEngine、CandyFactory、EventBus、GameStateManager

需要实现：

1. initBoard(config: LevelConfig): void
   - 随机生成初始棋盘（保证不产生初始匹配）
   - 根据 config 放置障碍物
   - 生成糖果节点并布局到棋盘

2. onCandyTouchStart / onCandyTouchEnd
   - 滑动距离 > 20px 才触发交换
   - 只允许上下左右4个方向

3. executeSwap(posA, posB): Promise<void>
   - 播放交换动画（150ms）
   - 调用 MatchEngine 检测匹配
   - 如果无匹配，弹回动画
   - 有匹配则进入消除流程

4. processMatches(): Promise<void>
   - 消除匹配的糖果（缩放+透明度动画 300ms）
   - 生成特殊糖果（如果触发条件满足）
   - 触发 EVENT_MATCH_FOUND 和 EVENT_CANDY_REMOVED
   - 调用 dropCandies()

5. dropCandies(): Promise<void>
   - 上方糖果按重力下落（ease-out 动画）
   - 顶部补充新糖果
   - 落位后再次调用 scanBoard，实现连锁消除
   - 连锁结束后触发 EVENT_BOARD_SETTLED

6. checkDeadlockAndShuffle(): void
   - 如果死局，自动 shuffle 棋盘并提示玩家

所有动画使用 cc.tween，棋盘采用对象池管理糖果节点。
```

---

### WorkBuddy Task 1.5 — 实现 GameHUD 和分数系统

```
在 assets/scripts/ui/GameHUD.ts 中实现游戏内 HUD 组件。

UI 元素（假设场景中已有节点）：
- 步数显示 Label（节点名：lblSteps）
- 分数显示 Label（节点名：lblScore）
- 目标进度显示（节点名：goalContainer）
- 道具按钮区域（节点名：itemContainer）

需要实现：
1. 监听 EventBus 的 EVENT_SCORE_UPDATED 和 EVENT_STEPS_UPDATED
2. 分数变化时播放数字滚动动画（tween 插值显示）
3. 步数不足3步时，步数颜色变红并轻微抖动
4. 目标进度条根据当前收集数量 / 目标数量显示百分比

在 assets/scripts/core/ScoreManager.ts 中实现分数计算器：
- calculateMatchScore(match: Match, chainLevel: number): number
  公式：糖果数 × 10 + 连锁等级² × 10 + 特殊糖加成
- onMatchFound 监听事件，自动累加分数并广播更新
```

---

## 🏰 Phase 2：完整关卡系统（第3-5周）

### WorkBuddy Task 2.1 — 关卡配置数据生成

```
在 assets/scripts/data/LevelConfig.ts 中，按照以下格式定义所有关卡配置。

关卡结构接口 LevelConfig：
{
  id: number,
  world: number,
  chapter: number,
  rows: number,           // 默认 8
  cols: number,           // 默认 8
  goals: Array<{
    type: 'SCORE' | 'COLLECT' | 'OPEN_HOUSE' | 'CHAIN',
    target: number,
    candyType?: number    // 收集目标时指定糖果类型，-1 表示任意
  }>,
  maxSteps: number,
  obstacles: Array<{
    type: 'JELLY' | 'COOKIE' | 'STONE',
    pos: { r: number, c: number },
    hp: number            // 需要消除几次
  }>,
  lockedCells: Array<{ r: number, c: number }>,
  candyWeights: number[], // 5种糖果出现权重，默认 [20,20,20,20,20]
  specialBonus: number    // 特殊糖额外出现概率
}

请按照以下参数生成 1-30 关的配置数组（参考数值平衡表，已标注各关卡目标类型和步数）。

第1-5关：仅分数目标，无障碍，步数25-30，目标500-1500分
第6-10关：分数或收集目标，步数22-25，目标1500-2500分
第11-15关：收集+步数限制，引入彩虹糖bonus，步数18-22
第16-20关：引入果冻层（JELLY），HP=1，步数20-25
第21-25关：引入饼干（COOKIE），HP=2，步数18-22
第26-30关：混合目标+多种障碍，步数15-18

最终导出 LEVEL_CONFIGS: LevelConfig[] 数组。
```

---

### WorkBuddy Task 2.2 — 关卡选择界面

```
在 assets/scripts/ui/LevelSelect.ts 中实现选关界面。

功能要求：
1. 从 StorageManager 读取用户进度，已通关的关卡显示星级（1-3颗星）
2. 未解锁的关卡显示锁图标（比当前最高通关关卡+1之后的都锁住）
3. 第1关默认解锁
4. 点击已解锁的关卡，跳转到游戏场景并传入 levelId 参数
5. 世界/章节切换 Tab（世界1、世界2）
6. 滚动列表支持惯性滑动

界面布局（3列网格，每格100×100px）：
- 关卡编号
- 星级图标（⭐）
- 锁图标（未解锁时）
```

---

### WorkBuddy Task 2.3 — 结算界面和进度存档

```
实现关卡结算系统：

1. 在 assets/scripts/ui/ResultPanel.ts 中：
   - 胜利动画：星星从左到右逐个飞入（间隔 400ms）
   - 显示获得游戏币数量（根据星级：3星=200，2星=100，1星=50）
   - "再来一次"按钮（扣1体力）
   - "下一关"按钮（扣1体力）
   - 失败界面：显示"差一点点"，提供续命（看广告）或返回选关

2. 在 assets/scripts/utils/StorageManager.ts 中：
   - saveProgress(levelId, stars, score) 存储通关数据
   - 优先写本地缓存（wx.setStorageSync），同步到云数据库（异步，不阻塞）
   - getUserProgress() 读取进度
   - getCoins() / addCoins(amount) / spendCoins(amount) 游戏币管理
   - getStamina() / recoverStamina() 体力管理（根据时间戳计算恢复量）
```

---

## 👫 Phase 3：社交分享（第6周）

### WorkBuddy Task 3.1 — 微信云开发后端

```
在 cloudfunctions/ 目录下创建以下微信云函数：

1. getUserData/index.js
   - 入参：无（自动获取 openid）
   - 逻辑：
     a. 查询 users 集合，若不存在则创建新用户（初始金币500，体力5）
     b. 根据 staminaLastUpdate 计算恢复体力（每30分钟+1，上限10）
     c. 更新数据库并返回最新用户数据
   - 出参：{ coins, stamina, progress }

2. saveProgress/index.js
   - 入参：{ levelId, stars, score }
   - 逻辑：
     a. 只在新星级 > 旧星级时更新（不允许退步）
     b. 计算奖励游戏币并累加
     c. 更新排行榜集合（totalStars）
   - 出参：{ success, coinsEarned, newTotalStars }

3. getLeaderboard/index.js
   - 入参：{ type: 'FRIENDS' | 'WEEKLY' }
   - 逻辑：
     a. 获取当前用户的好友 openid 列表（wx.getFriendCloudStorage）
     b. 联表查询 leaderboard，按 totalStars 降序
     c. 标注当前用户排名
   - 出参：{ list: [{rank, nickname, avatar, totalStars}], myRank }

4. sendGift/index.js
   - 入参：{ toOpenid, type: 'STAMINA' }
   - 逻辑：检查今日是否已赠送，写入 gifts 集合
   - 出参：{ success, message }

请用 Node.js 18 实现，包含完整的错误处理和参数校验。
```

---

### WorkBuddy Task 3.2 — 分享功能实现

```
在 assets/scripts/social/ShareManager.ts 中实现微信分享功能。

1. 通关分享
   - 用 Canvas 动态绘制分享卡片（750×400px）
   - 内容：游戏名称、通关关卡号、星级数、玩家头像和昵称
   - 背景：马卡龙渐变色（粉色→黄色）
   - 调用 wx.shareAppMessage，path 携带 inviteFrom=openid 参数

2. 好友礼物提示
   - 进入游戏时查询待领取礼物（调用云函数 claimGift）
   - 有礼物时显示红点气泡提示
   - 领取动画：礼物盒子打开，体力图标飞入体力槽

3. 排行榜界面
   - 显示好友头像+昵称+星星数
   - 当前玩家高亮显示
   - 每次打开时刷新数据（调用 getLeaderboard 云函数）
```

---

## 🎨 Phase 4：音效美术整合（第7周）

### WorkBuddy Task 4.1 — 音效管理器

```
在 assets/scripts/utils/AudioManager.ts 中实现音效管理器。

要求：
1. 单例模式
2. 支持背景音乐播放/停止/循环（bgmPlay / bgmStop）
3. 支持音效播放（sfxPlay），同一音效最多同时播放3个实例（防止重叠爆音）
4. 音量控制（bgmVolume / sfxVolume，范围 0-1）
5. 静音开关（muteAll），状态存 localStorage
6. 在游戏切到后台时自动暂停，切回来自动恢复（监听 hide/show 事件）

音效映射表（枚举）：
enum SFX {
  SWAP = 'sfx_swap',
  MATCH3 = 'sfx_match3',
  BOMB = 'sfx_bomb',
  ROCKET = 'sfx_rocket',
  CHAIN = 'sfx_chain',
  WIN = 'sfx_win',
  FAIL = 'sfx_fail',
  BUTTON = 'sfx_button',
}
```

---

## 🧪 Phase 5：测试优化上线（第8-9周）

### WorkBuddy Task 5.1 — 性能检查脚本

```
帮我编写一个关卡平衡性验证脚本（Node.js），用于在发布前自动检测数值问题。

脚本功能：
1. 读取 LevelConfig.ts 中的所有关卡配置
2. 对每一关进行 1000 次蒙特卡洛模拟（随机操作直到步数耗尽）
3. 统计每关的模拟通关率
4. 输出报告：
   - 通关率 < 60%：标记为"过难"
   - 通关率 > 95%：标记为"过易"
   - 通关率 60-80%："正常"
   - 通关率 80-95%："偏易"

蒙特卡洛简化规则：
- 每步随机选择一个有效交换（从所有有效操作中均匀随机）
- 消除后自动连锁直到棋盘稳定
- 记录最终分数和消除数量是否达标

输出格式：
关卡 | 通关率 | 评级 | 建议调整
1    | 87%    | 正常  | -
5    | 52%    | 过难  | 步数 +2 或目标分数 -300
...
```

---

### WorkBuddy Task 5.2 — 上线前检查清单

```
帮我创建一个微信小程序发布检查清单文档 LAUNCH_CHECKLIST.md，包含以下分类的检查项：

1. 功能测试（iOS + Android 各测一遍）
   - 所有关卡可正常加载
   - 糖果交换/消除动画正常
   - 特殊糖果触发效果正确
   - 道具功能正常
   - 分享卡片生成正常
   - 好友体力赠送/领取正常

2. 性能测试
   - 帧率 ≥ 55fps（iPhone 6s 测试）
   - 小程序包体积 < 4MB（主包限制）
   - 首次加载时间 < 3秒（WiFi 环境）
   - 内存占用 < 150MB

3. 儿童安全
   - 无外链跳转
   - 无强制分享路径
   - 广告仅在用户主动触发时展示

4. 云开发
   - 云函数全部已部署
   - 数据库权限规则配置正确
   - 排行榜数据正常

每项标注 [ ] 待检查 / [x] 已通过 / [!] 存在问题
```

---

## 💡 WorkBuddy 使用技巧

### 迭代调整数值时

```
# 例：第8关太难，想降低难度
请修改 LevelConfig.ts 中第8关（id: 8）的配置：
- 将 maxSteps 从 23 改为 25
- 将 SCORE 目标从 2000 改为 1800
同时更新注释，标注修改原因和日期。
```

### 快速创建新关卡时

```
# 例：新增第31关
参考 LevelConfig.ts 中已有的配置格式，
新增第31关：世界3第1章，目标是消除石头障碍×8，
步数20，障碍分布在棋盘中央2×2区域，难度★★★★☆
```

### 修复消除 Bug 时

```
# 例：发现L型消除没有生成炸弹糖
在 MatchEngine.ts 中检查 detectSpecialCandy 方法，
当前 L型/T型匹配没有正确识别，请：
1. 找到 Bug 所在逻辑
2. 修复 L型（最少5个格子形成直角）的判断
3. 添加测试用例：[[0,1],[1,1],[2,1],[2,2],[2,3]] 应该输出 'BOMB'
```

---

*WorkBuddy 落地计划 v1.0 | 2026-04-21*
