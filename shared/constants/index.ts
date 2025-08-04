// 《出包魔法师》游戏常量定义

import { MagicType, MagicCard, MagicEffect, GameSettings } from '../types/index.js';

/**
 * 游戏基础常量
 */
export const GAME_CONSTANTS = {
  // 玩家相关
  MIN_PLAYERS: 2,                       // 最少玩家数
  MAX_PLAYERS: 5,                       // 最多玩家数
  INITIAL_LIFE_POINTS: 6,               // 初始生命值
  MAX_LIFE_POINTS: 6,                   // 最大生命值
  CARDS_PER_PLAYER: 5,                  // 每人卡牌数
  WIN_SCORE: 8,                         // 获胜分数

  // 积分相关
  SCORE_CAST_ALL_SPELLS: 3,             // 施放完所有魔法的分数
  SCORE_DEFEAT_PLAYER: 3,               // 击败玩家的分数
  SCORE_SURVIVE: 1,                     // 存活玩家获得的分数
  SCORE_SECRET_CARD: 1,                 // 每张秘密牌的额外分数

  // 秘密牌数量配置 (根据玩家数量)
  SECRET_CARDS_CONFIG: {
    2: 12,                              // 2人游戏12张秘密牌
    3: 6,                               // 3人游戏6张秘密牌
    4: 4,                               // 4人游戏4张秘密牌
    5: 4                                // 5人游戏4张秘密牌
  } as const,

  // 时间相关
  GAME_TIMEOUT: 30 * 60 * 1000,         // 游戏超时时间 (30分钟)
  TURN_TIMEOUT: 60 * 1000,              // 回合超时时间 (60秒)
  CLEANUP_INTERVAL: 5 * 60 * 1000,      // 清理间隔 (5分钟)
  HEARTBEAT_INTERVAL: 30 * 1000,        // 心跳间隔 (30秒)

  // 房间相关
  MAX_ROOMS: 100,                       // 最大房间数
  ROOM_NAME_MAX_LENGTH: 50,             // 房间名最大长度
  ROOM_PASSWORD_MAX_LENGTH: 20,         // 房间密码最大长度

  // 用户相关
  NICKNAME_MIN_LENGTH: 2,               // 昵称最小长度
  NICKNAME_MAX_LENGTH: 20,              // 昵称最大长度
  CHAT_MESSAGE_MAX_LENGTH: 200,         // 聊天消息最大长度

  // 网络相关
  RECONNECT_ATTEMPTS: 5,                // 重连尝试次数
  RECONNECT_DELAY: 1000,                // 重连延迟 (毫秒)
  REQUEST_TIMEOUT: 10 * 1000,           // 请求超时 (10秒)
} as const;

/**
 * 魔法卡牌配置
 * 包含所有8种魔法的详细信息
 */
export const MAGIC_CARDS_CONFIG: Record<MagicType, MagicCard> = {
  [MagicType.DRAGON]: {
    id: 'magic_dragon',
    type: MagicType.DRAGON,
    name: '古代巨龙',
    emoji: '🐉',
    description: '对其他所有玩家造成1-3点伤害（掷骰子决定）',
    rarity: 8,                          // 最稀有
    count: 1
  },
  [MagicType.GHOST]: {
    id: 'magic_ghost',
    type: MagicType.GHOST,
    name: '黑暗幽灵',
    emoji: '👻',
    description: '对其他所有玩家造成1点伤害，自己恢复1点生命值',
    rarity: 7,
    count: 2
  },
  [MagicType.DREAM]: {
    id: 'magic_dream',
    type: MagicType.DREAM,
    name: '甜蜜的梦',
    emoji: '💕',
    description: '自己恢复1-3点生命值（掷骰子决定）',
    rarity: 6,
    count: 3
  },
  [MagicType.OWL]: {
    id: 'magic_owl',
    type: MagicType.OWL,
    name: '猫头鹰',
    emoji: '🦉',
    description: '查看并获取一张秘密牌，若存活则每张秘密牌+1分',
    rarity: 5,
    count: 4
  },
  [MagicType.STORM]: {
    id: 'magic_storm',
    type: MagicType.STORM,
    name: '闪电暴风雨',
    emoji: '⛈️',
    description: '对上家和下家各造成1点伤害',
    rarity: 4,
    count: 5
  },
  [MagicType.BLIZZARD]: {
    id: 'magic_blizzard',
    type: MagicType.BLIZZARD,
    name: '暴风雪',
    emoji: '🌨️',
    description: '对上家造成1点伤害',
    rarity: 3,
    count: 6
  },
  [MagicType.FIREBALL]: {
    id: 'magic_fireball',
    type: MagicType.FIREBALL,
    name: '火球',
    emoji: '🔥',
    description: '对下家造成1点伤害',
    rarity: 2,
    count: 7
  },
  [MagicType.POTION]: {
    id: 'magic_potion',
    type: MagicType.POTION,
    name: '魔法药水',
    emoji: '🧪',
    description: '自己恢复1点生命值',
    rarity: 1,                          // 最常见
    count: 8
  }
} as const;

/**
 * 魔法效果配置
 * 定义每种魔法的具体效果机制
 */
export const MAGIC_EFFECTS_CONFIG: Record<MagicType, MagicEffect> = {
  [MagicType.DRAGON]: {
    type: 'damage',
    targets: 'others',
    valueRange: [1, 3]                  // 1-3点随机伤害
  },
  [MagicType.GHOST]: {
    type: 'damage',
    targets: 'others',
    value: 1,                           // 对他人1点伤害
    specialEffect: 'heal_self_1'        // 自己恢复1点
  },
  [MagicType.DREAM]: {
    type: 'heal',
    targets: 'self',
    valueRange: [1, 3]                  // 1-3点随机治疗
  },
  [MagicType.OWL]: {
    type: 'special',
    targets: 'self',
    specialEffect: 'get_secret_card'    // 获得秘密牌
  },
  [MagicType.STORM]: {
    type: 'damage',
    targets: 'adjacent',
    value: 1                            // 上下家各1点伤害
  },
  [MagicType.BLIZZARD]: {
    type: 'damage',
    targets: 'adjacent',
    value: 1,
    specialEffect: 'previous_only'      // 仅上家
  },
  [MagicType.FIREBALL]: {
    type: 'damage',
    targets: 'adjacent',
    value: 1,
    specialEffect: 'next_only'          // 仅下家
  },
  [MagicType.POTION]: {
    type: 'heal',
    targets: 'self',
    value: 1                            // 自己恢复1点
  }
} as const;

/**
 * 默认游戏设置
 */
export const DEFAULT_GAME_SETTINGS: GameSettings = {
  maxPlayers: GAME_CONSTANTS.MAX_PLAYERS,
  winScore: GAME_CONSTANTS.WIN_SCORE,
  initialLifePoints: GAME_CONSTANTS.INITIAL_LIFE_POINTS,
  maxLifePoints: GAME_CONSTANTS.MAX_LIFE_POINTS,
  cardsPerPlayer: GAME_CONSTANTS.CARDS_PER_PLAYER
} as const;

/**
 * 头像选项
 */
export const AVATAR_OPTIONS = [
  '🧙‍♂️', '🧙‍♀️', '🎭', '⚡', '🔮', '🌟', '🎪', '🎨'
] as const;

/**
 * 错误代码常量
 */
export const ERROR_CODES = {
  // 网络错误
  NETWORK_ERROR: 'NETWORK_ERROR',
  CONNECTION_LOST: 'CONNECTION_LOST',
  TIMEOUT: 'TIMEOUT',

  // 认证错误
  INVALID_PLAYER_ID: 'INVALID_PLAYER_ID',
  PLAYER_NOT_FOUND: 'PLAYER_NOT_FOUND',
  NICKNAME_TAKEN: 'NICKNAME_TAKEN',

  // 房间错误
  ROOM_NOT_FOUND: 'ROOM_NOT_FOUND',
  ROOM_FULL: 'ROOM_FULL',
  ROOM_PASSWORD_REQUIRED: 'ROOM_PASSWORD_REQUIRED',
  ROOM_PASSWORD_INCORRECT: 'ROOM_PASSWORD_INCORRECT',
  ALREADY_IN_ROOM: 'ALREADY_IN_ROOM',
  NOT_IN_ROOM: 'NOT_IN_ROOM',
  NOT_ROOM_HOST: 'NOT_ROOM_HOST',

  // 游戏错误
  GAME_NOT_STARTED: 'GAME_NOT_STARTED',
  GAME_ALREADY_STARTED: 'GAME_ALREADY_STARTED',
  NOT_YOUR_TURN: 'NOT_YOUR_TURN',
  INVALID_SPELL: 'INVALID_SPELL',
  SPELL_NOT_OWNED: 'SPELL_NOT_OWNED',
  CANNOT_CAST_SPELL: 'CANNOT_CAST_SPELL',
  PLAYER_DEAD: 'PLAYER_DEAD',

  // 输入验证错误
  INVALID_INPUT: 'INVALID_INPUT',
  NICKNAME_TOO_SHORT: 'NICKNAME_TOO_SHORT',
  NICKNAME_TOO_LONG: 'NICKNAME_TOO_LONG',
  ROOM_NAME_TOO_LONG: 'ROOM_NAME_TOO_LONG',
  MESSAGE_TOO_LONG: 'MESSAGE_TOO_LONG',

  // 服务器错误
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED'
} as const;

/**
 * Socket.IO 事件名称
 */
export const SOCKET_EVENTS = {
  // 连接事件
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  ERROR: 'error',

  // 玩家事件
  PLAYER_JOIN: 'player:join',
  PLAYER_LEAVE: 'player:leave',
  PLAYER_READY: 'player:ready',
  PLAYER_UPDATE: 'player:update',

  // 房间事件
  ROOM_CREATE: 'room:create',
  ROOM_JOIN: 'room:join',
  ROOM_LEAVE: 'room:leave',
  ROOM_LIST: 'room:list',
  ROOM_UPDATE: 'room:update',

  // 游戏事件
  GAME_START: 'game:start',
  GAME_STATE_UPDATE: 'game:state_update',
  GAME_CAST_SPELL: 'game:cast_spell',
  GAME_END_TURN: 'game:end_turn',
  GAME_END: 'game:end',

  // 聊天事件
  CHAT_MESSAGE: 'chat:message',
  CHAT_HISTORY: 'chat:history',

  // 系统事件
  HEARTBEAT: 'heartbeat',
  RECONNECT: 'reconnect'
} as const;

/**
 * 获取魔法卡牌总数
 */
export function getTotalCardCount(): number {
  return Object.values(MAGIC_CARDS_CONFIG).reduce((total, card) => total + card.count, 0);
}

/**
 * 获取秘密牌数量
 */
export function getSecretCardCount(playerCount: number): number {
  return GAME_CONSTANTS.SECRET_CARDS_CONFIG[playerCount as keyof typeof GAME_CONSTANTS.SECRET_CARDS_CONFIG] || 0;
}

/**
 * 验证玩家数量是否有效
 */
export function isValidPlayerCount(count: number): boolean {
  return count >= GAME_CONSTANTS.MIN_PLAYERS && count <= GAME_CONSTANTS.MAX_PLAYERS;
}

/**
 * 验证昵称是否有效
 */
export function isValidNickname(nickname: string): boolean {
  return nickname.length >= GAME_CONSTANTS.NICKNAME_MIN_LENGTH && 
         nickname.length <= GAME_CONSTANTS.NICKNAME_MAX_LENGTH &&
         /^[\u4e00-\u9fa5a-zA-Z0-9_\s]+$/.test(nickname);
}

/**
 * 验证房间名是否有效
 */
export function isValidRoomName(roomName: string): boolean {
  return roomName.length > 0 && roomName.length <= GAME_CONSTANTS.ROOM_NAME_MAX_LENGTH;
}

/**
 * 验证聊天消息是否有效
 */
export function isValidChatMessage(message: string): boolean {
  return message.length > 0 && message.length <= GAME_CONSTANTS.CHAT_MESSAGE_MAX_LENGTH;
}