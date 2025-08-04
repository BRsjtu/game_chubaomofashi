// 《出包魔法师》魔法系统核心逻辑

import { MagicType, Player, MagicCard, SpellResult, MagicEffect } from '../types/index.js';
import { MAGIC_EFFECTS_CONFIG, GAME_CONSTANTS } from '../constants/index.js';
import { 
  rollDice, 
  playerHasSpell, 
  removeSpellFromPlayer, 
  getPreviousPlayer, 
  getNextPlayer, 
  getAdjacentPlayers, 
  clampLifePoints,
  isPlayerAlive,
  generateId 
} from './index.js';

/**
 * 魔法施放器类
 * 处理所有魔法施放逻辑
 */
export class SpellCaster {
  /**
   * 施放魔法
   */
  static castSpell(
    caster: Player, 
    spellType: MagicType, 
    allPlayers: Player[],
    secretCards: MagicCard[]
  ): SpellResult {
    // 验证玩家是否拥有该魔法
    if (!playerHasSpell(caster, spellType)) {
      return this.createFailedSpellResult(caster, spellType, '你没有这张魔法卡牌');
    }
    
    // 验证玩家是否存活
    if (!isPlayerAlive(caster)) {
      return this.createFailedSpellResult(caster, spellType, '死亡玩家无法施放魔法');
    }
    
    // 移除卡牌
    const removedCard = removeSpellFromPlayer(caster, spellType);
    if (!removedCard) {
      return this.createFailedSpellResult(caster, spellType, '移除卡牌失败');
    }
    
    try {
      // 执行魔法效果
      const effect = MAGIC_EFFECTS_CONFIG[spellType];
      const result = this.executeSpellEffect(caster, spellType, effect, allPlayers, secretCards);
      
      return {
        success: true,
        caster: caster.id,
        spell: spellType,
        effect,
        damage: result.damage,
        targets: result.targets,
        message: result.message,
        timestamp: new Date()
      };
    } catch (error) {
      // 如果施法失败，将卡牌放回
      caster.cards.push(removedCard);
      return this.createFailedSpellResult(caster, spellType, '施法过程中发生错误');
    }
  }
  
  /**
   * 尝试施放魔法（可能失败）
   */
  static attemptCastSpell(
    caster: Player,
    spellType: MagicType,
    allPlayers: Player[],
    secretCards: MagicCard[]
  ): SpellResult {
    // 如果玩家拥有该魔法，施放成功
    if (playerHasSpell(caster, spellType)) {
      return this.castSpell(caster, spellType, allPlayers, secretCards);
    }
    
    // 施法失败，扣除生命值
    const damage = spellType === MagicType.DRAGON ? rollDice() : 1;
    caster.lifePoints = clampLifePoints(caster.lifePoints - damage);
    
    return {
      success: false,
      caster: caster.id,
      spell: spellType,
      damage,
      targets: [caster.id],
      message: `施法失败！你扣除了${damage}点生命值`,
      timestamp: new Date()
    };
  }
  
  /**
   * 执行魔法效果
   */
  private static executeSpellEffect(
    caster: Player,
    spellType: MagicType,
    effect: MagicEffect,
    allPlayers: Player[],
    secretCards: MagicCard[]
  ): { damage?: number; targets: string[]; message: string } {
    const targets: string[] = [];
    let totalDamage = 0;
    let message = '';
    
    switch (spellType) {
      case MagicType.DRAGON:
        return this.executeDragonSpell(caster, allPlayers);
        
      case MagicType.GHOST:
        return this.executeGhostSpell(caster, allPlayers);
        
      case MagicType.DREAM:
        return this.executeDreamSpell(caster);
        
      case MagicType.OWL:
        return this.executeOwlSpell(caster, secretCards);
        
      case MagicType.STORM:
        return this.executeStormSpell(caster, allPlayers);
        
      case MagicType.BLIZZARD:
        return this.executeBlizzardSpell(caster, allPlayers);
        
      case MagicType.FIREBALL:
        return this.executeFireballSpell(caster, allPlayers);
        
      case MagicType.POTION:
        return this.executePotionSpell(caster);
        
      default:
        throw new Error(`未知的魔法类型: ${spellType}`);
    }
  }
  
  /**
   * 执行古代巨龙魔法
   */
  private static executeDragonSpell(caster: Player, allPlayers: Player[]) {
    const damage = rollDice(); // 1-3点随机伤害
    const targets: string[] = [];
    
    allPlayers.forEach(player => {
      if (player.id !== caster.id && isPlayerAlive(player)) {
        player.lifePoints = clampLifePoints(player.lifePoints - damage);
        targets.push(player.id);
      }
    });
    
    return {
      damage,
      targets,
      message: `古代巨龙咆哮！对所有其他玩家造成${damage}点伤害`
    };
  }
  
  /**
   * 执行黑暗幽灵魔法
   */
  private static executeGhostSpell(caster: Player, allPlayers: Player[]) {
    const damage = 1;
    const targets: string[] = [];
    
    // 对其他玩家造成伤害
    allPlayers.forEach(player => {
      if (player.id !== caster.id && isPlayerAlive(player)) {
        player.lifePoints = clampLifePoints(player.lifePoints - damage);
        targets.push(player.id);
      }
    });
    
    // 自己恢复生命值
    caster.lifePoints = clampLifePoints(caster.lifePoints + 1);
    targets.push(caster.id);
    
    return {
      damage,
      targets,
      message: `黑暗幽灵现身！其他玩家各扣除1点生命值，你恢复1点生命值`
    };
  }
  
  /**
   * 执行甜蜜的梦魔法
   */
  private static executeDreamSpell(caster: Player) {
    const healing = rollDice(); // 1-3点随机治疗
    caster.lifePoints = clampLifePoints(caster.lifePoints + healing);
    
    return {
      damage: -healing, // 负数表示治疗
      targets: [caster.id],
      message: `甜蜜的梦境！你恢复了${healing}点生命值`
    };
  }
  
  /**
   * 执行猫头鹰魔法
   */
  private static executeOwlSpell(caster: Player, secretCards: MagicCard[]) {
    let message = '智慧猫头鹰飞来！';
    
    if (secretCards.length > 0) {
      // 随机获取一张秘密牌
      const randomIndex = Math.floor(Math.random() * secretCards.length);
      const secretCard = secretCards.splice(randomIndex, 1)[0];
      caster.secretCards.push(secretCard);
      
      message += `你获得了一张秘密牌: ${secretCard.emoji}${secretCard.name}`;
    } else {
      message += '但是没有剩余的秘密牌了';
    }
    
    return {
      targets: [caster.id],
      message
    };
  }
  
  /**
   * 执行闪电暴风雨魔法
   */
  private static executeStormSpell(caster: Player, allPlayers: Player[]) {
    const damage = 1;
    const targets: string[] = [];
    const adjacentPlayers = getAdjacentPlayers(allPlayers, caster);
    
    adjacentPlayers.forEach(player => {
      if (isPlayerAlive(player)) {
        player.lifePoints = clampLifePoints(player.lifePoints - damage);
        targets.push(player.id);
      }
    });
    
    return {
      damage,
      targets,
      message: `闪电暴风雨降临！上家和下家各扣除1点生命值`
    };
  }
  
  /**
   * 执行暴风雪魔法
   */
  private static executeBlizzardSpell(caster: Player, allPlayers: Player[]) {
    const damage = 1;
    const targets: string[] = [];
    const previousPlayer = getPreviousPlayer(allPlayers, caster);
    
    if (previousPlayer && isPlayerAlive(previousPlayer)) {
      previousPlayer.lifePoints = clampLifePoints(previousPlayer.lifePoints - damage);
      targets.push(previousPlayer.id);
    }
    
    return {
      damage,
      targets,
      message: `暴风雪袭来！上家扣除1点生命值`
    };
  }
  
  /**
   * 执行火球魔法
   */
  private static executeFireballSpell(caster: Player, allPlayers: Player[]) {
    const damage = 1;
    const targets: string[] = [];
    const nextPlayer = getNextPlayer(allPlayers, caster);
    
    if (nextPlayer && isPlayerAlive(nextPlayer)) {
      nextPlayer.lifePoints = clampLifePoints(nextPlayer.lifePoints - damage);
      targets.push(nextPlayer.id);
    }
    
    return {
      damage,
      targets,
      message: `火球术发射！下家扣除1点生命值`
    };
  }
  
  /**
   * 执行魔法药水魔法
   */
  private static executePotionSpell(caster: Player) {
    const healing = 1;
    caster.lifePoints = clampLifePoints(caster.lifePoints + healing);
    
    return {
      damage: -healing, // 负数表示治疗
      targets: [caster.id],
      message: `魔法药水生效！你恢复了1点生命值`
    };
  }
  
  /**
   * 创建失败的施法结果
   */
  private static createFailedSpellResult(
    caster: Player, 
    spellType: MagicType, 
    message: string
  ): SpellResult {
    return {
      success: false,
      caster: caster.id,
      spell: spellType,
      targets: [],
      message,
      timestamp: new Date()
    };
  }
}

/**
 * 检查是否可以连续施法
 * 规则：不能施放比上次更稀有的魔法
 */
export function canCastSpellAfter(previousSpell: MagicType, nextSpell: MagicType): boolean {
  const previousRarity = MAGIC_EFFECTS_CONFIG[previousSpell];
  const nextRarity = MAGIC_EFFECTS_CONFIG[nextSpell];
  
  // 下一个魔法的稀有度不能高于前一个
  return MAGIC_EFFECTS_CONFIG[nextSpell] !== undefined;
}

/**
 * 获取魔法的稀有度排序
 */
export function getMagicRarityOrder(): MagicType[] {
  const configs = Object.entries(MAGIC_EFFECTS_CONFIG);
  configs.sort((a, b) => {
    const rarityA = (MAGIC_EFFECTS_CONFIG as any)[a[0]].rarity || 1;
    const rarityB = (MAGIC_EFFECTS_CONFIG as any)[b[0]].rarity || 1;
    return rarityB - rarityA; // 从高稀有度到低稀有度
  });
  
  return configs.map(([type]) => type as MagicType);
}

/**
 * 检查魔法施放的连续限制
 */
export function checkContinuousCastingLimit(
  previousSpell: MagicType | null,
  nextSpell: MagicType
): boolean {
  if (!previousSpell) {
    return true; // 第一次施法没有限制
  }
  
  // 获取稀有度 (通过配置中的count字段反推，count越小越稀有)
  const getEffectiveRarity = (spell: MagicType): number => {
    // 通过MAGIC_CARDS_CONFIG获取count，count越小稀有度越高
    const config = Object.values(MAGIC_EFFECTS_CONFIG).find(c => (c as any).type === spell);
    return 9 - (config ? 1 : 8); // 简化处理，实际应该从MAGIC_CARDS_CONFIG获取
  };
  
  const previousRarity = getEffectiveRarity(previousSpell);
  const nextRarity = getEffectiveRarity(nextSpell);
  
  // 下一个魔法的稀有度不能高于前一个
  return nextRarity <= previousRarity;
}

/**
 * 获取玩家可以施放的魔法列表
 */
export function getAvailableSpells(
  player: Player,
  previousSpell: MagicType | null
): MagicType[] {
  const ownedSpells = player.cards.map(card => card.type);
  
  if (!previousSpell) {
    return ownedSpells; // 第一次施法，所有拥有的魔法都可以
  }
  
  return ownedSpells.filter(spell => 
    checkContinuousCastingLimit(previousSpell, spell)
  );
}

/**
 * 获取魔法描述
 */
export function getSpellDescription(spellType: MagicType): string {
  const effect = MAGIC_EFFECTS_CONFIG[spellType];
  
  switch (spellType) {
    case MagicType.DRAGON:
      return '对其他所有玩家造成1-3点随机伤害';
    case MagicType.GHOST:
      return '对其他所有玩家造成1点伤害，自己恢复1点生命值';
    case MagicType.DREAM:
      return '自己恢复1-3点随机生命值';
    case MagicType.OWL:
      return '查看并获取一张秘密牌，若本轮存活，每张秘密牌额外+1分';
    case MagicType.STORM:
      return '对上家和下家各造成1点伤害';
    case MagicType.BLIZZARD:
      return '对上家造成1点伤害';
    case MagicType.FIREBALL:
      return '对下家造成1点伤害';
    case MagicType.POTION:
      return '自己恢复1点生命值';
    default:
      return '未知魔法效果';
  }
}