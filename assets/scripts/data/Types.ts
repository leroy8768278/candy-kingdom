// ============================================================================
// Types.ts - 通用类型定义
// 所有核心模块共享的数据结构
// ============================================================================

/** 二维坐标（用于棋盘格子位置）*/
export interface Vec2 {
  r: number;  // 行索引，从上往下 0-7
  c: number;  // 列索引，从左往右 0-7
}

/** 糖果类型枚举 */
export enum CandyType {
  RED = 0,    // 草莓糖 - 红色
  YELLOW = 1, // 柠檬糖 - 黄色
  PURPLE = 2, // 葡萄糖 - 紫色
  GREEN = 3,  // 青苹果糖 - 绿色
  BLUE = 4,   // 薄荷糖 - 蓝色
  RAINBOW = 5, // 彩虹糖 - 特殊糖果
  BOMB = 6,   // 炸弹糖 - 特殊糖果
  ROCKET = 7, // 火箭糖 - 特殊糖果
  MAGIC = 8,  // 魔法糖 - 特殊糖果
  EMPTY = -1, // 空格子
  OBSTACLE = -2, // 障碍物（果冻/饼干/石头）
}

/** 特殊糖果类型 */
export enum SpecialType {
  RAINBOW = 'RAINBOW',   // 4连 → 彩虹糖
  ROCKET = 'ROCKET',     // 5连+ → 火箭糖
  BOMB = 'BOMB',         // L/T型 → 炸弹糖
  MAGIC = 'MAGIC',       // 两个特殊糖同时消除 → 魔法糖
}

/** 游戏状态枚举 */
export enum GameState {
  IDLE = 'IDLE',              // 空闲/等待初始化
  WAITING_INPUT = 'WAITING_INPUT',  // 等待玩家输入
  SWAPPING = 'SWAPPING',      // 交换动画中
  MATCHING = 'MATCHING',     // 查找匹配中
  REMOVING = 'REMOVING',     // 消除动画中
  DROPPING = 'DROPPING',     // 下落补充中
  CHECKING = 'CHECKING',     // 检查胜负/死局
  WIN = 'WIN',              // 胜利
  FAIL = 'FAIL',            // 失败
}

/** 关卡目标类型 */
export enum GoalType {
  SCORE = 'SCORE',           // 达到指定分数
  COLLECT = 'COLLECT',       // 收集指定数量糖果
  OPEN_HOUSE = 'OPEN_HOUSE', // 打开糖果屋
  CHAIN = 'CHAIN',          // 达到指定连锁次数
  REMOVE_OBSTACLE = 'REMOVE_OBSTACLE', // 消除指定障碍物
}

/** 障碍物类型 */
export enum ObstacleType {
  JELLY = 'JELLY',     // 果冻层
  COOKIE = 'COOKIE',   // 饼干
  STONE = 'STONE',     // 石头
}

/** 道具类型 */
export enum ItemType {
  SHUFFLE = 'SHUFFLE',       // 重新排列
  TARGET = 'TARGET',        // 指定糖果
  PAUSE = 'PAUSE',          // 时间暂停
  WAND = 'WAND',            // 魔法棒
}
