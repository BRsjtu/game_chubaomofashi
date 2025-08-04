// 《出包魔法师》游戏引擎核心

import { 
  GameState, 
  Player, 
  MagicCard, 
  GameStatus, 
  SpellResult, 
  TurnAction, 
  MagicType,
  GameSettings
} from '../types/index.js';

import { 
  GAME_CONSTANTS, 
  DEFAULT_GAME_SETTINGS, 
  getSecretCardCount 
} from '../constants/index.js';

import { 
  generateGameId,
  generateId,
  dealCards,
  isPlayerAlive,
  getAlivePlayers,
  hasPlayerCastAllSpells,
  hasWinner,
  isExpired,
  deepClone
} from '../utils/index.js';

import { SpellCaster } from '../utils/magic-system.js';

/**
 * 游戏引擎类
 * 管理完整的游戏状态和生命周期
 */
export class GameEngine {
  private gameState: GameState;
  private turnHistory: TurnAction[] = [];
  private lastSpellCast: MagicType | null = null;

  constructor(
    players: Player[], 
    gameSettings: GameSettings = DEFAULT_GAME_SETTINGS
  ) {
    this.gameState = this.initializeGame(players, gameSettings);
  }

  /**
   * 初始化游戏
   */
  private initializeGame(players: Player[], gameSettings: GameSettings): GameState {
    if (players.length < GAME_CONSTANTS.MIN_PLAYERS || players.length > GAME_CONSTANTS.MAX_PLAYERS) {
      throw new Error(`游戏需要${GAME_CONSTANTS.MIN_PLAYERS}-${GAME_CONSTANTS.MAX_PLAYERS}名玩家`);
    }

    // 重置玩家状态
    const initializedPlayers = players.map((player, index) => ({
      ...player,
      lifePoints: gameSettings.initialLifePoints,
      score: 0,
      cards: [],
      secretCards: [],
      position: index,
      isReady: true
    }));

    // 分发卡牌
    const secretCardCount = getSecretCardCount(players.length);
    const { playerCards, secretCards } = dealCards(initializedPlayers, secretCardCount);

    // 设置玩家手牌
    initializedPlayers.forEach(player => {
      const cards = playerCards.get(player.id);
      if (cards) {
        player.cards = cards;
      }
    });

    const playersMap = new Map<string, Player>();
    initializedPlayers.forEach(player => {
      playersMap.set(player.id, player);
    });

    return {
      gameId: generateGameId(),
      status: GameStatus.PLAYING,
      currentRound: 1,
      currentPlayer: initializedPlayers[0].id,
      players: playersMap,
      secretCards,
      gameSettings,
      scoreBoard: this.initializeScoreBoard(initializedPlayers),
      createdAt: new Date(),
      lastActionAt: new Date()
    };
  }

  /**
   * 初始化积分板
   */
  private initializeScoreBoard(players: Player[]) {
    const scoreBoard: any = {};
    players.forEach(player => {
      scoreBoard[player.id] = {
        score: 0,
        totalGames: 0,
        wins: 0,
        winRate: 0
      };
    });
    return scoreBoard;
  }

  /**
   * 获取游戏状态（只读）
   */
  getGameState(): Readonly<GameState> {
    return deepClone(this.gameState);
  }

  /**
   * 获取当前玩家
   */
  getCurrentPlayer(): Player | null {
    return this.gameState.players.get(this.gameState.currentPlayer) || null;
  }

  /**
   * 获取所有存活玩家
   */
  getAlivePlayers(): Player[] {
    return getAlivePlayers(Array.from(this.gameState.players.values()));
  }

  /**
   * 检查游戏是否结束
   */
  isGameFinished(): boolean {
    return this.gameState.status === GameStatus.FINISHED;
  }

  /**
   * 尝试施放魔法
   */
  attemptCastSpell(playerId: string, spellType: MagicType): SpellResult {
    // 验证游戏状态
    if (this.gameState.status !== GameStatus.PLAYING) {
      throw new Error('游戏未在进行中');
    }

    // 验证是否是当前玩家的回合
    if (this.gameState.currentPlayer !== playerId) {
      throw new Error('不是你的回合');
    }

    const player = this.gameState.players.get(playerId);
    if (!player) {
      throw new Error('玩家不存在');
    }

    // 验证玩家是否存活
    if (!isPlayerAlive(player)) {
      throw new Error('死亡玩家无法施放魔法');
    }

    // 执行魔法施放
    const allPlayers = Array.from(this.gameState.players.values());
    const result = SpellCaster.attemptCastSpell(
      player,
      spellType,
      allPlayers,
      this.gameState.secretCards
    );

    // 记录行动
    const action: TurnAction = {
      id: generateId(),
      playerId,
      type: 'cast_spell',
      spellType,
      result,
      timestamp: new Date()
    };
    this.turnHistory.push(action);

    // 更新游戏状态
    this.updateGameStateAfterAction(result, spellType);

    return result;
  }

  /**
   * 结束当前玩家回合
   */
  endTurn(playerId: string): void {
    // 验证是否是当前玩家的回合
    if (this.gameState.currentPlayer !== playerId) {
      throw new Error('不是你的回合');
    }

    // 记录结束回合行动
    const action: TurnAction = {
      id: generateId(),
      playerId,
      type: 'end_turn',
      timestamp: new Date()
    };
    this.turnHistory.push(action);

    // 重置连续施法状态
    this.lastSpellCast = null;

    // 切换到下一个玩家
    this.advanceToNextPlayer();

    // 更新最后行动时间
    this.gameState.lastActionAt = new Date();
  }

  /**
   * 在行动后更新游戏状态
   */
  private updateGameStateAfterAction(result: SpellResult, spellType: MagicType): void {
    // 更新最后施放的魔法
    if (result.success) {
      this.lastSpellCast = spellType;
    }

    // 检查游戏结束条件
    this.checkGameEndConditions();

    // 更新最后行动时间
    this.gameState.lastActionAt = new Date();
  }

  /**
   * 检查游戏结束条件
   */
  private checkGameEndConditions(): void {
    const alivePlayers = this.getAlivePlayers();
    const currentPlayer = this.getCurrentPlayer();

    if (!currentPlayer || !isPlayerAlive(currentPlayer)) {
      // 当前玩家死亡，结束回合并检查游戏是否结束
      this.handlePlayerDeath(currentPlayer?.id || '');
      return;
    }

    // 检查是否有玩家施放完所有魔法
    if (hasPlayerCastAllSpells(currentPlayer)) {
      this.handlePlayerCastAllSpells(currentPlayer);
      return;
    }

    // 检查是否有玩家达到获胜分数
    const winner = hasWinner(Array.from(this.gameState.players.values()));
    if (winner) {
      this.endGame(winner.id, 'score_victory');
      return;
    }

    // 检查是否只剩一个存活玩家
    if (alivePlayers.length <= 1) {
      if (alivePlayers.length === 1) {
        this.endGame(alivePlayers[0].id, 'last_survivor');
      } else {
        this.endGame('', 'all_dead');
      }
      return;
    }
  }

  /**
   * 处理玩家死亡
   */
  private handlePlayerDeath(playerId: string): void {
    const alivePlayers = this.getAlivePlayers();
    
    if (alivePlayers.length <= 1) {
      // 游戏结束
      if (alivePlayers.length === 1) {
        this.endGame(alivePlayers[0].id, 'last_survivor');
      } else {
        this.endGame('', 'all_dead');
      }
    } else {
      // 给存活玩家加分
      alivePlayers.forEach(player => {
        this.addScore(player.id, GAME_CONSTANTS.SCORE_SURVIVE);
      });
      
      // 切换到下一个存活玩家
      this.advanceToNextPlayer();
    }
  }

  /**
   * 处理玩家施放完所有魔法
   */
  private handlePlayerCastAllSpells(player: Player): void {
    // 给玩家加分
    this.addScore(player.id, GAME_CONSTANTS.SCORE_CAST_ALL_SPELLS);
    
    // 检查是否达到获胜分数
    if (player.score >= GAME_CONSTANTS.WIN_SCORE) {
      this.endGame(player.id, 'cast_all_spells');
    } else {
      // 继续游戏，切换到下一个玩家
      this.advanceToNextPlayer();
    }
  }

  /**
   * 切换到下一个存活玩家
   */
  private advanceToNextPlayer(): void {
    const alivePlayers = this.getAlivePlayers().sort((a, b) => a.position - b.position);
    
    if (alivePlayers.length === 0) {
      this.endGame('', 'all_dead');
      return;
    }

    const currentPlayerIndex = alivePlayers.findIndex(p => p.id === this.gameState.currentPlayer);
    const nextIndex = (currentPlayerIndex + 1) % alivePlayers.length;
    
    this.gameState.currentPlayer = alivePlayers[nextIndex].id;
    
    // 如果回到第一个玩家，增加轮次
    if (nextIndex === 0) {
      this.gameState.currentRound++;
    }
  }

  /**
   * 给玩家加分
   */
  private addScore(playerId: string, points: number): void {
    const player = this.gameState.players.get(playerId);
    if (player) {
      player.score += points;
      
      // 更新积分板
      if (this.gameState.scoreBoard[playerId]) {
        this.gameState.scoreBoard[playerId].score = player.score;
      }
    }
  }

  /**
   * 结束游戏
   */
  private endGame(winnerId: string, reason: string): void {
    this.gameState.status = GameStatus.FINISHED;
    
    // 计算最终分数（包括秘密牌加分）
    this.calculateFinalScores();
    
    // 更新积分板统计
    this.updateScoreBoardStatistics(winnerId);
  }

  /**
   * 计算最终分数
   */
  private calculateFinalScores(): void {
    const alivePlayers = this.getAlivePlayers();
    
    alivePlayers.forEach(player => {
      // 猫头鹰秘密牌加分
      const secretCardBonus = player.secretCards.length * GAME_CONSTANTS.SCORE_SECRET_CARD;
      this.addScore(player.id, secretCardBonus);
    });
  }

  /**
   * 更新积分板统计
   */
  private updateScoreBoardStatistics(winnerId: string): void {
    Array.from(this.gameState.players.values()).forEach(player => {
      const stats = this.gameState.scoreBoard[player.id];
      if (stats) {
        stats.totalGames++;
        
        if (player.id === winnerId) {
          stats.wins++;
        }
        
        stats.winRate = stats.totalGames > 0 ? stats.wins / stats.totalGames : 0;
      }
    });
  }

  /**
   * 检查游戏是否超时
   */
  isGameTimedOut(): boolean {
    return isExpired(this.gameState.lastActionAt, GAME_CONSTANTS.GAME_TIMEOUT);
  }

  /**
   * 强制结束游戏（超时或其他原因）
   */
  forceEndGame(reason: string = 'timeout'): void {
    if (this.gameState.status === GameStatus.PLAYING) {
      this.gameState.status = GameStatus.FINISHED;
      
      // 如果是超时，给存活玩家平分积分
      if (reason === 'timeout') {
        const alivePlayers = this.getAlivePlayers();
        alivePlayers.forEach(player => {
          this.addScore(player.id, GAME_CONSTANTS.SCORE_SURVIVE);
        });
      }
    }
  }

  /**
   * 获取游戏历史记录
   */
  getTurnHistory(): TurnAction[] {
    return [...this.turnHistory];
  }

  /**
   * 获取玩家统计信息
   */
  getPlayerStats(playerId: string) {
    const player = this.gameState.players.get(playerId);
    const stats = this.gameState.scoreBoard[playerId];
    
    return {
      player: player ? { ...player } : null,
      stats: stats ? { ...stats } : null,
      cardsRemaining: player?.cards.length || 0,
      secretCardsCount: player?.secretCards.length || 0,
      isAlive: player ? isPlayerAlive(player) : false,
      isCurrentPlayer: playerId === this.gameState.currentPlayer
    };
  }

  /**
   * 获取游戏摘要
   */
  getGameSummary() {
    const alivePlayers = this.getAlivePlayers();
    const totalPlayers = this.gameState.players.size;
    const winner = hasWinner(Array.from(this.gameState.players.values()));
    
    return {
      gameId: this.gameState.gameId,
      status: this.gameState.status,
      currentRound: this.gameState.currentRound,
      totalPlayers,
      alivePlayers: alivePlayers.length,
      currentPlayer: this.getCurrentPlayer()?.nickname || '',
      winner: winner?.nickname || null,
      duration: Date.now() - this.gameState.createdAt.getTime(),
      isTimedOut: this.isGameTimedOut()
    };
  }
}