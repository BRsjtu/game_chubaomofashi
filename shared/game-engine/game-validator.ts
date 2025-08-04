// 《出包魔法师》游戏规则验证器

import { 
  Player, 
  GameState, 
  MagicType, 
  GameStatus,
  TurnAction 
} from '../types/index.js';

import { 
  GAME_CONSTANTS, 
  MAGIC_CARDS_CONFIG,
  isValidPlayerCount 
} from '../constants/index.js';

import { 
  isPlayerAlive, 
  playerHasSpell, 
  getPreviousPlayer, 
  getNextPlayer 
} from '../utils/index.js';

import { checkContinuousCastingLimit } from '../utils/magic-system.js';

/**
 * 游戏规则验证器
 * 确保所有游戏操作符合规则
 */
export class GameValidator {
  /**
   * 验证游戏初始化参数
   */
  static validateGameInitialization(players: Player[]): ValidationResult {
    // 检查玩家数量
    if (!isValidPlayerCount(players.length)) {
      return {
        isValid: false,
        error: `游戏需要${GAME_CONSTANTS.MIN_PLAYERS}-${GAME_CONSTANTS.MAX_PLAYERS}名玩家，当前有${players.length}名`
      };
    }

    // 检查玩家ID唯一性
    const playerIds = new Set();
    for (const player of players) {
      if (playerIds.has(player.id)) {
        return {
          isValid: false,
          error: `玩家ID重复: ${player.id}`
        };
      }
      playerIds.add(player.id);
    }

    // 检查玩家昵称
    for (const player of players) {
      if (!player.nickname || player.nickname.trim().length === 0) {
        return {
          isValid: false,
          error: `玩家 ${player.id} 的昵称不能为空`
        };
      }
    }

    // 检查玩家位置
    const positions = players.map(p => p.position).sort();
    for (let i = 0; i < positions.length; i++) {
      if (positions[i] !== i) {
        return {
          isValid: false,
          error: '玩家位置设置不正确'
        };
      }
    }

    return { isValid: true };
  }

  /**
   * 验证施法操作
   */
  static validateSpellCast(
    gameState: GameState,
    playerId: string,
    spellType: MagicType,
    previousSpell: MagicType | null
  ): ValidationResult {
    // 检查游戏状态
    if (gameState.status !== GameStatus.PLAYING) {
      return {
        isValid: false,
        error: '游戏未在进行中'
      };
    }

    // 检查是否是当前玩家的回合
    if (gameState.currentPlayer !== playerId) {
      return {
        isValid: false,
        error: '不是你的回合'
      };
    }

    // 检查玩家是否存在
    const player = gameState.players.get(playerId);
    if (!player) {
      return {
        isValid: false,
        error: '玩家不存在'
      };
    }

    // 检查玩家是否存活
    if (!isPlayerAlive(player)) {
      return {
        isValid: false,
        error: '死亡玩家无法施放魔法'
      };
    }

    // 检查魔法类型是否有效
    if (!Object.values(MagicType).includes(spellType)) {
      return {
        isValid: false,
        error: '无效的魔法类型'
      };
    }

    // 检查连续施法限制
    if (previousSpell && !checkContinuousCastingLimit(previousSpell, spellType)) {
      return {
        isValid: false,
        error: '不能施放比上次更稀有的魔法'
      };
    }

    return { isValid: true };
  }

  /**
   * 验证回合结束操作
   */
  static validateEndTurn(gameState: GameState, playerId: string): ValidationResult {
    // 检查游戏状态
    if (gameState.status !== GameStatus.PLAYING) {
      return {
        isValid: false,
        error: '游戏未在进行中'
      };
    }

    // 检查是否是当前玩家的回合
    if (gameState.currentPlayer !== playerId) {
      return {
        isValid: false,
        error: '不是你的回合'
      };
    }

    // 检查玩家是否存在
    const player = gameState.players.get(playerId);
    if (!player) {
      return {
        isValid: false,
        error: '玩家不存在'
      };
    }

    return { isValid: true };
  }

  /**
   * 验证游戏状态一致性
   */
  static validateGameStateConsistency(gameState: GameState): ValidationResult {
    // 检查当前玩家是否存在
    const currentPlayer = gameState.players.get(gameState.currentPlayer);
    if (!currentPlayer) {
      return {
        isValid: false,
        error: '当前玩家不存在'
      };
    }

    // 检查生命值是否在有效范围内
    for (const player of gameState.players.values()) {
      if (player.lifePoints < 0 || player.lifePoints > GAME_CONSTANTS.MAX_LIFE_POINTS) {
        return {
          isValid: false,
          error: `玩家 ${player.nickname} 的生命值超出有效范围: ${player.lifePoints}`
        };
      }
    }

    // 检查分数是否为非负数
    for (const player of gameState.players.values()) {
      if (player.score < 0) {
        return {
          isValid: false,
          error: `玩家 ${player.nickname} 的分数不能为负数: ${player.score}`
        };
      }
    }

    // 检查卡牌总数
    const totalCardsInPlay = Array.from(gameState.players.values())
      .reduce((total, player) => total + player.cards.length, 0) + 
      gameState.secretCards.length;

    const expectedTotalCards = 36; // 总共36张卡牌
    if (totalCardsInPlay > expectedTotalCards) {
      return {
        isValid: false,
        error: `卡牌总数超出预期: ${totalCardsInPlay} > ${expectedTotalCards}`
      };
    }

    return { isValid: true };
  }

  /**
   * 验证魔法效果目标
   */
  static validateSpellTargets(
    caster: Player,
    spellType: MagicType,
    allPlayers: Player[]
  ): ValidationResult {
    const alivePlayers = allPlayers.filter(isPlayerAlive);
    
    switch (spellType) {
      case MagicType.DRAGON:
      case MagicType.GHOST:
        // 需要有其他存活玩家作为目标
        if (alivePlayers.filter(p => p.id !== caster.id).length === 0) {
          return {
            isValid: false,
            error: '没有有效的目标玩家'
          };
        }
        break;
        
      case MagicType.STORM:
        // 需要有相邻玩家
        const previousPlayer = getPreviousPlayer(allPlayers, caster);
        const nextPlayer = getNextPlayer(allPlayers, caster);
        if (!previousPlayer && !nextPlayer) {
          return {
            isValid: false,
            error: '没有相邻玩家'
          };
        }
        break;
        
      case MagicType.BLIZZARD:
        // 需要有上家
        const previous = getPreviousPlayer(allPlayers, caster);
        if (!previous || !isPlayerAlive(previous)) {
          return {
            isValid: false,
            error: '没有存活的上家'
          };
        }
        break;
        
      case MagicType.FIREBALL:
        // 需要有下家
        const next = getNextPlayer(allPlayers, caster);
        if (!next || !isPlayerAlive(next)) {
          return {
            isValid: false,
            error: '没有存活的下家'
          };
        }
        break;
        
      case MagicType.DREAM:
      case MagicType.OWL:
      case MagicType.POTION:
        // 这些魔法只作用于自己，无需验证目标
        break;
    }

    return { isValid: true };
  }

  /**
   * 验证行动历史的合理性
   */
  static validateActionHistory(actions: TurnAction[]): ValidationResult {
    if (actions.length === 0) {
      return { isValid: true };
    }

    // 检查时间顺序
    for (let i = 1; i < actions.length; i++) {
      if (actions[i].timestamp < actions[i - 1].timestamp) {
        return {
          isValid: false,
          error: `行动时间顺序错误: 第${i}个行动时间早于第${i-1}个`
        };
      }
    }

    // 检查连续施法的合理性
    let lastSpell: MagicType | null = null;
    let currentPlayer: string | null = null;
    
    for (const action of actions) {
      if (action.type === 'cast_spell' && action.spellType) {
        // 如果是同一个玩家连续施法，检查稀有度限制
        if (currentPlayer === action.playerId && lastSpell) {
          if (!checkContinuousCastingLimit(lastSpell, action.spellType)) {
            return {
              isValid: false,
              error: `连续施法违反稀有度限制: ${lastSpell} -> ${action.spellType}`
            };
          }
        }
        
        lastSpell = action.spellType;
        currentPlayer = action.playerId;
      } else if (action.type === 'end_turn') {
        // 回合结束，重置连续施法状态
        lastSpell = null;
        currentPlayer = null;
      }
    }

    return { isValid: true };
  }

  /**
   * 验证房间状态
   */
  static validateRoomState(
    currentPlayers: number,
    maxPlayers: number,
    hostId: string,
    playerIds: string[]
  ): ValidationResult {
    // 检查玩家数量
    if (currentPlayers < 0 || currentPlayers > maxPlayers) {
      return {
        isValid: false,
        error: `当前玩家数量无效: ${currentPlayers}`
      };
    }

    if (maxPlayers < GAME_CONSTANTS.MIN_PLAYERS || maxPlayers > GAME_CONSTANTS.MAX_PLAYERS) {
      return {
        isValid: false,
        error: `最大玩家数量无效: ${maxPlayers}`
      };
    }

    // 检查房主是否在玩家列表中
    if (currentPlayers > 0 && !playerIds.includes(hostId)) {
      return {
        isValid: false,
        error: '房主不在玩家列表中'
      };
    }

    // 检查实际玩家数量是否匹配
    if (playerIds.length !== currentPlayers) {
      return {
        isValid: false,
        error: `玩家列表长度与当前玩家数不匹配: ${playerIds.length} vs ${currentPlayers}`
      };
    }

    return { isValid: true };
  }

  /**
   * 验证分数计算的合理性
   */
  static validateScoreCalculation(
    player: Player,
    oldScore: number,
    newScore: number,
    reason: string
  ): ValidationResult {
    const scoreDiff = newScore - oldScore;
    
    // 检查分数变化是否合理
    const maxScoreChange = Math.max(
      GAME_CONSTANTS.SCORE_CAST_ALL_SPELLS,
      GAME_CONSTANTS.SCORE_DEFEAT_PLAYER,
      GAME_CONSTANTS.SCORE_SURVIVE
    ) + 10; // 10为可能的秘密牌加分

    if (Math.abs(scoreDiff) > maxScoreChange) {
      return {
        isValid: false,
        error: `分数变化过大: ${scoreDiff}`
      };
    }

    // 检查分数是否为非负数
    if (newScore < 0) {
      return {
        isValid: false,
        error: `分数不能为负数: ${newScore}`
      };
    }

    return { isValid: true };
  }
}

/**
 * 验证结果接口
 */
export interface ValidationResult {
  isValid: boolean;
  error?: string;
  warning?: string;
}