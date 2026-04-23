# 糖果王国消消乐 (Candy Kingdom Match-3)

**微信小游戏** · Cocos Creator 3.8 + TypeScript + 微信云开发

---

## 📁 项目结构

```
candy-kingdom/
├── assets/
│   ├── scripts/
│   │   ├── core/          # 核心模块（BoardManager, MatchEngine 等）
│   │   ├── data/           # 数据层（LevelConfig, UserData 等）
│   │   ├── ui/             # UI 组件（GameHUD, LevelSelect 等）
│   │   ├── social/         # 社交功能（ShareManager, LeaderBoard 等）
│   │   └── utils/          # 工具类（EventBus, AudioManager 等）
│   ├── prefabs/            # 预制件
│   ├── textures/           # 资源图集
│   ├── audio/              # 音效资源
│   └── scenes/             # 场景文件
├── cloudfunctions/         # 微信云函数
│   ├── getUserData/
│   ├── saveProgress/
│   ├── getLeaderboard/
│   ├── sendGift/
│   └── claimGift/
└── README.md
```

## 🎮 游戏设计文档

| 文档 | 说明 |
|------|------|
| [GDD_CandyKingdom.md](./docs/GDD_CandyKingdom.md) | 游戏设计主文档 |
| [技术实现方案.md](./docs/技术实现方案.md) | 技术架构 |
| [数值平衡表.md](./docs/数值平衡表_CandyKingdom.md) | 数值与关卡配置 |
| [音效设计清单.md](./docs/音效设计清单.md) | 音效规格 |
| [UI设计规范.md](./docs/UI设计规范_CandyKingdom.md) | UI设计规范 |
| [数据库设计.md](./docs/数据库设计_CandyKingdom.md) | 数据库详细设计 |

## 🚀 开发路线图

| Phase | 周期 | 目标 |
|-------|------|------|
| Phase 1 | 第1-2周 | 核心玩法 Demo（能玩通1关）|
| Phase 2 | 第3-5周 | 完整关卡系统（90关）|
| Phase 3 | 第6周 | 社交分享功能 |
| Phase 4 | 第7周 | 音效美术整合 |
| Phase 5 | 第8-9周 | 测试优化上线 |

## 📜 设计支柱

1. 🎨 **甜蜜可爱** - 糖果世界充满童趣
2. 🔓 **探索成长** - 挑战解锁新内容
3. 👫 **社交分享** - 好友互动互送体力

---

*游戏设计版本：v1.0 | 2026-04-23*