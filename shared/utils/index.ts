// 《出包魔法师》游戏工具函数

import { MagicType, MagicCard, Player } from '../types/index.js';
import { MAGIC_CARDS_CONFIG, GAME_CONSTANTS } from '../constants/index.js';

/**
 * 生成唯一ID
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 生成房间ID
 */
export function generateRoomId(): string {
  return `room-${generateId()}`;
}

/**
 * 生成游戏ID
 */
export function generateGameId(): string {
  return `game-${generateId()}`;
}

/**
 * 生成玩家ID
 */
export function generatePlayerId(): string {
  return `player-${generateId()}`;
}

/**
 * 创建完整的魔法卡牌池
 * 根据配置生成所有36张卡牌
 */
export function createFullDeck(): MagicCard[] {
  const deck: MagicCard[] = [];
  
  Object.values(MAGIC_CARDS_CONFIG).forEach(cardConfig => {
    for (let i = 0; i < cardConfig.count; i++) {
      deck.push({
        ...cardConfig,
        id: `${cardConfig.id}-${i + 1}`  // 为每张卡分配唯一ID
      });
    }
  });
  
  return deck;
}

/**
 * 洗牌算法 (Fisher-Yates Shuffle)
 */
export function shuffleDeck<T>(deck: T[]): T[] {
  const shuffled = [...deck];
  
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  
  return shuffled;
}

/**
 * 分发卡牌给玩家
 */
export function dealCards(players: Player[], secretCardCount: number): {
  playerCards: Map<string, MagicCard[]>;
  secretCards: MagicCard[];
} {
  const fullDeck = createFullDeck();
  const shuffledDeck = shuffleDeck(fullDeck);
  
  const playerCards = new Map<string, MagicCard[]>();
  const cardsPerPlayer = GAME_CONSTANTS.CARDS_PER_PLAYER;
  
  // 为每个玩家分配卡牌
  players.forEach((player, index) => {
    const startIndex = index * cardsPerPlayer;
    const endIndex = startIndex + cardsPerPlayer;
    playerCards.set(player.id, shuffledDeck.slice(startIndex, endIndex));
  });
  
  // 剩余卡牌作为秘密牌
  const secretCards = shuffledDeck.slice(players.length * cardsPerPlayer, 
    players.length * cardsPerPlayer + secretCardCount);
  
  return { playerCards, secretCards };
}

/**
 * 掷骰子 (1-3点)
 */
export function rollDice(): number {
  return Math.floor(Math.random() * 3) + 1;
}

/**
 * 检查玩家是否拥有指定魔法
 */
export function playerHasSpell(player: Player, spellType: MagicType): boolean {
  return player.cards.some(card => card.type === spellType);
}

/**
 * 移除玩家的指定魔法卡牌
 */
export function removeSpellFromPlayer(player: Player, spellType: MagicType): MagicCard | null {
  const cardIndex = player.cards.findIndex(card => card.type === spellType);
  
  if (cardIndex === -1) {
    return null;
  }
  
  const removedCard = player.cards[cardIndex];
  player.cards.splice(cardIndex, 1);
  return removedCard;
}

/**
 * 获取玩家的上家
 */
export function getPreviousPlayer(players: Player[], currentPlayer: Player): Player | null {
  if (players.length < 2) return null;
  
  const currentIndex = players.findIndex(p => p.id === currentPlayer.id);
  if (currentIndex === -1) return null;
  
  const previousIndex = currentIndex === 0 ? players.length - 1 : currentIndex - 1;
  return players[previousIndex];
}

/**
 * 获取玩家的下家
 */
export function getNextPlayer(players: Player[], currentPlayer: Player): Player | null {
  if (players.length < 2) return null;
  
  const currentIndex = players.findIndex(p => p.id === currentPlayer.id);
  if (currentIndex === -1) return null;
  
  const nextIndex = (currentIndex + 1) % players.length;
  return players[nextIndex];
}

/**
 * 获取相邻玩家 (上家和下家)
 */
export function getAdjacentPlayers(players: Player[], currentPlayer: Player): Player[] {
  const adjacent: Player[] = [];
  
  const previous = getPreviousPlayer(players, currentPlayer);
  const next = getNextPlayer(players, currentPlayer);
  
  if (previous) adjacent.push(previous);
  if (next) adjacent.push(next);
  
  return adjacent;
}

/**
 * 检查玩家是否死亡
 */
export function isPlayerDead(player: Player): boolean {
  return player.lifePoints <= 0;
}

/**
 * 检查玩家是否存活
 */
export function isPlayerAlive(player: Player): boolean {
  return player.lifePoints > 0;
}

/**
 * 获取存活玩家列表
 */
export function getAlivePlayers(players: Player[]): Player[] {
  return players.filter(isPlayerAlive);
}

/**
 * 检查玩家是否施放完所有魔法
 */
export function hasPlayerCastAllSpells(player: Player): boolean {
  return player.cards.length === 0;
}

/**
 * 限制生命值在有效范围内
 */
export function clampLifePoints(lifePoints: number): number {
  return Math.max(0, Math.min(GAME_CONSTANTS.MAX_LIFE_POINTS, lifePoints));
}

/**
 * 计算距离获胜还需要的分数
 */
export function getScoreToWin(currentScore: number): number {
  return Math.max(0, GAME_CONSTANTS.WIN_SCORE - currentScore);
}

/**
 * 检查是否有玩家获胜
 */
export function hasWinner(players: Player[]): Player | null {
  return players.find(player => player.score >= GAME_CONSTANTS.WIN_SCORE) || null;
}

/**
 * 获取游戏排行榜
 */
export function getLeaderboard(players: Player[]): Player[] {
  return [...players].sort((a, b) => {
    // 按分数降序排列
    if (a.score !== b.score) {
      return b.score - a.score;
    }
    
    // 分数相同时，按生命值降序排列
    if (a.lifePoints !== b.lifePoints) {
      return b.lifePoints - a.lifePoints;
    }
    
    // 都相同时，按剩余卡牌数升序排列
    return a.cards.length - b.cards.length;
  });
}

/**
 * 格式化时间
 */
export function formatTime(timestamp: Date): string {
  return timestamp.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

/**
 * 格式化游戏时长
 */
export function formatDuration(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  
  if (hours > 0) {
    return `${hours}时${minutes % 60}分${seconds % 60}秒`;
  } else if (minutes > 0) {
    return `${minutes}分${seconds % 60}秒`;
  } else {
    return `${seconds}秒`;
  }
}

/**
 * 清理过期数据的时间检查
 */
export function isExpired(timestamp: Date, timeoutMs: number): boolean {
  return Date.now() - timestamp.getTime() > timeoutMs;
}

/**
 * 深度克隆对象
 */
export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  
  if (obj instanceof Date) {
    return new Date(obj.getTime()) as T;
  }
  
  if (obj instanceof Array) {
    return obj.map(item => deepClone(item)) as T;
  }
  
  if (obj instanceof Map) {
    const map = new Map();
    obj.forEach((value, key) => {
      map.set(key, deepClone(value));
    });
    return map as T;
  }
  
  if (obj instanceof Set) {
    const set = new Set();
    obj.forEach(value => {
      set.add(deepClone(value));
    });
    return set as T;
  }
  
  const cloned = {} as T;
  Object.keys(obj).forEach(key => {
    (cloned as any)[key] = deepClone((obj as any)[key]);
  });
  
  return cloned;
}

/**
 * 安全地解析JSON
 */
export function safeJsonParse<T>(jsonString: string, defaultValue: T): T {
  try {
    return JSON.parse(jsonString) as T;
  } catch {
    return defaultValue;
  }
}

/**
 * 安全地序列化JSON
 */
export function safeJsonStringify(obj: unknown): string {
  try {
    return JSON.stringify(obj);
  } catch {
    return '{}';
  }
}

/**
 * 延迟执行函数
 */
export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 防抖函数
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;
  
  return (...args: Parameters<T>) => {
    if (timeout) {
      clearTimeout(timeout);
    }
    
    timeout = setTimeout(() => {
      func(...args);
    }, wait);
  };
}

/**
 * 节流函数
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let inThrottle = false;
  
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, wait);
    }
  };
}

/**
 * 重试函数
 */
export async function retry<T>(
  fn: () => Promise<T>,
  maxAttempts: number = 3,
  delayMs: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      if (attempt < maxAttempts) {
        await delay(delayMs * attempt); // 递增延迟
      }
    }
  }
  
  throw lastError!;
}