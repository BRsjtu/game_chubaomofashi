# 《出包魔法师》网页版桌游

一个实时多人在线卡牌桌游，支持2-5人同时游戏。

## 游戏介绍

《出包魔法师》是一款欢乐无限的卡牌桌游。玩家作为见习魔法师，无法看到自己的魔法卡牌，只能看到其他玩家的卡牌。通过轮流喊出魔法名字来猜测和施展自己的魔法，体验紧张刺激的魔法决斗！

### 核心特色

- 🎮 **实时多人游戏** - 支持2-5人同时在线
- 🎨 **简约魔法风格** - 精美的用户界面设计
- 🏠 **房间系统** - 创建私人房间与朋友游戏
- 👥 **观战功能** - 观看他人游戏，学习策略
- 📊 **游戏统计** - 记录游戏历史和战绩
- 💬 **实时聊天** - 与其他玩家交流互动
- 📱 **多设备支持** - PC和移动设备无缝体验

## 技术栈

- **前端**: React 18 + TypeScript + Vite
- **后端**: Node.js + Express + Socket.IO
- **状态管理**: React Context + useReducer
- **实时通信**: WebSocket (Socket.IO)
- **样式**: CSS3 + Flexbox
- **测试**: Vitest + Playwright
- **构建工具**: Vite + TypeScript

## 开发环境设置

### 前置要求

- Node.js 18+ 
- npm 或 yarn

### 安装依赖

\`\`\`bash
npm install
\`\`\`

### 环境配置

复制环境变量模板：
\`\`\`bash
cp env.example .env
\`\`\`

### 开发模式

启动开发服务器（前后端同时启动）：
\`\`\`bash
npm run dev
\`\`\`

- 前端: http://localhost:3000
- 后端: http://localhost:3001

### 单独启动

**仅启动前端:**
\`\`\`bash
npm run dev:client
\`\`\`

**仅启动后端:**
\`\`\`bash
npm run dev:server
\`\`\`

### 构建生产版本

\`\`\`bash
npm run build
\`\`\`

### 运行测试

\`\`\`bash
# 运行所有测试
npm test

# 可视化测试界面
npm run test:ui

# 运行一次性测试
npm run test:run
\`\`\`

### 代码规范

\`\`\`bash
# 代码检查
npm run lint

# 自动修复
npm run lint:fix

# 代码格式化
npm run format
\`\`\`

## 项目结构

\`\`\`
cbmfs-online-card-game/
├── client/              # 前端代码
│   ├── src/            # React 应用源码
│   ├── public/         # 静态资源
│   └── index.html      # 入口 HTML
├── server/             # 后端代码
│   ├── src/           # Express 服务器源码
│   └── index.ts       # 服务器入口
├── shared/            # 共享代码
│   ├── types/         # TypeScript 类型定义
│   ├── constants/     # 常量定义
│   └── utils/         # 工具函数
├── dist/              # 构建输出目录
├── public/            # 静态资源
└── docs/              # 项目文档
\`\`\`

## 游戏规则

### 基本规则

1. **游戏人数**: 2-5人
2. **初始设置**: 每人6点生命值，5张魔法卡牌
3. **卡牌规则**: 看不到自己的牌，只能看到别人的牌
4. **游戏目标**: 通过喊出魔法名字施展魔法，率先获得8分获胜

### 魔法卡牌

- 🐉 **古代巨龙** (1张) - 其他人扣除1-3生命值
- 👻 **黑暗幽灵** (2张) - 其他人扣除1生命值，你增加1生命值  
- 💕 **甜蜜的梦** (3张) - 你增加1-3生命值
- 🦉 **猫头鹰** (4张) - 查看并获取秘密牌，额外积分
- ⛈️ **闪电暴风雨** (5张) - 上家和下家扣除1生命值
- 🌨️ **暴风雪** (6张) - 上家扣除1生命值
- 🔥 **火球** (7张) - 下家扣除1生命值
- 🧪 **魔法药水** (8张) - 你增加1生命值

### 胜利条件

- 施放完所有自己的魔法：3分
- 击败其他任一玩家：3分 + 存活玩家1分
- 其他玩家因施法失败自杀：存活玩家1分
- 率先获得8分的玩家获胜

## 贡献指南

欢迎贡献代码！请遵循以下步骤：

1. Fork 本仓库
2. 创建特性分支 (\`git checkout -b feature/amazing-feature\`)
3. 提交更改 (\`git commit -m 'Add some amazing feature'\`)
4. 推送到分支 (\`git push origin feature/amazing-feature\`)
5. 开启 Pull Request

## 许可证

本项目基于 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 联系我们

如有问题或建议，请通过以下方式联系：

- 提交 Issue
- 发起 Discussion
- 邮件联系项目维护者

---

**祝你游戏愉快！享受魔法的乐趣！** ✨🎮