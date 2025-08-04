// 《出包魔法师》工具函数测试

import { describe, it, expect, beforeEach } from 'vitest';
import {
  generateId,
  createFullDeck,
  shuffleDeck,
  dealCards,
  rollDice,
  playerHasSpell,
  removeSpellFromPlayer,
  getPreviousPlayer,
  getNextPlayer,
  getAdjacentPlayers,
  isPlayerDead,
  isPlayerAlive,
  getAlivePlayers,
  hasPlayerCastAllSpells,
  clampLifePoints,
  getScoreToWin,
  hasWinner,
  getLeaderboard,
  isValidNickname,
  isValidRoomName,
  isValidChatMessage
} from '../index.js';
import { MagicType, Player } from '../../types/index.js';
import { GAME_CONSTANTS, MAGIC_CARDS_CONFIG } from '../../constants/index.js';

describe('工具函数测试', () => {
  describe('ID生成函数', () => {
    it('应该生成唯一的ID', () => {
      const id1 = generateId();
      const id2 = generateId();
      
      expect(id1).toBeDefined();
      expect(id2).toBeDefined();
      expect(id1).not.toBe(id2);
      expect(typeof id1).toBe('string');
      expect(id1.length).toBeGreaterThan(0);
    });
  });

  describe('卡牌系统', () => {
    it('应该创建完整的卡牌池', () => {
      const deck = createFullDeck();
      
      expect(deck).toBeDefined();
      expect(deck.length).toBe(36); // 总共36张卡牌
      
      // 验证每种魔法的数量
      Object.values(MAGIC_CARDS_CONFIG).forEach(config => {
        const cardsOfType = deck.filter(card => card.type === config.type);
        expect(cardsOfType.length).toBe(config.count);
      });
    });

    it('应该正确洗牌', () => {
      const originalDeck = createFullDeck();
      const shuffledDeck = shuffleDeck(originalDeck);
      
      expect(shuffledDeck.length).toBe(originalDeck.length);
      expect(shuffledDeck).not.toBe(originalDeck); // 不是同一个数组引用
      
      // 验证包含相同的卡牌
      originalDeck.forEach(card => {
        expect(shuffledDeck.some(shuffled => shuffled.id === card.id)).toBe(true);
      });
    });

    it('应该正确分发卡牌', () => {
      const players: Player[] = [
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
        }
      ];

      const { playerCards, secretCards } = dealCards(players, 12);
      
      expect(playerCards.size).toBe(2);
      expect(playerCards.get('player1')?.length).toBe(5);
      expect(playerCards.get('player2')?.length).toBe(5);
      expect(secretCards.length).toBe(12);
    });
  });

  describe('骰子系统', () => {
    it('应该返回1-3之间的随机数', () => {
      for (let i = 0; i < 100; i++) {
        const result = rollDice();
        expect(result).toBeGreaterThanOrEqual(1);
        expect(result).toBeLessThanOrEqual(3);
        expect(Number.isInteger(result)).toBe(true);
      }
    });
  });

  describe('玩家魔法检查', () => {
    let player: Player;

    beforeEach(() => {
      player = {
        id: 'player1',
        nickname: '测试玩家',
        avatar: '🧙‍♂️',
        lifePoints: 6,
        score: 0,
        cards: [
          MAGIC_CARDS_CONFIG[MagicType.FIREBALL],
          MAGIC_CARDS_CONFIG[MagicType.POTION]
        ],
        secretCards: [],
        isConnected: true,
        isReady: true,
        position: 0
      };
    });

    it('应该正确检查玩家是否拥有魔法', () => {
      expect(playerHasSpell(player, MagicType.FIREBALL)).toBe(true);
      expect(playerHasSpell(player, MagicType.POTION)).toBe(true);
      expect(playerHasSpell(player, MagicType.DRAGON)).toBe(false);
    });

    it('应该正确移除玩家的魔法卡牌', () => {
      const initialCardCount = player.cards.length;
      const removedCard = removeSpellFromPlayer(player, MagicType.FIREBALL);
      
      expect(removedCard).toBeDefined();
      expect(removedCard?.type).toBe(MagicType.FIREBALL);
      expect(player.cards.length).toBe(initialCardCount - 1);
      expect(playerHasSpell(player, MagicType.FIREBALL)).toBe(false);
    });

    it('移除不存在的魔法应该返回null', () => {
      const removedCard = removeSpellFromPlayer(player, MagicType.DRAGON);
      expect(removedCard).toBeNull();
    });
  });

  describe('玩家位置系统', () => {
    let players: Player[];

    beforeEach(() => {
      players = [
        { id: 'p1', nickname: '玩家1', avatar: '🧙‍♂️', lifePoints: 6, score: 0, cards: [], secretCards: [], isConnected: true, isReady: true, position: 0 },
        { id: 'p2', nickname: '玩家2', avatar: '🧙‍♀️', lifePoints: 6, score: 0, cards: [], secretCards: [], isConnected: true, isReady: true, position: 1 },
        { id: 'p3', nickname: '玩家3', avatar: '🎭', lifePoints: 6, score: 0, cards: [], secretCards: [], isConnected: true, isReady: true, position: 2 }
      ];
    });

    it('应该正确获取上家', () => {
      const previous1 = getPreviousPlayer(players, players[0]);
      const previous2 = getPreviousPlayer(players, players[1]);
      const previous3 = getPreviousPlayer(players, players[2]);

      expect(previous1?.id).toBe('p3'); // 第一个玩家的上家是最后一个
      expect(previous2?.id).toBe('p1');
      expect(previous3?.id).toBe('p2');
    });

    it('应该正确获取下家', () => {
      const next1 = getNextPlayer(players, players[0]);
      const next2 = getNextPlayer(players, players[1]);
      const next3 = getNextPlayer(players, players[2]);

      expect(next1?.id).toBe('p2');
      expect(next2?.id).toBe('p3');
      expect(next3?.id).toBe('p1'); // 最后一个玩家的下家是第一个
    });

    it('应该正确获取相邻玩家', () => {
      const adjacent1 = getAdjacentPlayers(players, players[0]);
      const adjacent2 = getAdjacentPlayers(players, players[1]);

      expect(adjacent1.length).toBe(2);
      expect(adjacent1.some(p => p.id === 'p3')).toBe(true); // 上家
      expect(adjacent1.some(p => p.id === 'p2')).toBe(true); // 下家

      expect(adjacent2.length).toBe(2);
      expect(adjacent2.some(p => p.id === 'p1')).toBe(true); // 上家
      expect(adjacent2.some(p => p.id === 'p3')).toBe(true); // 下家
    });
  });

  describe('玩家状态检查', () => {
    it('应该正确检查玩家死亡状态', () => {
      const alivePlayer: Player = {
        id: 'alive',
        nickname: '存活玩家',
        avatar: '🧙‍♂️',
        lifePoints: 3,
        score: 0,
        cards: [],
        secretCards: [],
        isConnected: true,
        isReady: true,
        position: 0
      };

      const deadPlayer: Player = {
        ...alivePlayer,
        id: 'dead',
        nickname: '死亡玩家',
        lifePoints: 0
      };

      expect(isPlayerAlive(alivePlayer)).toBe(true);
      expect(isPlayerDead(alivePlayer)).toBe(false);
      
      expect(isPlayerAlive(deadPlayer)).toBe(false);
      expect(isPlayerDead(deadPlayer)).toBe(true);
    });

    it('应该正确过滤存活玩家', () => {
      const players: Player[] = [
        { id: 'p1', nickname: '玩家1', avatar: '🧙‍♂️', lifePoints: 3, score: 0, cards: [], secretCards: [], isConnected: true, isReady: true, position: 0 },
        { id: 'p2', nickname: '玩家2', avatar: '🧙‍♀️', lifePoints: 0, score: 0, cards: [], secretCards: [], isConnected: true, isReady: true, position: 1 },
        { id: 'p3', nickname: '玩家3', avatar: '🎭', lifePoints: 1, score: 0, cards: [], secretCards: [], isConnected: true, isReady: true, position: 2 }
      ];

      const alivePlayers = getAlivePlayers(players);
      expect(alivePlayers.length).toBe(2);
      expect(alivePlayers.some(p => p.id === 'p1')).toBe(true);
      expect(alivePlayers.some(p => p.id === 'p3')).toBe(true);
      expect(alivePlayers.some(p => p.id === 'p2')).toBe(false);
    });

    it('应该正确检查玩家是否施放完所有魔法', () => {
      const playerWithCards: Player = {
        id: 'with-cards',
        nickname: '有卡玩家',
        avatar: '🧙‍♂️',
        lifePoints: 6,
        score: 0,
        cards: [MAGIC_CARDS_CONFIG[MagicType.FIREBALL]],
        secretCards: [],
        isConnected: true,
        isReady: true,
        position: 0
      };

      const playerWithoutCards: Player = {
        ...playerWithCards,
        id: 'without-cards',
        nickname: '无卡玩家',
        cards: []
      };

      expect(hasPlayerCastAllSpells(playerWithCards)).toBe(false);
      expect(hasPlayerCastAllSpells(playerWithoutCards)).toBe(true);
    });
  });

  describe('游戏逻辑', () => {
    it('应该正确限制生命值范围', () => {
      expect(clampLifePoints(-1)).toBe(0);
      expect(clampLifePoints(0)).toBe(0);
      expect(clampLifePoints(3)).toBe(3);
      expect(clampLifePoints(6)).toBe(6);
      expect(clampLifePoints(10)).toBe(6);
    });

    it('应该正确计算距离获胜所需分数', () => {
      expect(getScoreToWin(0)).toBe(8);
      expect(getScoreToWin(3)).toBe(5);
      expect(getScoreToWin(8)).toBe(0);
      expect(getScoreToWin(10)).toBe(0);
    });

    it('应该正确检查获胜者', () => {
      const players: Player[] = [
        { id: 'p1', nickname: '玩家1', avatar: '🧙‍♂️', lifePoints: 6, score: 5, cards: [], secretCards: [], isConnected: true, isReady: true, position: 0 },
        { id: 'p2', nickname: '玩家2', avatar: '🧙‍♀️', lifePoints: 6, score: 8, cards: [], secretCards: [], isConnected: true, isReady: true, position: 1 },
        { id: 'p3', nickname: '玩家3', avatar: '🎭', lifePoints: 6, score: 3, cards: [], secretCards: [], isConnected: true, isReady: true, position: 2 }
      ];

      const winner = hasWinner(players);
      expect(winner).toBeDefined();
      expect(winner?.id).toBe('p2');
    });

    it('应该正确生成排行榜', () => {
      const players: Player[] = [
        { id: 'p1', nickname: '玩家1', avatar: '🧙‍♂️', lifePoints: 3, score: 5, cards: [MAGIC_CARDS_CONFIG[MagicType.FIREBALL]], secretCards: [], isConnected: true, isReady: true, position: 0 },
        { id: 'p2', nickname: '玩家2', avatar: '🧙‍♀️', lifePoints: 6, score: 8, cards: [], secretCards: [], isConnected: true, isReady: true, position: 1 },
        { id: 'p3', nickname: '玩家3', avatar: '🎭', lifePoints: 1, score: 5, cards: [], secretCards: [], isConnected: true, isReady: true, position: 2 }
      ];

      const leaderboard = getLeaderboard(players);
      
      expect(leaderboard[0].id).toBe('p2'); // 最高分
      expect(leaderboard[1].id).toBe('p1'); // 同分但生命值更高
      expect(leaderboard[2].id).toBe('p3'); // 同分但生命值更低
    });
  });

  describe('输入验证', () => {
    it('应该正确验证昵称', () => {
      expect(isValidNickname('张三')).toBe(true);
      expect(isValidNickname('Player123')).toBe(true);
      expect(isValidNickname('玩家_01')).toBe(true);
      
      expect(isValidNickname('')).toBe(false);
      expect(isValidNickname('a')).toBe(false); // 太短
      expect(isValidNickname('a'.repeat(21))).toBe(false); // 太长
      expect(isValidNickname('test@email')).toBe(false); // 包含特殊字符
    });

    it('应该正确验证房间名', () => {
      expect(isValidRoomName('游戏房间')).toBe(true);
      expect(isValidRoomName('Game Room 123')).toBe(true);
      
      expect(isValidRoomName('')).toBe(false);
      expect(isValidRoomName('a'.repeat(51))).toBe(false); // 太长
    });

    it('应该正确验证聊天消息', () => {
      expect(isValidChatMessage('你好')).toBe(true);
      expect(isValidChatMessage('Hello world!')).toBe(true);
      
      expect(isValidChatMessage('')).toBe(false);
      expect(isValidChatMessage('a'.repeat(201))).toBe(false); // 太长
    });
  });
});