// 《出包魔法师》魔法系统测试

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SpellCaster, canCastSpellAfter, getAvailableSpells, getSpellDescription } from '../magic-system.js';
import { MagicType, Player, MagicCard } from '../../types/index.js';
import { MAGIC_CARDS_CONFIG } from '../../constants/index.js';
import * as utils from '../index.js';

// Mock rollDice 函数以便测试
vi.mock('../index.js', async () => {
  const actual = await vi.importActual('../index.js');
  return {
    ...actual,
    rollDice: vi.fn(() => 2) // 固定返回2用于测试
  };
});

describe('魔法系统测试', () => {
  let players: Player[];
  let secretCards: MagicCard[];

  beforeEach(() => {
    // 重置mock
    vi.clearAllMocks();
    
    players = [
      {
        id: 'player1',
        nickname: '玩家1',
        avatar: '🧙‍♂️',
        lifePoints: 6,
        score: 0,
        cards: [
          { ...MAGIC_CARDS_CONFIG[MagicType.FIREBALL], id: 'fire1' },
          { ...MAGIC_CARDS_CONFIG[MagicType.POTION], id: 'potion1' },
          { ...MAGIC_CARDS_CONFIG[MagicType.DRAGON], id: 'dragon1' }
        ],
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
        cards: [
          { ...MAGIC_CARDS_CONFIG[MagicType.BLIZZARD], id: 'blizzard1' },
          { ...MAGIC_CARDS_CONFIG[MagicType.GHOST], id: 'ghost1' }
        ],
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
        cards: [
          { ...MAGIC_CARDS_CONFIG[MagicType.DREAM], id: 'dream1' },
          { ...MAGIC_CARDS_CONFIG[MagicType.OWL], id: 'owl1' }
        ],
        secretCards: [],
        isConnected: true,
        isReady: true,
        position: 2
      }
    ];

    secretCards = [
      { ...MAGIC_CARDS_CONFIG[MagicType.STORM], id: 'secret1' },
      { ...MAGIC_CARDS_CONFIG[MagicType.FIREBALL], id: 'secret2' }
    ];
  });

  describe('SpellCaster.castSpell', () => {
    it('应该成功施放火球术', () => {
      const caster = players[0];
      const initialCards = caster.cards.length;
      
      const result = SpellCaster.castSpell(caster, MagicType.FIREBALL, players, secretCards);
      
      expect(result.success).toBe(true);
      expect(result.caster).toBe('player1');
      expect(result.spell).toBe(MagicType.FIREBALL);
      expect(result.targets).toContain('player2'); // 下家
      expect(result.damage).toBe(1);
      expect(caster.cards.length).toBe(initialCards - 1); // 卡牌被移除
      expect(players[1].lifePoints).toBe(5); // 下家受到伤害
    });

    it('应该成功施放古代巨龙', () => {
      const caster = players[0];
      
      const result = SpellCaster.castSpell(caster, MagicType.DRAGON, players, secretCards);
      
      expect(result.success).toBe(true);
      expect(result.damage).toBe(2); // mock返回2
      expect(result.targets).toEqual(['player2', 'player3']); // 其他所有玩家
      expect(players[1].lifePoints).toBe(4); // 玩家2受到伤害
      expect(players[2].lifePoints).toBe(4); // 玩家3受到伤害
    });

    it('应该成功施放黑暗幽灵', () => {
      const caster = players[1];
      const initialLife = caster.lifePoints;
      
      const result = SpellCaster.castSpell(caster, MagicType.GHOST, players, secretCards);
      
      expect(result.success).toBe(true);
      expect(result.targets).toContain('player1');
      expect(result.targets).toContain('player3');
      expect(result.targets).toContain('player2'); // 自己也在targets中（恢复生命值）
      expect(players[0].lifePoints).toBe(5); // 其他玩家受到伤害
      expect(players[2].lifePoints).toBe(5);
      expect(caster.lifePoints).toBe(initialLife); // 实际上应该+1，但被clamp到6
    });

    it('应该成功施放甜蜜的梦', () => {
      const caster = players[2];
      caster.lifePoints = 3; // 设置较低生命值以便观察治疗效果
      
      const result = SpellCaster.castSpell(caster, MagicType.DREAM, players, secretCards);
      
      expect(result.success).toBe(true);
      expect(result.targets).toEqual(['player3']);
      expect(result.damage).toBe(-2); // 负数表示治疗，mock返回2
      expect(caster.lifePoints).toBe(5); // 3 + 2 = 5
    });

    it('应该成功施放猫头鹰', () => {
      const caster = players[2];
      const initialSecretCards = secretCards.length;
      const initialPlayerSecretCards = caster.secretCards.length;
      
      const result = SpellCaster.castSpell(caster, MagicType.OWL, players, secretCards);
      
      expect(result.success).toBe(true);
      expect(result.targets).toEqual(['player3']);
      expect(secretCards.length).toBe(initialSecretCards - 1); // 秘密牌减少
      expect(caster.secretCards.length).toBe(initialPlayerSecretCards + 1); // 玩家获得秘密牌
    });

    it('应该成功施放魔法药水', () => {
      const caster = players[0];
      caster.lifePoints = 4;
      
      const result = SpellCaster.castSpell(caster, MagicType.POTION, players, secretCards);
      
      expect(result.success).toBe(true);
      expect(result.targets).toEqual(['player1']);
      expect(result.damage).toBe(-1); // 治疗1点
      expect(caster.lifePoints).toBe(5);
    });

    it('玩家没有魔法卡牌时应该失败', () => {
      const caster = players[0];
      
      const result = SpellCaster.castSpell(caster, MagicType.BLIZZARD, players, secretCards);
      
      expect(result.success).toBe(false);
      expect(result.message).toContain('没有这张魔法卡牌');
    });

    it('死亡玩家施法应该失败', () => {
      const caster = players[0];
      caster.lifePoints = 0;
      
      const result = SpellCaster.castSpell(caster, MagicType.FIREBALL, players, secretCards);
      
      expect(result.success).toBe(false);
      expect(result.message).toContain('死亡玩家无法施放魔法');
    });
  });

  describe('SpellCaster.attemptCastSpell', () => {
    it('玩家拥有魔法时应该成功', () => {
      const caster = players[0];
      
      const result = SpellCaster.attemptCastSpell(caster, MagicType.FIREBALL, players, secretCards);
      
      expect(result.success).toBe(true);
    });

    it('玩家没有魔法时应该失败并扣除生命值', () => {
      const caster = players[0];
      const initialLife = caster.lifePoints;
      
      const result = SpellCaster.attemptCastSpell(caster, MagicType.BLIZZARD, players, secretCards);
      
      expect(result.success).toBe(false);
      expect(result.damage).toBe(1); // 普通魔法施法失败扣1点
      expect(caster.lifePoints).toBe(initialLife - 1);
    });

    it('古代巨龙施法失败应该扣除随机生命值', () => {
      const caster = players[1]; // 玩家2没有龙卡
      const initialLife = caster.lifePoints;
      
      const result = SpellCaster.attemptCastSpell(caster, MagicType.DRAGON, players, secretCards);
      
      expect(result.success).toBe(false);
      expect(result.damage).toBe(2); // mock返回2
      expect(caster.lifePoints).toBe(initialLife - 2);
    });
  });

  describe('连续施法限制', () => {
    it('应该允许第一次施法', () => {
      const caster = players[0];
      const available = getAvailableSpells(caster, null);
      
      expect(available.length).toBe(3); // 玩家拥有3张卡牌
      expect(available).toContain(MagicType.FIREBALL);
      expect(available).toContain(MagicType.POTION);
      expect(available).toContain(MagicType.DRAGON);
    });

    it('应该限制连续施法的稀有度', () => {
      const caster = players[0];
      
      // 第一次施放龙魔法后，不能再施放更稀有的魔法
      const available = getAvailableSpells(caster, MagicType.DRAGON);
      
      // 应该包含所有稀有度不高于龙的魔法
      expect(available).toContain(MagicType.FIREBALL);
      expect(available).toContain(MagicType.POTION);
    });
  });

  describe('魔法描述', () => {
    it('应该返回正确的魔法描述', () => {
      const descriptions = [
        { spell: MagicType.DRAGON, expected: '对其他所有玩家造成1-3点随机伤害' },
        { spell: MagicType.GHOST, expected: '对其他所有玩家造成1点伤害，自己恢复1点生命值' },
        { spell: MagicType.DREAM, expected: '自己恢复1-3点随机生命值' },
        { spell: MagicType.OWL, expected: '查看并获取一张秘密牌，若本轮存活，每张秘密牌额外+1分' },
        { spell: MagicType.STORM, expected: '对上家和下家各造成1点伤害' },
        { spell: MagicType.BLIZZARD, expected: '对上家造成1点伤害' },
        { spell: MagicType.FIREBALL, expected: '对下家造成1点伤害' },
        { spell: MagicType.POTION, expected: '自己恢复1点生命值' }
      ];

      descriptions.forEach(({ spell, expected }) => {
        expect(getSpellDescription(spell)).toBe(expected);
      });
    });
  });

  describe('边界情况测试', () => {
    it('对死亡玩家施法应该跳过', () => {
      const caster = players[0];
      players[1].lifePoints = 0; // 玩家2死亡
      
      const result = SpellCaster.castSpell(caster, MagicType.FIREBALL, players, secretCards);
      
      expect(result.success).toBe(true);
      expect(result.targets.length).toBe(0); // 没有有效目标
      expect(players[1].lifePoints).toBe(0); // 死亡玩家生命值不变
    });

    it('猫头鹰魔法在没有秘密牌时应该正常执行', () => {
      const caster = players[2];
      secretCards.length = 0; // 清空秘密牌
      
      const result = SpellCaster.castSpell(caster, MagicType.OWL, players, secretCards);
      
      expect(result.success).toBe(true);
      expect(result.message).toContain('没有剩余的秘密牌了');
      expect(caster.secretCards.length).toBe(0);
    });

    it('生命值应该被正确限制在0-6范围内', () => {
      const caster = players[0];
      caster.lifePoints = 6; // 满血
      
      // 使用恢复魔法
      SpellCaster.castSpell(caster, MagicType.POTION, players, secretCards);
      
      expect(caster.lifePoints).toBe(6); // 不能超过最大值
    });

    it('单人游戏中相邻魔法应该无效', () => {
      const singlePlayer = [players[0]];
      
      const result = SpellCaster.castSpell(singlePlayer[0], MagicType.FIREBALL, singlePlayer, secretCards);
      
      expect(result.success).toBe(true);
      expect(result.targets.length).toBe(0); // 没有相邻玩家
    });
  });
});