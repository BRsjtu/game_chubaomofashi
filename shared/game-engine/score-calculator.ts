// 《出包魔法师》积分计算器

import { Player, ScoreBoard, GameStatistics } from '../types/index.js';
import { GAME_CONSTANTS } from '../constants/index.js';
import { isPlayerAlive } from '../utils/index.js';

/**
 * 积分计算器类
 * 管理游戏积分系统和统计
 */
export class ScoreCalculator {
  /**
   * 计算击败玩家的积分奖励
   */
  static calculateDefeatPlayerScore(defeatedPlayer: Player, defeater: Player): number {
    if (!isPlayerAlive(defeater) || isPlayerAlive(defeatedPlayer)) {
      return 0;
    }
    
    return GAME_CONSTANTS.SCORE_DEFEAT_PLAYER;
  }

  /**
   * 计算存活玩家的积分奖励
   */
  static calculateSurvivalScore(alivePlayers: Player[]): number {
    return GAME_CONSTANTS.SCORE_SURVIVE;
  }

  /**
   * 计算施放完所有魔法的积分奖励
   */
  static calculateCastAllSpellsScore(): number {
    return GAME_CONSTANTS.SCORE_CAST_ALL_SPELLS;
  }

  /**
   * 计算秘密牌积分奖励
   */
  static calculateSecretCardScore(secretCardCount: number): number {
    return secretCardCount * GAME_CONSTANTS.SCORE_SECRET_CARD;
  }

  /**
   * 检查玩家是否达到获胜分数
   */
  static hasReachedWinScore(player: Player): boolean {
    return player.score >= GAME_CONSTANTS.WIN_SCORE;
  }

  /**
   * 计算距离获胜还需要的分数
   */
  static getScoreToWin(currentScore: number): number {
    return Math.max(0, GAME_CONSTANTS.WIN_SCORE - currentScore);
  }

  /**
   * 更新玩家积分
   */
  static updatePlayerScore(player: Player, points: number): void {
    player.score = Math.max(0, player.score + points);
  }

  /**
   * 获取排行榜
   */
  static getLeaderboard(players: Player[]): Player[] {
    return [...players].sort((a, b) => {
      // 按分数降序排列
      if (a.score !== b.score) {
        return b.score - a.score;
      }
      
      // 分数相同时，按生命值降序排列
      if (a.lifePoints !== b.lifePoints) {
        return b.lifePoints - a.lifePoints;
      }
      
      // 都相同时，按剩余卡牌数升序排列（卡牌少的排前面）
      return a.cards.length - b.cards.length;
    });
  }

  /**
   * 计算游戏结束时的最终积分分配
   */
  static calculateFinalScores(
    players: Player[],
    gameEndReason: 'cast_all_spells' | 'defeat_all' | 'score_victory' | 'timeout'
  ): Map<string, number> {
    const scoreChanges = new Map<string, number>();
    const alivePlayers = players.filter(isPlayerAlive);
    
    switch (gameEndReason) {
      case 'cast_all_spells':
        // 施放完所有魔法的玩家已经在游戏过程中获得了分数
        // 这里只需要给存活玩家加分
        alivePlayers.forEach(player => {
          if (player.cards.length === 0) {
            // 施放完所有魔法的玩家已经获得了基础分数
            const secretCardBonus = this.calculateSecretCardScore(player.secretCards.length);
            scoreChanges.set(player.id, secretCardBonus);
          } else {
            // 其他存活玩家获得存活分数
            const survivalScore = this.calculateSurvivalScore(alivePlayers);
            const secretCardBonus = this.calculateSecretCardScore(player.secretCards.length);
            scoreChanges.set(player.id, survivalScore + secretCardBonus);
          }
        });
        break;
        
      case 'defeat_all':
        // 击败所有其他玩家
        if (alivePlayers.length === 1) {
          const winner = alivePlayers[0];
          const defeatScore = this.calculateDefeatPlayerScore(players[0], winner); // 简化处理
          const secretCardBonus = this.calculateSecretCardScore(winner.secretCards.length);
          scoreChanges.set(winner.id, defeatScore + secretCardBonus);
        }
        break;
        
      case 'score_victory':
        // 达到获胜分数，只给秘密牌加分
        alivePlayers.forEach(player => {
          const secretCardBonus = this.calculateSecretCardScore(player.secretCards.length);
          if (secretCardBonus > 0) {
            scoreChanges.set(player.id, secretCardBonus);
          }
        });
        break;
        
      case 'timeout':
        // 超时结束，给所有存活玩家平分
        alivePlayers.forEach(player => {
          const survivalScore = this.calculateSurvivalScore(alivePlayers);
          const secretCardBonus = this.calculateSecretCardScore(player.secretCards.length);
          scoreChanges.set(player.id, survivalScore + secretCardBonus);
        });
        break;
    }
    
    return scoreChanges;
  }

  /**
   * 更新积分板统计信息
   */
  static updateScoreBoardStats(
    scoreBoard: ScoreBoard,
    players: Player[],
    winnerId: string | null
  ): void {
    players.forEach(player => {
      const stats = scoreBoard[player.id];
      if (stats) {
        stats.score = player.score;
        stats.totalGames++;
        
        if (player.id === winnerId) {
          stats.wins++;
        }
        
        stats.winRate = stats.totalGames > 0 ? stats.wins / stats.totalGames : 0;
      }
    });
  }

  /**
   * 计算玩家的游戏统计信息
   */
  static calculatePlayerStatistics(
    scoreBoard: ScoreBoard,
    playerId: string,
    gameDurations: number[] = []
  ): GameStatistics {
    const stats = scoreBoard[playerId];
    
    if (!stats) {
      return {
        totalGames: 0,
        totalWins: 0,
        winRate: 0,
        averageScore: 0,
        averageGameDuration: 0
      };
    }
    
    const averageGameDuration = gameDurations.length > 0 
      ? gameDurations.reduce((sum, duration) => sum + duration, 0) / gameDurations.length
      : 0;
    
    return {
      totalGames: stats.totalGames,
      totalWins: stats.wins,
      winRate: stats.winRate,
      averageScore: stats.totalGames > 0 ? stats.score / stats.totalGames : 0,
      averageGameDuration
    };
  }

  /**
   * 检查积分变化的合理性
   */
  static validateScoreChange(
    player: Player,
    scoreChange: number,
    reason: string
  ): boolean {
    // 检查积分变化是否在合理范围内
    const maxSingleScore = Math.max(
      GAME_CONSTANTS.SCORE_CAST_ALL_SPELLS,
      GAME_CONSTANTS.SCORE_DEFEAT_PLAYER,
      GAME_CONSTANTS.SCORE_SURVIVE
    );
    
    if (Math.abs(scoreChange) > maxSingleScore + 10) { // 10为秘密牌最大可能加分
      return false;
    }
    
    // 检查最终分数是否合理
    const finalScore = player.score + scoreChange;
    if (finalScore < 0 || finalScore > GAME_CONSTANTS.WIN_SCORE + 20) {
      return false;
    }
    
    return true;
  }

  /**
   * 获取积分变化的描述信息
   */
  static getScoreChangeDescription(
    scoreChange: number,
    reason: string,
    additionalInfo?: any
  ): string {
    if (scoreChange === 0) {
      return '无积分变化';
    }
    
    const sign = scoreChange > 0 ? '+' : '';
    const base = `${sign}${scoreChange}分`;
    
    switch (reason) {
      case 'cast_all_spells':
        return `${base} (施放完所有魔法)`;
      case 'defeat_player':
        return `${base} (击败玩家)`;
      case 'survive':
        return `${base} (存活奖励)`;
      case 'secret_card':
        const cardCount = additionalInfo?.secretCardCount || 0;
        return `${base} (秘密牌x${cardCount})`;
      case 'timeout':
        return `${base} (超时平分)`;
      default:
        return `${base} (${reason})`;
    }
  }

  /**
   * 计算理论最高分数
   */
  static calculateTheoreticalMaxScore(): number {
    // 理论最高分 = 施放完所有魔法 + 最大可能的秘密牌数
    const maxSecretCards = Math.max(...Object.values(GAME_CONSTANTS.SECRET_CARDS_CONFIG));
    return GAME_CONSTANTS.SCORE_CAST_ALL_SPELLS + 
           this.calculateSecretCardScore(maxSecretCards);
  }

  /**
   * 分析积分分布
   */
  static analyzeScoreDistribution(players: Player[]): {
    highest: number;
    lowest: number;
    average: number;
    median: number;
    spread: number;
  } {
    const scores = players.map(p => p.score).sort((a, b) => a - b);
    
    if (scores.length === 0) {
      return { highest: 0, lowest: 0, average: 0, median: 0, spread: 0 };
    }
    
    const highest = scores[scores.length - 1];
    const lowest = scores[0];
    const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const median = scores.length % 2 === 0 
      ? (scores[scores.length / 2 - 1] + scores[scores.length / 2]) / 2
      : scores[Math.floor(scores.length / 2)];
    const spread = highest - lowest;
    
    return { highest, lowest, average, median, spread };
  }
}