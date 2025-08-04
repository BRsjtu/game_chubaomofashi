// 《出包魔法师》游戏共享类型定义

/**
 * 魔法类型枚举
 * 对应8种不同的魔法卡牌
 */
export enum MagicType {
  DRAGON = 'dragon',           // 🐉古代巨龙 (1张)
  GHOST = 'ghost',             // 👻黑暗幽灵 (2张)
  DREAM = 'dream',             // 💕甜蜜的梦 (3张)
  OWL = 'owl',                 // 🦉猫头鹰 (4张)
  STORM = 'storm',             // ⛈️闪电暴风雨 (5张)
  BLIZZARD = 'blizzard',       // 🌨️暴风雪 (6张)
  FIREBALL = 'fireball',       // 🔥火球 (7张)
  POTION = 'potion'            // 🧪魔法药水 (8张)
}

/**
 * 游戏状态枚举
 */
export enum GameStatus {
  WAITING = 'waiting',         // 等待玩家
  PLAYING = 'playing',         // 游戏进行中
  FINISHED = 'finished'        // 游戏结束
}

/**
 * 房间状态枚举
 */
export enum RoomStatus {
  WAITING = 'waiting',         // 等待玩家加入
  PLAYING = 'playing',         // 游戏进行中
  FINISHED = 'finished'        // 游戏结束
}

/**
 * 魔法卡牌接口
 */
export interface MagicCard {
  readonly id: string;                    // 卡牌唯一ID
  readonly type: MagicType;              // 魔法类型
  readonly name: string;                 // 卡牌名称
  readonly emoji: string;                // 表情符号
  readonly description: string;          // 效果描述
  readonly rarity: number;              // 稀有度 (1-8)
  readonly count: number;               // 总数量
}

/**
 * 魔法效果接口
 */
export interface MagicEffect {
  readonly type: 'damage' | 'heal' | 'special';  // 效果类型
  readonly targets: 'self' | 'others' | 'all' | 'adjacent';  // 目标
  readonly value?: number;              // 固定数值
  readonly valueRange?: [number, number];  // 数值范围 (需要掷骰子)
  readonly specialEffect?: string;      // 特殊效果标识
}

/**
 * 玩家接口
 */
export interface Player {
  readonly id: string;                  // 玩家唯一ID
  nickname: string;                     // 玩家昵称
  avatar: string;                       // 头像标识
  lifePoints: number;                   // 生命值 (0-6)
  score: number;                        // 积分
  cards: MagicCard[];                   // 手牌
  secretCards: MagicCard[];             // 秘密牌 (猫头鹰获得)
  isConnected: boolean;                 // 连接状态
  isReady: boolean;                     // 准备状态
  position: number;                     // 座位位置 (0-4)
}

/**
 * 游戏设置接口
 */
export interface GameSettings {
  readonly maxPlayers: number;          // 最大玩家数 (2-5)
  readonly winScore: number;            // 获胜分数 (默认8分)
  readonly initialLifePoints: number;   // 初始生命值 (默认6点)
  readonly maxLifePoints: number;       // 最大生命值 (默认6点)
  readonly cardsPerPlayer: number;      // 每人卡牌数 (默认5张)
}

/**
 * 积分板接口
 */
export interface ScoreBoard {
  [playerId: string]: {
    score: number;                      // 当前积分
    totalGames: number;                 // 总游戏局数
    wins: number;                       // 胜利次数
    winRate: number;                    // 胜率
  };
}

/**
 * 游戏状态接口
 */
export interface GameState {
  readonly gameId: string;              // 游戏唯一ID
  status: GameStatus;                   // 游戏状态
  currentRound: number;                 // 当前轮次
  currentPlayer: string;                // 当前行动玩家ID
  players: Map<string, Player>;         // 玩家映射
  secretCards: MagicCard[];             // 秘密卡牌池
  gameSettings: GameSettings;           // 游戏设置
  scoreBoard: ScoreBoard;               // 积分板
  createdAt: Date;                      // 创建时间
  lastActionAt: Date;                   // 最后行动时间
}

/**
 * 房间接口
 */
export interface Room {
  readonly id: string;                  // 房间唯一ID
  name: string;                         // 房间名称
  password?: string;                    // 房间密码
  hostId: string;                       // 房主ID
  status: RoomStatus;                   // 房间状态
  currentPlayers: number;               // 当前玩家数
  maxPlayers: number;                   // 最大玩家数
  gameState?: GameState;                // 游戏状态
  spectators: string[];                 // 观战者ID列表
  createdAt: Date;                      // 创建时间
  lastActivityAt: Date;                 // 最后活动时间
}

/**
 * 施法结果接口
 */
export interface SpellResult {
  success: boolean;                     // 施法是否成功
  caster: string;                       // 施法者ID
  spell: MagicType;                     // 施法类型
  effect?: MagicEffect;                 // 魔法效果
  damage?: number;                      // 实际伤害值
  targets?: string[];                   // 受影响的目标
  message: string;                      // 结果描述
  timestamp: Date;                      // 施法时间
}

/**
 * 回合行动接口
 */
export interface TurnAction {
  readonly id: string;                  // 行动唯一ID
  playerId: string;                     // 行动玩家ID
  type: 'cast_spell' | 'end_turn';      // 行动类型
  spellType?: MagicType;                // 施法类型
  result?: SpellResult;                 // 行动结果
  timestamp: Date;                      // 行动时间
}

/**
 * 聊天消息接口
 */
export interface ChatMessage {
  readonly id: string;                  // 消息唯一ID
  type: 'system' | 'player' | 'spectator';  // 消息类型
  senderId?: string;                    // 发送者ID
  senderName?: string;                  // 发送者昵称
  content: string;                      // 消息内容
  timestamp: Date;                      // 发送时间
  roomId: string;                       // 所属房间ID
}

/**
 * 观战者接口
 */
export interface Spectator {
  readonly id: string;                  // 观战者唯一ID
  nickname: string;                     // 观战者昵称
  avatar: string;                       // 头像标识
  joinedAt: Date;                       // 加入时间
}

/**
 * 房间摘要接口 (用于房间列表显示)
 */
export interface RoomSummary {
  readonly id: string;                  // 房间ID
  name: string;                         // 房间名称
  hasPassword: boolean;                 // 是否有密码
  hostName: string;                     // 房主昵称
  currentPlayers: number;               // 当前玩家数
  maxPlayers: number;                   // 最大玩家数
  status: RoomStatus;                   // 房间状态
  createdAt: Date;                      // 创建时间
}

/**
 * 游戏历史记录接口
 */
export interface GameHistory {
  readonly id: string;                  // 记录唯一ID
  gameId: string;                       // 游戏ID
  roomName: string;                     // 房间名称
  players: string[];                    // 参与玩家昵称
  winner?: string;                      // 获胜者昵称
  duration: number;                     // 游戏时长 (毫秒)
  finalScores: ScoreBoard;              // 最终积分
  playedAt: Date;                       // 游戏时间
}

/**
 * 游戏统计接口
 */
export interface GameStatistics {
  totalGames: number;                   // 总游戏数
  totalWins: number;                    // 总胜利数
  winRate: number;                      // 胜率
  averageScore: number;                 // 平均得分
  averageGameDuration: number;          // 平均游戏时长
  favoriteSpell?: MagicType;            // 最常使用的魔法
  lastPlayedAt?: Date;                  // 最后游戏时间
}

/**
 * 客户端状态接口
 */
export interface ClientState {
  isConnected: boolean;                 // 连接状态
  currentRoom?: string;                 // 当前房间ID
  player?: Player;                      // 当前玩家信息
  gameState?: GameState;                // 游戏状态
  chatMessages: ChatMessage[];          // 聊天消息
  roomList: RoomSummary[];              // 房间列表
  statistics: GameStatistics;           // 游戏统计
}

/**
 * 错误类型接口
 */
export interface GameError {
  readonly code: string;                // 错误代码
  readonly message: string;             // 错误消息
  readonly details?: unknown;           // 错误详情
  readonly timestamp: Date;             // 错误时间
}

/**
 * API响应接口
 */
export interface ApiResponse<T = unknown> {
  success: boolean;                     // 是否成功
  data?: T;                             // 响应数据
  error?: GameError;                    // 错误信息
  timestamp: Date;                      // 响应时间
}