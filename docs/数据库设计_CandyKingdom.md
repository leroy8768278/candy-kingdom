# 糖果王国消消乐 - 数据库详细设计

**版本**：v1.0
**关联文档**：GDD_CandyKingdom.md、技术实现方案.md
**数据库**：微信云开发·云数据库（MongoDB 兼容）

---

## 📊 设计概览

### 云开发特点说明

微信云开发的数据库与普通 MongoDB 有所不同：
- **权限规则优先**：所有操作先过权限规则，再执行
- **openid 体系**：用户身份基于微信 openid，无需独立注册
- **安全域名限制**：仅微信小程序内可访问
- **单地域部署**：默认上海，建议按用户分布选择

### 集合清单

| 集合名 | 用途 | 数据量预估 |
|--------|------|-----------|
| `users` | 用户账户与资产 | 每用户1条 |
| `progress` | 关卡通关进度与星级 | 每用户 × 关卡数 |
| `leaderboard` | 排行榜快照 | 每周刷新 |
| `gifts` | 好友体力赠送记录 | 赠受双方各1条 |
| `daily_login` | 每日登录打卡 | 每用户每日1条 |
| `announcements` | 系统公告 | 少量全局数据 |

---

## 🗃️ 集合详细设计

### 1. users（用户账户）

**单用户一条记录**，首次进入游戏时自动创建。

#### 字段定义

```typescript
interface User {
  // ========== 身份字段 ==========
  _id: string;              // 微信 openid，自动生成
  nickname: string;         // 微信昵称，默认"糖果玩家"
  avatar: string;           // 微信头像 URL

  // ========== 游戏资产 ==========
  coins: number;            // 游戏币余额，初始 500
  stamina: number;          // 当前体力值，初始 5，上限 10
  staminaLastUpdate: number; // 体力最后恢复时间（时间戳，毫秒）

  // ========== 社交字段 ==========
  friendOpenids: string[];  // 好友 openid 列表（从微信关系链同步）
  totalSentGifts: number;   // 历史累计赠送次数
  totalReceivedGifts: number;

  // ========== 统计字段 ==========
  totalStars: number;       // 全服总星星数（用于排行榜）
  totalPlayTime: number;    // 累计游戏时长（秒）
  totalMatches: number;     // 累计消除次数

  // ========== 系统字段 ==========
  createdAt: number;        // 首次登录时间（时间戳）
  updatedAt: number;        // 最后更新时间
  lastLoginAt: number;      // 最近登录时间（用于断签判断）
  loginDays: number;        // 累计登录天数
  todayLogin: boolean;      // 今日是否已登录（用于每日奖励）
}
```

#### 索引设计

| 索引名 | 字段 | 类型 | 用途 |
|--------|------|------|------|
| `_id_` | `_id` | 主键 | 默认索引 |
| `idx_totalStars` | `totalStars` | 降序 | 好友排行榜查询 |

#### 权限规则

```json
{
  "read": "doc._id == auth.openid || auth.openid in doc.friendOpenids",
  "write": "doc._id == auth.openid"
}
```

**说明**：
- 所有用户可读自己的数据
- 好友可读你的 openid、nickname、avatar、totalStars（用于排行榜）
- 仅本人可写入自己的数据

---

### 2. progress（关卡进度）

**每用户每关一条记录**，通关后写入或更新。

#### 字段定义

```typescript
interface LevelProgress {
  _id: string;              // 格式："{openid}_{levelId}"，如 "oABC123_5"
  openid: string;           // 玩家 openid
  levelId: number;           // 关卡 ID（1-90）

  // 通关记录
  stars: number;             // 星级（1-3），取历史最高，不允许降级
  bestScore: number;         // 历史最高分
  bestSteps: number;         // 通关最少步数

  // 统计
  playCount: number;         // 游玩次数
  winCount: number;          // 通关次数
  firstClearAt: number;      // 首次通关时间
  lastPlayAt: number;        // 最近游玩时间

  // 里程碑标记
  achievements: string[];    // 该关卡解锁的成就（如 "NO_STAR_LOSE"）
}
```

#### 索引设计

| 索引名 | 字段 | 类型 | 用途 |
|--------|------|------|------|
| `_id_` | `_id` | 主键 | 默认索引 |
| `idx_openid` | `openid` | 普通 | 查某用户所有进度 |
| `idx_openid_levelId` | `openid` + `levelId` | 复合唯一 | 防重复写入 |
| `idx_levelId_stars` | `levelId` + `stars` | 降序 | 全服关卡排行榜 |

#### 权限规则

```json
{
  "read": "doc.openid == auth.openid || auth.openid in get(\"db.users.${doc.openid}\").friendOpenids",
  "write": "doc.openid == auth.openid"
}
```

---

### 3. leaderboard（排行榜）

**每周/历史排行榜快照**，由云函数定期写入。

#### 字段定义

```typescript
interface LeaderboardEntry {
  _id: string;              // "weekly_{weekId}_{rank}" 或 "total_{rank}"
  openid: string;           // 玩家 openid
  nickname: string;         // 昵称（冗余存储，避免查 users）
  avatar: string;           // 头像 URL
  totalStars: number;        // 星星总数
  totalScore: number;       // 历史累计分数
  weekScore: number;        // 本周分数
  week: string;             // 格式 "2026-W17"（ISO week）
  updatedAt: number;         // 更新时间
}

interface LeaderboardMeta {
  _id: string;              // "weekly_2026-W17" 或 "total"
  week: string;             // 排行榜周期
  updatedAt: number;         // 最后刷新时间
  totalPlayers: number;     // 上榜人数
}
```

#### 索引设计

| 索引名 | 字段 | 类型 | 用途 |
|--------|------|------|------|
| `_id_` | `_id` | 主键 | 默认索引 |
| `idx_week_totalStars` | `week` + `totalStars` | 降序 | 周榜排序 |
| `idx_openid_week` | `openid` + `week` | 复合唯一 | 防重复写入 |

#### 权限规则

```json
{
  "read": true,
  "write": "doc._id.startsWith('total_') == false"  // 仅云函数可写，用户不可直接写
}
```

**说明**：排行榜允许所有人读取，但只有云函数（通过管理员权限）可以写入排名数据。

---

### 4. gifts（体力赠送记录）

**每次赠送/领取生成一条记录**，用于防重复领取。

#### 字段定义

```typescript
interface Gift {
  _id: string;              // 自动生成
  fromOpenid: string;        // 赠送者 openid
  toOpenid: string;         // 接收者 openid
  type: "STAMINA";          // 礼物类型，暂只支持体力
  amount: number;           // 赠送数量（固定1）
  status: "PENDING" | "CLAIMED" | "EXPIRED";  // 状态
  createdAt: number;        // 赠送时间
  expiredAt: number;        // 过期时间（createdAt + 24小时）
  claimedAt: number | null; // 领取时间
}
```

#### 索引设计

| 索引名 | 字段 | 类型 | 用途 |
|--------|------|------|------|
| `_id_` | `_id` | 主键 | 默认索引 |
| `idx_toOpenid_status` | `toOpenid` + `status` | 复合 | 批量查待领取 |
| `idx_fromOpenid_createdAt` | `fromOpenid` + `createdAt` | 复合 | 查询历史赠送 |
| `idx_expiredAt` | `expiredAt` | 过期索引 | 定时清理过期记录 |

#### 权限规则

```json
{
  "read": "doc.fromOpenid == auth.openid || doc.toOpenid == auth.openid",
  "write": "doc.toOpenid == auth.openid && doc.status == 'PENDING'"
}
```

**说明**：
- 赠送者和接收者可读取记录
- 接收者可更新状态（领取操作）
- 状态为 PENDING 时才能被领取

---

### 5. daily_login（每日登录记录）

**用于每日登录奖励和断签判断**。

#### 字段定义

```typescript
interface DailyLogin {
  _id: string;              // 格式："{openid}_{date}"，如 "oABC123_2026-04-23"
  openid: string;           // 玩家 openid
  date: string;             // 日期格式 "YYYY-MM-DD"
  loginAt: number;          // 登录时间戳
  rewardClaimed: boolean;   // 今日奖励是否已领取
  rewardType: "FIRST_LOGIN" | "CONTINUOUS";  // 奖励类型
  consecutiveDays: number;  // 连续登录天数（断签则重置为1）
}
```

#### 索引设计

| 索引名 | 字段 | 类型 | 用途 |
|--------|------|------|------|
| `_id_` | `_id` | 主键 | 默认索引 |
| `idx_openid_date` | `openid` + `date` | 复合唯一 | 防重复写入 |
| `idx_openid_consecutive` | `openid` + `consecutiveDays` | 降序 | 查最长连续登录 |

#### 权限规则

```json
{
  "read": "doc.openid == auth.openid",
  "write": "doc.openid == auth.openid"
}
```

---

### 6. announcements（系统公告）

**运营用公告表**，可配置弹窗/跑马灯。

#### 字段定义

```typescript
interface Announcement {
  _id: string;              // 公告 ID
  title: string;            // 标题
  content: string;          // 内容（支持富文本）
  type: "POPUP" | "BANNER" | "BOTH";  // 展示类型
  priority: number;         // 优先级（数字越大越优先）
  active: boolean;          // 是否生效
  startAt: number;          // 生效开始时间
  endAt: number;           // 生效结束时间
  targetVersions: string[] | null;  // 目标版本，null 表示全量
  targetLevels: number[] | null;   // 目标关卡，null 表示全量
  createdAt: number;
  updatedAt: number;
}
```

#### 索引设计

| 索引名 | 字段 | 类型 | 用途 |
|--------|------|------|------|
| `_id_` | `_id` | 主键 | 默认索引 |
| `idx_active_startAt` | `active` + `startAt` | 复合 | 查当前生效公告 |

#### 权限规则

```json
{
  "read": true,
  "write": false  // 仅通过云函数管理，不开放客户端写入
}
```

---

## ☁️ 云函数数据库操作封装

### 统一错误处理

```typescript
// cloudfunctions/_utils/db.ts
function handleError(err: any): void {
  if (err.code === 'ACCESS_DENIED') {
    throw new Error('权限不足，请稍后重试');
  }
  if (err.code === 'DUPLICATE_KEY_ERROR') {
    throw new Error('数据已存在，请勿重复操作');
  }
  console.error('[DB Error]', err);
  throw new Error('服务器繁忙，请稍后重试');
}

async function safeGet(collectionName: string, docId: string): Promise<any> {
  try {
    return await db.collection(collectionName).doc(docId).get();
  } catch (err) {
    handleError(err);
  }
}

async function safeSet(collectionName: string, docId: string, data: object): Promise<void> {
  try {
    await db.collection(collectionName).doc(docId).set({ data });
  } catch (err) {
    handleError(err);
  }
}

async function safeUpdate(collectionName: string, docId: string, data: object): Promise<void> {
  try {
    await db.collection(collectionName).doc(docId).update({ data });
  } catch (err) {
    handleError(err);
  }
}
```

---

## 🔐 权限设计总结

| 集合 | 所有人均可读 | 仅本人可写 | 云函数专用写入 |
|------|-------------|-----------|---------------|
| users | - | ✅ | - |
| progress | 好友可见 | ✅ | - |
| leaderboard | ✅ | - | ✅ |
| gifts | 赠受双方 | ✅（领取时）| - |
| daily_login | - | ✅ | - |
| announcements | ✅ | - | ✅ |

---

## 🔧 运维建议

### 数据清理

| 数据类型 | 保留策略 | 清理方式 |
|----------|----------|----------|
| gifts（过期）| 过期后 7 天 | 定时触发器（每天凌晨） |
| daily_login | 最近 90 天 | 云函数内删除旧记录 |
| leaderboard（周榜）| 最近 4 周 | 定时触发器（每周一凌晨）|

### 监控指标

| 指标 | 告警阈值 |
|------|----------|
| users 集合总记录数 | 单集合 > 1000万 需分表 |
| 云函数平均响应时间 | > 500ms 告警 |
| 数据库读取 QPS | > 1000 考虑加缓存 |

---

*数据库设计版本：v1.0 | 2026-04-23*
