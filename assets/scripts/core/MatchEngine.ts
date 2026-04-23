import {
  _decorator,
  Component,
} from 'cc';
import { Vec2 } from '../data/Types';

const { ccclass, property } = _decorator;

// ============================================================================
// 数据结构定义
// ============================================================================

/** 匹配结果 */
interface Match {
  cells: Vec2[];           // 匹配的格子坐标列表
  type: number;            // 糖果类型（0-4）
  shape: 'LINE' | 'L' | 'T';  // 匹配形状：直线 / L型 / T型
}

/** 特殊糖果类型 */
export enum SpecialType {
  RAINBOW = 'RAINBOW',   // 4连 → 彩虹糖（触发时随机变成1种糖果）
  ROCKET = 'ROCKET',     // 5连+ → 火箭糖（整行/整列消除）
  BOMB = 'BOMB',         // L型或T型 → 炸弹糖（3×3范围消除）
  MAGIC = 'MAGIC',       // 两个特殊糖同时消除 → 魔法糖（全屏同类消除）
}

/** 棋盘常量 */
const BOARD_ROWS = 8;
const BOARD_COLS = 8;
const MIN_MATCH_COUNT = 3;  // 最小消除数量

// ============================================================================
// MatchEngine - 消除引擎
// 核心职责：
// 1. 扫描棋盘找出所有匹配组
// 2. 判断交换是否有效
// 3. 检测特殊糖果触发条件
// 4. 检测死局
// ============================================================================

@ccclass('MatchEngine')
export class MatchEngine extends Component {

  // ========================================================================
  // 核心方法：scanBoard - 扫描棋盘找出所有匹配
  // ========================================================================

  /**
   * 扫描整个棋盘，找出所有满足 3+ 连续的匹配组
   *
   * 算法流程：
   * 1. 横向扫描：遍历每一行，找出所有横向 3+ 连续相同的糖果组
   * 2. 纵向扫描：遍历每一列，找出所有纵向 3+ 连续相同的糖果组
   * 3. 合并重叠匹配：L型/T型在横纵扫描时会各自产生一个匹配组，需要合并
   *    - L型：横竖两组匹配共享中间3个格子（直角拐点）
   *    - T型：横竖两组匹配共享中间一列/一行格子
   *
   * @param board 棋盘二维数组，board[r][c]，r=0是最上行
   * @returns Match[] 所有匹配组
   */
  scanBoard(board: number[][]): Match[] {
    const matches: Match[] = [];
    const visited: boolean[][] = Array.from({ length: BOARD_ROWS }, () =>
      Array(BOARD_COLS).fill(false)
    );

    // ---------- 横向扫描 ----------
    for (let r = 0; r < BOARD_ROWS; r++) {
      let c = 0;
      while (c < BOARD_COLS) {
        const candyType = board[r][c];
        if (candyType < 0) { c++; continue; }  // 跳过障碍物格子

        // 找连续相同糖果的起始位置
        let start = c;
        while (c < BOARD_COLS && board[r][c] === candyType) {
          c++;
        }
        const length = c - start;

        // 长度 >= 3 才算有效匹配
        if (length >= MIN_MATCH_COUNT) {
          const cells: Vec2[] = [];
          for (let i = start; i < c; i++) {
            cells.push({ r, c: i });
          }
          matches.push({
            cells,
            type: candyType,
            shape: length >= 4 ? 'LINE' : 'LINE',  // 4连及以上仍标记为LINE，特殊糖判断在 detectSpecialCandy 中单独处理
          });
        }
      }
    }

    // ---------- 纵向扫描 ----------
    for (let c = 0; c < BOARD_COLS; c++) {
      let r = 0;
      while (r < BOARD_ROWS) {
        const candyType = board[r][c];
        if (candyType < 0) { r++; continue; }

        let start = r;
        while (r < BOARD_ROWS && board[r][c] === candyType) {
          r++;
        }
        const length = r - start;

        if (length >= MIN_MATCH_COUNT) {
          const cells: Vec2[] = [];
          for (let i = start; i < r; i++) {
            cells.push({ r: i, c });
          }
          matches.push({
            cells,
            type: candyType,
            shape: length >= 4 ? 'LINE' : 'LINE',
          });
        }
      }
    }

    // ---------- 合并重叠的 L 型和 T 型匹配 ----------
    // 规则：同一批消除的格子如果在横纵方向上都有匹配，则合并为一个 L 型或 T 型
    const mergedMatches = this.mergeOverlappingMatches(matches, visited);

    return mergedMatches;
  }

  // ========================================================================
  // 合并重叠匹配组（L型 / T型）
  // ========================================================================

  /**
   * 合并横纵扫描结果中重叠的匹配组
   *
   * L型：一个直角形状的匹配，横竖各至少3格，在拐角处重叠
   * T型：T字形状的匹配，类似L但中间一列被横排包含
   *
   * 判断逻辑：
   * 1. 将所有匹配组的格子坐标展平
   * 2. 找出所有被多个匹配组共享的格子（重叠区域）
   * 3. 如果重叠格子连接成 L 形或 T 形，则合并为一个特殊形状匹配
   *
   * @param matches 原始匹配组列表
   * @param visited 访问标记数组（用于去重）
   * @returns 合并后的匹配组列表
   */
  private mergeOverlappingMatches(matches: Match[], visited: boolean[][]): Match[] {
    if (matches.length <= 1) return matches;

    // 建立坐标到匹配组的映射
    const cellToMatches: Map<string, number[]> = new Map();
    matches.forEach((match, idx) => {
      match.cells.forEach(cell => {
        const key = `${cell.r},${cell.c}`;
        if (!cellToMatches.has(key)) {
          cellToMatches.set(key, []);
        }
        cellToMatches.get(key)!.push(idx);
      });
    });

    // 找出被多个匹配组共享的格子（重叠区域）
    const overlappedCells: Vec2[] = [];
    const overlapSet: Set<string> = new Set();

    cellToMatches.forEach((indices, key) => {
      if (indices.length >= 2) {
        const [r, c] = key.split(',').map(Number);
        overlappedCells.push({ r, c });
        overlapSet.add(key);
      }
    });

    // 如果没有重叠，说明没有L型/T型，直接返回原匹配
    if (overlappedCells.length === 0) {
      return matches.filter(m => m.cells.length >= MIN_MATCH_COUNT);
    }

    // 合并所有重叠格子到同一个匹配组
    const allOverlapCells: Vec2[] = [];
    matches.forEach(match => {
      match.cells.forEach(cell => {
        const key = `${cell.r},${cell.c}`;
        if (overlapSet.has(key) && !allOverlapCells.some(c => c.r === cell.r && c.c === cell.c)) {
          allOverlapCells.push(cell);
        }
      });
    });

    // 判断合并后的形状
    let shape: 'L' | 'T' = 'L';
    if (allOverlapCells.length >= 5) {
      // 通过形状分析判断是L型还是T型
      // 统计横排和纵列的分布
      const rowCount = new Map<number, number>();
      const colCount = new Map<number, number>();
      allOverlapCells.forEach(cell => {
        rowCount.set(cell.r, (rowCount.get(cell.r) || 0) + 1);
        colCount.set(cell.c, (colCount.get(cell.c) || 0) + 1);
      });

      // T型特征：有一个行和列都包含多个格子（中间支柱）
      const maxRow = Math.max(...rowCount.values());
      const maxCol = Math.max(...colCount.values());
      if (maxRow >= 3 && maxCol >= 3) {
        shape = 'T';
      }
    }

    // 构建合并后的匹配组
    const mergedMatch: Match = {
      cells: allOverlapCells,
      type: matches[0].type,  // 取第一个匹配的类型
      shape: shape,
    };

    // 过滤掉已被合并的小匹配，返回合并后的结果
    const result: Match[] = [mergedMatch];
    return result;
  }

  // ========================================================================
  // 核心方法：isValidSwap - 判断交换是否有效
  // ========================================================================

  /**
   * 判断两个糖果交换后是否产生有效匹配
   *
   * 算法流程：
   * 1. 复制棋盘
   * 2. 模拟交换两个位置的糖果
   * 3. 调用 scanBoard 检测是否有匹配
   * 4. 如果有匹配返回 true，否则返回 false
   *
   * @param board 棋盘
   * @param posA 糖果A的位置
   * @param posB 糖果B的位置
   * @returns 交换后产生匹配返回 true
   */
  isValidSwap(board: number[][], posA: Vec2, posB: Vec2): boolean {
    // 判断是否相邻（只能上下左右交换）
    const dr = Math.abs(posA.r - posB.r);
    const dc = Math.abs(posA.c - posB.c);
    if ((dr === 1 && dc === 0) || (dr === 0 && dc === 1)) {
      // 合法相邻交换
    } else {
      return false;  // 不相邻，非法交换
    }

    // 复制棋盘用于模拟
    const simBoard: number[][] = board.map(row => [...row]);

    // 模拟交换
    const temp = simBoard[posA.r][posA.c];
    simBoard[posA.r][posA.c] = simBoard[posB.r][posB.c];
    simBoard[posB.r][posB.c] = temp;

    // 检测交换后是否产生匹配
    const matches = this.scanBoard(simBoard);

    return matches.length > 0;
  }

  // ========================================================================
  // 核心方法：detectSpecialCandy - 检测特殊糖果类型
  // ========================================================================

  /**
   * 根据匹配组判断应该生成哪种特殊糖果
   *
   * 判断规则：
   * - LINE_4（4个直线）→ 彩虹糖：消除后随机变成1种糖果
   * - LINE_5+（5个及以上直线）→ 火箭糖：消除整行或整列
   * - L_SHAPE（直角拐角形状）→ 炸弹糖：3×3范围消除
   * - T_SHAPE（T字形状）→ 炸弹糖：3×3范围消除
   *
   * @param match 已确认的匹配组
   * @returns SpecialType 特殊糖果类型，无特殊糖果返回 null
   */
  detectSpecialCandy(match: Match): SpecialType | null {
    const cellCount = match.cells.length;
    const shape = match.shape;

    if (shape === 'L' || shape === 'T') {
      // L型或T型 → 炸弹糖
      return SpecialType.BOMB;
    }

    if (shape === 'LINE') {
      if (cellCount === 4) {
        // 4连直线 → 彩虹糖
        return SpecialType.RAINBOW;
      } else if (cellCount >= 5) {
        // 5连及以上 → 火箭糖
        return SpecialType.ROCKET;
      }
    }

    return null;
  }

  // ========================================================================
  // 核心方法：checkDeadlock - 检测死局
  // ========================================================================

  /**
   * 检测当前棋盘是否存在任何有效交换
   *
   * 如果所有格子都无法通过交换产生匹配，说明陷入死局，需要重新洗牌
   *
   * 算法流程：
   * 1. 遍历棋盘每个格子
   * 2. 对每个格子尝试4个方向（上下左右）的交换
   * 3. 调用 isValidSwap 判断交换是否产生匹配
   * 4. 只要存在1个有效交换就不是死局
   *
   * @param board 棋盘
   * @returns true 表示死局（无可用交换），false 表示正常
   */
  checkDeadlock(board: number[][]): boolean {
    // 遍历所有格子
    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        // 跳过障碍物
        if (board[r][c] < 0) continue;

        // 尝试向右交换
        if (c + 1 < BOARD_COLS && board[r][c + 1] >= 0) {
          if (this.isValidSwap(board, { r, c }, { r, c: c + 1 })) {
            return false;  // 存在有效交换，不是死局
          }
        }

        // 尝试向下交换
        if (r + 1 < BOARD_ROWS && board[r + 1][c] >= 0) {
          if (this.isValidSwap(board, { r, c }, { r: r + 1, c })) {
            return false;
          }
        }
      }
    }

    // 所有格子都无法产生有效交换，死局
    return true;
  }

  // ========================================================================
  // 辅助方法：findValidSwaps - 找出所有有效交换
  // ========================================================================

  /**
   * 找出棋盘上所有可以产生有效匹配的交换位置对
   *
   * @param board 棋盘
   * @returns Vec2[][] 所有有效交换的位置对数组，每个元素是 [posA, posB]
   */
  findValidSwaps(board: number[][]): Vec2[][] {
    const validSwaps: Vec2[][] = [];

    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        if (board[r][c] < 0) continue;  // 跳过障碍物

        // 只检查右和下两个方向，避免重复检查
        // 向右
        if (c + 1 < BOARD_COLS && board[r][c + 1] >= 0) {
          if (this.isValidSwap(board, { r, c }, { r, c: c + 1 })) {
            validSwaps.push([{ r, c }, { r, c: c + 1 }]);
          }
        }

        // 向下
        if (r + 1 < BOARD_ROWS && board[r + 1][c] >= 0) {
          if (this.isValidSwap(board, { r, c }, { r: r + 1, c })) {
            validSwaps.push([{ r, c }, { r: r + 1, c }]);
          }
        }
      }
    }

    return validSwaps;
  }

  // ========================================================================
  // 辅助方法：getMatchScore - 获取匹配的基本分数（不含连锁加成）
  // ========================================================================

  /**
   * 计算单个匹配组的基准分数
   *
   * 分数规则：
   * - 消除 3 个：30分（3 × 10）
   * - 消除 4 个：40分 + 特殊糖（4 × 10）
   * - 消除 5 个：50分 + 特殊糖（5 × 10）
   * - L/T 型：以实际消除格子数计算 + 炸弹糖
   *
   * @param match 匹配组
   * @returns 基准分数
   */
  getMatchScore(match: Match): number {
    return match.cells.length * 10;
  }
}

// ============================================================================
// 单元测试用例（注释形式，方便查阅）
// ============================================================================

/*
测试案例 1：普通 3 消
  棋盘：
  0 1 2 3 4 5 6 7
0 [. . . . . . . .]
1 [. . 0 0 0 . . .]  ← 第1行3个连续的0（红糖）
2 [. . . . . . . .]
  期望：scanBoard 返回1个匹配，cells=[{r:1,c:2},{r:1,c:3},{r:1,c:4}]，type=0

测试案例 2：4 连特殊糖
  棋盘：
  0 1 2 3 4 5 6 7
0 [. . . . . . . .]
1 [. . 1 1 1 1 . .]  ← 第1行4个连续的1（黄糖）
2 [. . . . . . . .]
  期望：scanBoard 返回1个匹配，detectSpecialCandy 返回 RAINBOW

测试案例 3：5 连火箭糖
  棋盘：
  0 1 2 3 4 5 6 7
0 [. . . . . . . .]
1 [0 0 0 0 0 . . .]  ← 第1行5个连续的0（红糖）
2 [. . . . . . . .]
  期望：scanBoard 返回1个匹配，detectSpecialCandy 返回 ROCKET

测试案例 4：L 型消除
  棋盘：
  0 1 2 3 4 5 6 7
0 [. . . . . . . .]
1 [. . 2 2 2 . . .]  ← 横排3个2
2 [. . 2 . . . . .]  ← 竖排3个2，中间{r:2,c:2}重叠 → L型
3 [. . . . . . . .]
  期望：scanBoard 返回1个匹配（合并后），shape='L'，detectSpecialCandy 返回 BOMB

测试案例 5：T 型消除
  棋盘：
  0 1 2 3 4 5 6 7
0 [. . . . . . . .]
1 [. . 3 3 3 . . .]  ← 横排3个3
2 [. . . 3 . . . .]  ← 竖排3个3，在横排中间重叠
3 [. . . . . . . .]
  期望：scanBoard 返回1个匹配，shape='T'，detectSpecialCandy 返回 BOMB

测试案例 6：死局检测
  棋盘（无可消除匹配）：
  0 1 2 3 4 5 6 7
0 [0 1 2 3 4 0 1 2]
1 [1 2 3 4 0 1 2 3]
2 [2 3 4 0 1 2 3 4]
3 [3 4 0 1 2 3 4 0]
4 [4 0 1 2 3 4 0 1]
5 [0 1 2 3 4 0 1 2]
6 [1 2 3 4 0 1 2 3]
7 [2 3 4 0 1 2 3 4]
  期望：checkDeadlock 返回 true（无任何有效交换）

测试案例 7：无效交换
  棋盘：
  0 1 2 3 4 5 6 7
0 [. . . . . . . .]
1 [. . 0 1 0 . . .]  ← 相邻的 0-1 交换后无匹配
2 [. . . . . . . .]
  期望：isValidSwap({r:1,c:2},{r:1,c:3}) 返回 false

测试案例 8：交换产生匹配
  棋盘：
  0 1 2 3 4 5 6 7
0 [. . . . . . . .]
1 [. . 0 1 0 . . .]  ← 0 和 1 交换后形成 0-0-0（3消）
2 [. . . 0 . . . .]
  期望：isValidSwap({r:1,c:2},{r:1,c:3}) 返回 true

测试案例 9：findValidSwaps 返回所有有效交换
  棋盘：
  0 1 2 3 4 5 6 7
0 [. . . . . . . .]
1 [. . 0 0 0 . . .]  ← 第1行3个0，{r:1,c:3}可以向左或向右交换
2 [. . . . . . . .]
  期望：findValidSwaps 返回包含至少1个有效交换的数组

测试案例 10：带障碍物的棋盘
  棋盘：
  0 1 2 3 4 5 6 7
0 [. . . . . . . .]
1 [. . 0 -1 0 . . .]  ← -1 表示障碍物格子
2 [. . . . . . . .]
  期望：scanBoard 跳过障碍物，只检测有效格子的匹配
*/
