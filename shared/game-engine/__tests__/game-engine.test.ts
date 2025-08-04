// 《出包魔法师》游戏引擎测试

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GameEngine } from '../index.js';
import { ScoreCalculator } from '../score-calculator.js';
import { GameValidator } from '../game-validator.js';
import { Player, MagicType, GameStatus } from '../../types/index.js';
import { GAME_CONSTANTS, MAGIC_CARDS_CONFIG } from '../../constants/index.js';

// Mock utility functions
vi.mock('../../utils/index.js', async () => {
  const actual = await vi.importActual('../../utils/index.js');
  return {
    ...actual,
    rollDice: vi.fn(() => 2) // 固定返回2用于测试
  };
});

describe('游戏引擎测试', () => {
  let players: Player[];
  let gameEngine: GameEngine;

  beforeEach(() => {
    vi.clearAllMocks();
    
    players = [
      {
        id: 'player1',
        nickname: '玩家1',
        avatar: '🧙‍♂️',
        lifePoints: 6,
        score: 0,
        cards: [],
        secretCards: [],
        isConnected: true,
        isReady: true,
        position: 0
      },
      {
        id: 'player2',
        nickname: '玩家2',
        avatar: '🧙‍♀️',
        lifePoints: 6,
        score: 0,
        cards: [],
        secretCards: [],
        isConnected: true,
        isReady: true,
        position: 1
      },
      {
        id: 'player3',
        nickname: '玩家3',
        avatar: '🎭',
        lifePoints: 6,
        score: 0,
        cards: [],
        secretCards: [],
        isConnected: true,
        isReady: true,
        position: 2
      }
    ];
  });

  describe('游戏初始化', () => {
    it('应该成功初始化游戏', () => {
      gameEngine = new GameEngine(players);
      const gameState = gameEngine.getGameState();
      
      expect(gameState.status).toBe(GameStatus.PLAYING);
      expect(gameState.players.size).toBe(3);
      expect(gameState.currentRound).toBe(1);
      expect(gameState.currentPlayer).toBe('player1');
      
      // 检查卡牌分发
      const player1 = gameState.players.get('player1');
      expect(player1?.cards.length).toBe(5);
      expect(gameState.secretCards.length).toBe(6); // 3人游戏有6张秘密牌
    });

    it('玩家数量不足时应该抛出错误', () => {
      expect(() => {
        new GameEngine([players[0]]);
      }).toThrow('游戏需要2-5名玩家');
    });

    it('玩家数量过多时应该抛出错误', () => {
      const tooManyPlayers = Array.from({ length: 6 }, (_, i) => ({
        ...players[0],
        id: `player${i + 1}`,
        position: i
      }));
      
      expect(() => {
        new GameEngine(tooManyPlayers);
      }).toThrow('游戏需要2-5名玩家');
    });
  });

  describe('施法系统', () => {
    beforeEach(() => {
      gameEngine = new GameEngine(players);
      
      // 手动设置玩家卡牌以便测试
      const gameState = gameEngine.getGameState();
      const player1 = gameState.players.get('player1')!;
      player1.cards = [
        { ...MAGIC_CARDS_CONFIG[MagicType.FIREBALL], id: 'fire1' },
        { ...MAGIC_CARDS_CONFIG[MagicType.DRAGON], id: 'dragon1' }
      ];
    });

    it('应该成功施放拥有的魔法', () => {
      const result = gameEngine.attemptCastSpell('player1', MagicType.FIREBALL);
      
      expect(result.success).toBe(true);
      expect(result.caster).toBe('player1');
      expect(result.spell).toBe(MagicType.FIREBALL);
      
      // 检查卡牌是否被移除
      const gameState = gameEngine.getGameState();
      const player1 = gameState.players.get('player1')!;
      expect(player1.cards.length).toBe(1); // 从2张减少到1张
    });

    it('施放不拥有的魔法应该失败并扣血', () => {
      const gameState = gameEngine.getGameState();
      const player1 = gameState.players.get('player1')!;
      const initialLife = player1.lifePoints;
      
      const result = gameEngine.attemptCastSpell('player1', MagicType.POTION);
      
      expect(result.success).toBe(false);
      expect(player1.lifePoints).toBe(initialLife - 1);
    });

    it('非当前玩家施法应该抛出错误', () => {
      expect(() => {
        gameEngine.attemptCastSpell('player2', MagicType.FIREBALL);
      }).toThrow('不是你的回合');
    });

    it('死亡玩家施法应该抛出错误', () => {
      const gameState = gameEngine.getGameState();
      const player1 = gameState.players.get('player1')!;
      player1.lifePoints = 0;
      
      expect(() => {
        gameEngine.attemptCastSpell('player1', MagicType.FIREBALL);
      }).toThrow('死亡玩家无法施放魔法');
    });
  });

  describe('回合系统', () => {
    beforeEach(() => {
      gameEngine = new GameEngine(players);
    });

    it('应该成功结束回合', () => {
      const initialPlayer = gameEngine.getCurrentPlayer()?.id;
      
      gameEngine.endTurn('player1');
      
      const newPlayer = gameEngine.getCurrentPlayer()?.id;
      expect(newPlayer).toBe('player2');
      expect(newPlayer).not.toBe(initialPlayer);
    });

    it('非当前玩家结束回合应该抛出错误', () => {
      expect(() => {
        gameEngine.endTurn('player2');
      }).toThrow('不是你的回合');
    });

    it('应该正确循环到下一轮', () => {
      const gameState = gameEngine.getGameState();
      const initialRound = gameState.currentRound;
      
      // 所有玩家都结束回合
      gameEngine.endTurn('player1');
      gameEngine.endTurn('player2');
      gameEngine.endTurn('player3');
      
      const finalState = gameEngine.getGameState();
      expect(finalState.currentRound).toBe(initialRound + 1);
      expect(finalState.currentPlayer).toBe('player1'); // 回到第一个玩家
    });
  });

  describe('游戏结束条件', () => {
    beforeEach(() => {
      gameEngine = new GameEngine(players);
    });

    it('玩家施放完所有魔法应该获得分数', () => {
      const gameState = gameEngine.getGameState();
      const player1 = gameState.players.get('player1')!;
      
      // 清空玩家手牌
      player1.cards = [{ ...MAGIC_CARDS_CONFIG[MagicType.FIREBALL], id: 'fire1' }];
      
      gameEngine.attemptCastSpell('player1', MagicType.FIREBALL);
      
      expect(player1.score).toBe(GAME_CONSTANTS.SCORE_CAST_ALL_SPELLS);
    });

    it('达到获胜分数应该结束游戏', () => {
      const gameState = gameEngine.getGameState();
      const player1 = gameState.players.get('player1')!;
      player1.score = GAME_CONSTANTS.WIN_SCORE;
      
      // 触发检查
      gameEngine.endTurn('player1');
      
      const finalState = gameEngine.getGameState();
      expect(finalState.status).toBe(GameStatus.FINISHED);
    });

    it('所有玩家死亡应该结束游戏', () => {
      const gameState = gameEngine.getGameState();
      
      // 设置所有玩家死亡
      Array.from(gameState.players.values()).forEach(player => {
        player.lifePoints = 0;
      });
      
      gameEngine.endTurn('player1');
      
      const finalState = gameEngine.getGameState();
      expect(finalState.status).toBe(GameStatus.FINISHED);
    });
  });

  describe('游戏统计', () => {
    beforeEach(() => {
      gameEngine = new GameEngine(players);
    });

    it('应该正确获取玩家统计', () => {
      const stats = gameEngine.getPlayerStats('player1');
      
      expect(stats.player).toBeDefined();
      expect(stats.stats).toBeDefined();
      expect(stats.cardsRemaining).toBe(5);
      expect(stats.isCurrentPlayer).toBe(true);
    });

    it('应该正确获取游戏摘要', () => {
      const summary = gameEngine.getGameSummary();
      
      expect(summary.gameId).toBeDefined();
      expect(summary.status).toBe(GameStatus.PLAYING);
      expect(summary.totalPlayers).toBe(3);
      expect(summary.alivePlayers).toBe(3);
      expect(summary.currentPlayer).toBe('玩家1');
    });

    it('应该正确检查游戏超时', () => {
      expect(gameEngine.isGameTimedOut()).toBe(false);
      
      // 模拟超时
      const gameState = gameEngine.getGameState();
      gameState.lastActionAt = new Date(Date.now() - GAME_CONSTANTS.GAME_TIMEOUT - 1000);
      
      expect(gameEngine.isGameTimedOut()).toBe(true);
    });
  });
});

describe('积分计算器测试', () => {
  let players: Player[];

  beforeEach(() => {
    players = [
      {
        id: 'player1',
        nickname: '玩家1',
        avatar: '🧙‍♂️',
        lifePoints: 6,
        score: 3,
        cards: [],
        secretCards: [MAGIC_CARDS_CONFIG[MagicType.STORM]],
        isConnected: true,
        isReady: true,
        position: 0
      },
      {
        id: 'player2',
        nickname: '玩家2',
        avatar: '🧙‍♀️',
        lifePoints: 0,
        score: 1,
        cards: [],
        secretCards: [],
        isConnected: true,
        isReady: true,
        position: 1
      }
    ];
  });

  it('应该正确计算各种积分奖励', () => {
    expect(ScoreCalculator.calculateCastAllSpellsScore()).toBe(3);
    expect(ScoreCalculator.calculateSurvivalScore(players)).toBe(1);
    expect(ScoreCalculator.calculateSecretCardScore(2)).toBe(2);
  });

  it('应该正确检查获胜条件', () => {
    players[0].score = 8;
    expect(ScoreCalculator.hasReachedWinScore(players[0])).toBe(true);
    expect(ScoreCalculator.hasReachedWinScore(players[1])).toBe(false);
  });

  it('应该正确生成排行榜', () => {
    const leaderboard = ScoreCalculator.getLeaderboard(players);
    
    expect(leaderboard[0].id).toBe('player1'); // 分数更高
    expect(leaderboard[1].id).toBe('player2');
  });

  it('应该正确计算最终积分', () => {
    const scoreChanges = ScoreCalculator.calculateFinalScores(players, 'cast_all_spells');
    
    expect(scoreChanges.get('player1')).toBeGreaterThan(0); // 存活玩家获得加分
  });
});

describe('游戏验证器测试', () => {
  let players: Player[];

  beforeEach(() => {
    players = [
      {
        id: 'player1',
        nickname: '玩家1',
        avatar: '🧙‍♂️',
        lifePoints: 6,
        score: 0,
        cards: [MAGIC_CARDS_CONFIG[MagicType.FIREBALL]],
        secretCards: [],
        isConnected: true,
        isReady: true,
        position: 0
      },
      {
        id: 'player2',
        nickname: '玩家2',
        avatar: '🧙‍♀️',
        lifePoints: 6,
        score: 0,
        cards: [],
        secretCards: [],
        isConnected: true,
        isReady: true,
        position: 1
      }
    ];
  });

  it('应该验证游戏初始化参数', () => {
    const result = GameValidator.validateGameInitialization(players);
    expect(result.isValid).toBe(true);
    
    // 测试无效情况
    const invalidResult = GameValidator.validateGameInitialization([players[0]]);
    expect(invalidResult.isValid).toBe(false);
    expect(invalidResult.error).toContain('游戏需要2-5名玩家');
  });

  it('应该验证施法操作', () => {
    const gameEngine = new GameEngine(players);
    const gameState = gameEngine.getGameState();
    
    const result = GameValidator.validateSpellCast(
      gameState,
      'player1',
      MagicType.FIREBALL,
      null
    );
    
    expect(result.isValid).toBe(true);
    
    // 测试无效情况
    const invalidResult = GameValidator.validateSpellCast(
      gameState,
      'player2', // 不是当前玩家
      MagicType.FIREBALL,
      null
    );
    
    expect(invalidResult.isValid).toBe(false);
    expect(invalidResult.error).toContain('不是你的回合');
  });

  it('应该验证游戏状态一致性', () => {
    const gameEngine = new GameEngine(players);
    const gameState = gameEngine.getGameState();
    
    const result = GameValidator.validateGameStateConsistency(gameState);
    expect(result.isValid).toBe(true);
    
    // 测试无效情况 - 生命值超出范围
    const player1 = gameState.players.get('player1')!;
    player1.lifePoints = 10; // 超出最大值
    
    const invalidResult = GameValidator.validateGameStateConsistency(gameState);
    expect(invalidResult.isValid).toBe(false);
    expect(invalidResult.error).toContain('生命值超出有效范围');
  });

  it('应该验证魔法目标', () => {
    const result = GameValidator.validateSpellTargets(
      players[0],
      MagicType.FIREBALL,
      players
    );
    
    expect(result.isValid).toBe(true);
    
    // 测试无效情况 - 没有下家
    const singlePlayer = [players[0]];
    const invalidResult = GameValidator.validateSpellTargets(
      players[0],
      MagicType.FIREBALL,
      singlePlayer
    );
    
    expect(invalidResult.isValid).toBe(false);
    expect(invalidResult.error).toContain('没有存活的下家');
  });

  it('应该验证分数计算', () => {
    const result = GameValidator.validateScoreCalculation(
      players[0],
      0, // 旧分数
      3, // 新分数
      'cast_all_spells'
    );
    
    expect(result.isValid).toBe(true);
    
    // 测试无效情况 - 分数变化过大
    const invalidResult = GameValidator.validateScoreCalculation(
      players[0],
      0,
      100, // 过大的分数
      'invalid'
    );
    
    expect(invalidResult.isValid).toBe(false);
    expect(invalidResult.error).toContain('分数变化过大');
  });
});