// 《出包魔法师》REST API 路由

import { Router, Request, Response } from 'express';
import { GameServer } from './game-server.js';
import { ERROR_CODES } from '@shared/constants/index.js';
import { ApiResponse } from '@shared/types/index.js';

/**
 * API 路由处理器
 * 提供 REST API 端点用于基础查询和状态获取
 */
export class ApiRoutes {
  /**
   * 创建API路由
   */
  static createRoutes(gameServer: GameServer): Router {
    const router = Router();

    // API 基础信息
    router.get('/', (req: Request, res: Response) => {
      res.json(this.createSuccessResponse({
        message: '《出包魔法师》游戏 API',
        version: '1.0.0',
        endpoints: {
          rooms: '/api/rooms',
          stats: '/api/stats',
          history: '/api/history',
          health: '/api/health'
        }
      }));
    });

    // 健康检查
    router.get('/health', (req: Request, res: Response) => {
      try {
        const stats = gameServer.getServerStats();
        
        res.json(this.createSuccessResponse({
          status: 'healthy',
          server: stats,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        res.status(500).json(this.createErrorResponse(
          ERROR_CODES.INTERNAL_ERROR,
          '服务器状态检查失败'
        ));
      }
    });

    // 获取房间列表
    router.get('/rooms', (req: Request, res: Response) => {
      try {
        const rooms = gameServer.getRoomList();
        
        res.json(this.createSuccessResponse({
          rooms,
          total: rooms.length,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        console.error('获取房间列表错误:', error);
        res.status(500).json(this.createErrorResponse(
          ERROR_CODES.INTERNAL_ERROR,
          '获取房间列表失败'
        ));
      }
    });

    // 获取特定房间信息
    router.get('/rooms/:roomId', (req: Request, res: Response) => {
      try {
        const { roomId } = req.params;
        const room = gameServer.getRoom(roomId);
        
        if (!room) {
          return res.status(404).json(this.createErrorResponse(
            ERROR_CODES.ROOM_NOT_FOUND,
            '房间不存在'
          ));
        }
        
        res.json(this.createSuccessResponse({
          room,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        console.error('获取房间信息错误:', error);
        res.status(500).json(this.createErrorResponse(
          ERROR_CODES.INTERNAL_ERROR,
          '获取房间信息失败'
        ));
      }
    });

    // 获取房间聊天历史
    router.get('/rooms/:roomId/chat', (req: Request, res: Response) => {
      try {
        const { roomId } = req.params;
        const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
        const offset = parseInt(req.query.offset as string) || 0;
        
        const room = gameServer.getRoom(roomId);
        if (!room) {
          return res.status(404).json(this.createErrorResponse(
            ERROR_CODES.ROOM_NOT_FOUND,
            '房间不存在'
          ));
        }
        
        const allMessages = gameServer.getChatHistory(roomId);
        const messages = allMessages.slice(offset, offset + limit);
        
        res.json(this.createSuccessResponse({
          messages,
          total: allMessages.length,
          limit,
          offset,
          hasMore: offset + limit < allMessages.length,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        console.error('获取聊天历史错误:', error);
        res.status(500).json(this.createErrorResponse(
          ERROR_CODES.INTERNAL_ERROR,
          '获取聊天历史失败'
        ));
      }
    });

    // 获取服务器统计信息
    router.get('/stats', (req: Request, res: Response) => {
      try {
        const stats = gameServer.getServerStats();
        
        res.json(this.createSuccessResponse({
          ...stats,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        console.error('获取服务器统计错误:', error);
        res.status(500).json(this.createErrorResponse(
          ERROR_CODES.INTERNAL_ERROR,
          '获取服务器统计失败'
        ));
      }
    });

    // 获取游戏历史记录
    router.get('/history', (req: Request, res: Response) => {
      try {
        const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
        const offset = parseInt(req.query.offset as string) || 0;
        
        const allHistory = gameServer.getGameHistory();
        const history = allHistory
          .sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime())
          .slice(offset, offset + limit);
        
        res.json(this.createSuccessResponse({
          history,
          total: allHistory.length,
          limit,
          offset,
          hasMore: offset + limit < allHistory.length,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        console.error('获取游戏历史错误:', error);
        res.status(500).json(this.createErrorResponse(
          ERROR_CODES.INTERNAL_ERROR,
          '获取游戏历史失败'
        ));
      }
    });

    // 获取特定游戏的详细信息
    router.get('/games/:gameId', (req: Request, res: Response) => {
      try {
        const { gameId } = req.params;
        
        const history = gameServer.getGameHistory();
        const game = history.find(g => g.gameId === gameId);
        
        if (!game) {
          return res.status(404).json(this.createErrorResponse(
            ERROR_CODES.INTERNAL_ERROR,
            '游戏记录不存在'
          ));
        }
        
        res.json(this.createSuccessResponse({
          game,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        console.error('获取游戏信息错误:', error);
        res.status(500).json(this.createErrorResponse(
          ERROR_CODES.INTERNAL_ERROR,
          '获取游戏信息失败'
        ));
      }
    });

    // 获取系统配置信息
    router.get('/config', (req: Request, res: Response) => {
      try {
        const config = {
          game: {
            minPlayers: 2,
            maxPlayers: 5,
            winScore: 8,
            initialLifePoints: 6,
            cardsPerPlayer: 5
          },
          server: {
            maxRooms: 100,
            gameTimeout: 30 * 60 * 1000, // 30分钟
            cleanupInterval: 5 * 60 * 1000, // 5分钟
          },
          features: {
            chat: true,
            spectator: true,
            reconnect: true,
            history: true
          }
        };
        
        res.json(this.createSuccessResponse({
          config,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        console.error('获取配置信息错误:', error);
        res.status(500).json(this.createErrorResponse(
          ERROR_CODES.INTERNAL_ERROR,
          '获取配置信息失败'
        ));
      }
    });

    // 魔法卡牌信息
    router.get('/cards', (req: Request, res: Response) => {
      try {
        const cards = [
          {
            type: 'dragon',
            name: '古代巨龙',
            emoji: '🐉',
            description: '对其他所有玩家造成1-3点随机伤害',
            count: 1,
            rarity: 8
          },
          {
            type: 'ghost',
            name: '黑暗幽灵',
            emoji: '👻',
            description: '对其他所有玩家造成1点伤害，自己恢复1点生命值',
            count: 2,
            rarity: 7
          },
          {
            type: 'dream',
            name: '甜蜜的梦',
            emoji: '💕',
            description: '自己恢复1-3点随机生命值',
            count: 3,
            rarity: 6
          },
          {
            type: 'owl',
            name: '猫头鹰',
            emoji: '🦉',
            description: '查看并获取一张秘密牌，若本轮存活，每张秘密牌额外+1分',
            count: 4,
            rarity: 5
          },
          {
            type: 'storm',
            name: '闪电暴风雨',
            emoji: '⛈️',
            description: '对上家和下家各造成1点伤害',
            count: 5,
            rarity: 4
          },
          {
            type: 'blizzard',
            name: '暴风雪',
            emoji: '🌨️',
            description: '对上家造成1点伤害',
            count: 6,
            rarity: 3
          },
          {
            type: 'fireball',
            name: '火球',
            emoji: '🔥',
            description: '对下家造成1点伤害',
            count: 7,
            rarity: 2
          },
          {
            type: 'potion',
            name: '魔法药水',
            emoji: '🧪',
            description: '自己恢复1点生命值',
            count: 8,
            rarity: 1
          }
        ];
        
        res.json(this.createSuccessResponse({
          cards,
          totalCards: 36,
          totalTypes: 8,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        console.error('获取卡牌信息错误:', error);
        res.status(500).json(this.createErrorResponse(
          ERROR_CODES.INTERNAL_ERROR,
          '获取卡牌信息失败'
        ));
      }
    });

    // 游戏规则说明
    router.get('/rules', (req: Request, res: Response) => {
      try {
        const rules = {
          gameFlow: [
            '每位玩家初始6点生命值，5张魔法卡牌',
            '玩家看不到自己的牌，只能看到其他玩家的牌',
            '轮流喊出魔法名字尝试施法',
            '施法成功执行效果，失败扣除生命值',
            '率先获得8分或击败所有对手获胜'
          ],
          winConditions: [
            '施放完所有自己的魔法：3分',
            '击败其他任一玩家：3分 + 存活玩家1分',
            '其他玩家施法失败自杀：存活玩家1分',
            '猫头鹰秘密牌：每张额外1分'
          ],
          specialRules: [
            '连续施法不能使用比上次更稀有的魔法',
            '古代巨龙施法失败扣除1-3点生命值',
            '其他魔法施法失败扣除1点生命值',
            '生命值和魔法效果都有随机因素（掷骰子）'
          ]
        };
        
        res.json(this.createSuccessResponse({
          rules,
          timestamp: new Date().toISOString()
        }));
      } catch (error) {
        console.error('获取游戏规则错误:', error);
        res.status(500).json(this.createErrorResponse(
          ERROR_CODES.INTERNAL_ERROR,
          '获取游戏规则失败'
        ));
      }
    });

    // 处理未知端点
    router.use('*', (req: Request, res: Response) => {
      res.status(404).json(this.createErrorResponse(
        'ENDPOINT_NOT_FOUND',
        `API端点不存在: ${req.method} ${req.path}`
      ));
    });

    return router;
  }

  /**
   * 创建成功响应
   */
  private static createSuccessResponse<T>(data: T): ApiResponse<T> {
    return {
      success: true,
      data,
      timestamp: new Date()
    };
  }

  /**
   * 创建错误响应
   */
  private static createErrorResponse(code: string, message: string): ApiResponse {
    return {
      success: false,
      error: {
        code,
        message,
        timestamp: new Date()
      },
      timestamp: new Date()
    };
  }
}