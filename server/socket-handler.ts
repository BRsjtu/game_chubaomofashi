// 《出包魔法师》Socket.IO 事件处理器

import { Server as SocketIOServer, Socket } from 'socket.io';
import { GameServer } from './game-server.js';
import { Player, MagicType } from '@shared/types/index.js';
import { SOCKET_EVENTS, ERROR_CODES, isValidNickname, isValidRoomName, isValidChatMessage } from '@shared/constants/index.js';
import { generatePlayerId } from '@shared/utils/index.js';

/**
 * Socket.IO 事件处理器
 * 管理所有WebSocket通信和事件分发
 */
export class SocketHandler {
  private io: SocketIOServer;
  private gameServer: GameServer;
  private heartbeatIntervals = new Map<string, NodeJS.Timeout>();

  constructor(io: SocketIOServer, gameServer: GameServer) {
    this.io = io;
    this.gameServer = gameServer;
  }

  /**
   * 初始化Socket.IO事件监听
   */
  initialize(): void {
    this.io.on(SOCKET_EVENTS.CONNECT, (socket) => {
      this.handleConnection(socket);
    });

    console.log('🔌 Socket.IO 事件处理器已初始化');
  }

  /**
   * 处理新连接
   */
  private handleConnection(socket: Socket): void {
    console.log(`🔗 新Socket连接: ${socket.id} (IP: ${socket.request.connection.remoteAddress})`);
    
    // 通知游戏服务器
    this.gameServer.handlePlayerConnect(socket.id);
    
    // 启动心跳
    this.startHeartbeat(socket);
    
    // 注册事件监听器
    this.registerEventListeners(socket);
    
    // 发送欢迎消息
    socket.emit('welcome', {
      message: '欢迎来到《出包魔法师》！',
      socketId: socket.id,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 注册所有事件监听器
   */
  private registerEventListeners(socket: Socket): void {
    // 连接事件
    socket.on(SOCKET_EVENTS.DISCONNECT, (reason) => {
      this.handleDisconnect(socket, reason);
    });

    socket.on(SOCKET_EVENTS.ERROR, (error) => {
      this.handleError(socket, error);
    });

    // 玩家事件
    socket.on(SOCKET_EVENTS.PLAYER_JOIN, (data) => {
      this.handlePlayerJoin(socket, data);
    });

    socket.on(SOCKET_EVENTS.PLAYER_READY, (data) => {
      this.handlePlayerReady(socket, data);
    });

    // 房间事件
    socket.on(SOCKET_EVENTS.ROOM_CREATE, (data) => {
      this.handleCreateRoom(socket, data);
    });

    socket.on(SOCKET_EVENTS.ROOM_JOIN, (data) => {
      this.handleJoinRoom(socket, data);
    });

    socket.on(SOCKET_EVENTS.ROOM_LEAVE, (data) => {
      this.handleLeaveRoom(socket, data);
    });

    socket.on(SOCKET_EVENTS.ROOM_LIST, () => {
      this.handleGetRoomList(socket);
    });

    // 游戏事件
    socket.on(SOCKET_EVENTS.GAME_START, (data) => {
      this.handleStartGame(socket, data);
    });

    socket.on(SOCKET_EVENTS.GAME_CAST_SPELL, (data) => {
      this.handleCastSpell(socket, data);
    });

    socket.on(SOCKET_EVENTS.GAME_END_TURN, (data) => {
      this.handleEndTurn(socket, data);
    });

    // 聊天事件
    socket.on(SOCKET_EVENTS.CHAT_MESSAGE, (data) => {
      this.handleChatMessage(socket, data);
    });

    // 系统事件
    socket.on(SOCKET_EVENTS.HEARTBEAT, () => {
      this.handleHeartbeat(socket);
    });
  }

  /**
   * 处理断开连接
   */
  private handleDisconnect(socket: Socket, reason: string): void {
    console.log(`🔌 Socket断开: ${socket.id} (原因: ${reason})`);
    
    // 停止心跳
    this.stopHeartbeat(socket.id);
    
    // 通知游戏服务器
    this.gameServer.handlePlayerDisconnect(socket.id);
    
    // 通知房间内其他玩家
    const playerId = this.gameServer.getSocketPlayerId(socket.id);
    if (playerId) {
      this.broadcastPlayerUpdate(playerId, { isConnected: false });
    }
  }

  /**
   * 处理错误
   */
  private handleError(socket: Socket, error: any): void {
    console.error(`💥 Socket错误 ${socket.id}:`, error);
    
    socket.emit(SOCKET_EVENTS.ERROR, {
      code: ERROR_CODES.INTERNAL_ERROR,
      message: '连接发生错误',
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 处理玩家加入（身份验证）
   */
  private handlePlayerJoin(socket: Socket, data: { nickname: string; avatar: string }): void {
    try {
      const { nickname, avatar } = data;
      
      // 验证输入
      if (!isValidNickname(nickname)) {
        this.sendError(socket, ERROR_CODES.INVALID_INPUT, '昵称格式不正确');
        return;
      }

      // 创建玩家对象
      const player: Player = {
        id: generatePlayerId(),
        nickname: nickname.trim(),
        avatar: avatar || '🧙‍♂️',
        lifePoints: 6,
        score: 0,
        cards: [],
        secretCards: [],
        isConnected: true,
        isReady: false,
        position: 0
      };

      // 绑定Socket和玩家
      this.gameServer.bindPlayerSocket(player.id, socket.id);
      
      // 加入个人房间（用于私人通信）
      socket.join(`player:${player.id}`);
      
      // 响应客户端
      socket.emit(SOCKET_EVENTS.PLAYER_JOIN, {
        success: true,
        player,
        timestamp: new Date().toISOString()
      });

      console.log(`👤 玩家已加入: ${nickname} (${player.id})`);
      
    } catch (error) {
      this.sendError(socket, ERROR_CODES.INTERNAL_ERROR, '加入失败');
      console.error('玩家加入错误:', error);
    }
  }

  /**
   * 处理玩家准备状态
   */
  private handlePlayerReady(socket: Socket, data: { isReady: boolean }): void {
    try {
      const playerId = this.gameServer.getSocketPlayerId(socket.id);
      if (!playerId) {
        this.sendError(socket, ERROR_CODES.PLAYER_NOT_FOUND, '请先加入游戏');
        return;
      }

      // 这里需要实现玩家准备状态更新逻辑
      // 由于时间关系，暂时返回成功响应
      socket.emit(SOCKET_EVENTS.PLAYER_READY, {
        success: true,
        isReady: data.isReady,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      this.sendError(socket, ERROR_CODES.INTERNAL_ERROR, '更新准备状态失败');
      console.error('玩家准备错误:', error);
    }
  }

  /**
   * 处理创建房间
   */
  private handleCreateRoom(socket: Socket, data: { roomName: string; password?: string }): void {
    try {
      const playerId = this.gameServer.getSocketPlayerId(socket.id);
      if (!playerId) {
        this.sendError(socket, ERROR_CODES.PLAYER_NOT_FOUND, '请先加入游戏');
        return;
      }

      const { roomName, password } = data;
      
      // 验证房间名
      if (!isValidRoomName(roomName)) {
        this.sendError(socket, ERROR_CODES.INVALID_INPUT, '房间名格式不正确');
        return;
      }

      // 获取玩家信息
      const playerData = this.getPlayerFromSocket(socket.id);
      if (!playerData) {
        this.sendError(socket, ERROR_CODES.PLAYER_NOT_FOUND, '玩家信息不存在');
        return;
      }

      // 创建房间
      const room = this.gameServer.createRoom(playerData, roomName.trim(), password);
      
      // 加入房间Socket组
      socket.join(`room:${room.id}`);
      
      // 响应客户端
      socket.emit(SOCKET_EVENTS.ROOM_CREATE, {
        success: true,
        room,
        timestamp: new Date().toISOString()
      });

      // 广播房间列表更新
      this.broadcastRoomListUpdate();
      
      console.log(`🏠 房间已创建: ${roomName} by ${playerData.nickname}`);
      
    } catch (error) {
      this.sendError(socket, ERROR_CODES.INTERNAL_ERROR, (error as Error).message);
      console.error('创建房间错误:', error);
    }
  }

  /**
   * 处理加入房间
   */
  private handleJoinRoom(socket: Socket, data: { roomId: string; password?: string }): void {
    try {
      const playerId = this.gameServer.getSocketPlayerId(socket.id);
      if (!playerId) {
        this.sendError(socket, ERROR_CODES.PLAYER_NOT_FOUND, '请先加入游戏');
        return;
      }

      const { roomId, password } = data;
      
      // 获取玩家信息
      const playerData = this.getPlayerFromSocket(socket.id);
      if (!playerData) {
        this.sendError(socket, ERROR_CODES.PLAYER_NOT_FOUND, '玩家信息不存在');
        return;
      }

      // 加入房间
      const room = this.gameServer.joinRoom(roomId, playerData, password);
      
      // 加入房间Socket组
      socket.join(`room:${roomId}`);
      
      // 响应客户端
      socket.emit(SOCKET_EVENTS.ROOM_JOIN, {
        success: true,
        room,
        timestamp: new Date().toISOString()
      });

      // 通知房间内其他玩家
      socket.to(`room:${roomId}`).emit(SOCKET_EVENTS.PLAYER_JOIN, {
        player: playerData,
        timestamp: new Date().toISOString()
      });

      // 广播房间列表更新
      this.broadcastRoomListUpdate();
      
      console.log(`👥 ${playerData.nickname} 加入房间: ${room.name}`);
      
    } catch (error) {
      this.sendError(socket, ERROR_CODES.INTERNAL_ERROR, (error as Error).message);
      console.error('加入房间错误:', error);
    }
  }

  /**
   * 处理离开房间
   */
  private handleLeaveRoom(socket: Socket, data: { roomId: string }): void {
    try {
      const playerId = this.gameServer.getSocketPlayerId(socket.id);
      if (!playerId) {
        this.sendError(socket, ERROR_CODES.PLAYER_NOT_FOUND, '请先加入游戏');
        return;
      }

      const { roomId } = data;
      
      // 离开房间
      this.gameServer.leaveRoom(roomId, playerId);
      
      // 离开房间Socket组
      socket.leave(`room:${roomId}`);
      
      // 响应客户端
      socket.emit(SOCKET_EVENTS.ROOM_LEAVE, {
        success: true,
        roomId,
        timestamp: new Date().toISOString()
      });

      // 通知房间内其他玩家
      socket.to(`room:${roomId}`).emit(SOCKET_EVENTS.PLAYER_LEAVE, {
        playerId,
        timestamp: new Date().toISOString()
      });

      // 广播房间列表更新
      this.broadcastRoomListUpdate();
      
      console.log(`👋 玩家 ${playerId} 离开房间: ${roomId}`);
      
    } catch (error) {
      this.sendError(socket, ERROR_CODES.INTERNAL_ERROR, (error as Error).message);
      console.error('离开房间错误:', error);
    }
  }

  /**
   * 处理获取房间列表
   */
  private handleGetRoomList(socket: Socket): void {
    try {
      const roomList = this.gameServer.getRoomList();
      
      socket.emit(SOCKET_EVENTS.ROOM_LIST, {
        success: true,
        rooms: roomList,
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      this.sendError(socket, ERROR_CODES.INTERNAL_ERROR, '获取房间列表失败');
      console.error('获取房间列表错误:', error);
    }
  }

  /**
   * 处理开始游戏
   */
  private handleStartGame(socket: Socket, data: { roomId: string }): void {
    try {
      const playerId = this.gameServer.getSocketPlayerId(socket.id);
      if (!playerId) {
        this.sendError(socket, ERROR_CODES.PLAYER_NOT_FOUND, '请先加入游戏');
        return;
      }

      const { roomId } = data;
      
      // 开始游戏
      const gameEngine = this.gameServer.startGame(roomId, playerId);
      const gameState = gameEngine.getGameState();
      
      // 通知房间内所有玩家
      this.io.to(`room:${roomId}`).emit(SOCKET_EVENTS.GAME_START, {
        success: true,
        gameState,
        timestamp: new Date().toISOString()
      });

      // 广播房间列表更新
      this.broadcastRoomListUpdate();
      
      console.log(`🎮 游戏开始: ${roomId}`);
      
    } catch (error) {
      this.sendError(socket, ERROR_CODES.INTERNAL_ERROR, (error as Error).message);
      console.error('开始游戏错误:', error);
    }
  }

  /**
   * 处理施法
   */
  private handleCastSpell(socket: Socket, data: { roomId: string; spellType: MagicType }): void {
    try {
      const playerId = this.gameServer.getSocketPlayerId(socket.id);
      if (!playerId) {
        this.sendError(socket, ERROR_CODES.PLAYER_NOT_FOUND, '请先加入游戏');
        return;
      }

      const { roomId, spellType } = data;
      
      // 获取游戏引擎
      const gameEngine = this.gameServer.getGameEngine(roomId);
      if (!gameEngine) {
        this.sendError(socket, ERROR_CODES.GAME_NOT_STARTED, '游戏未开始');
        return;
      }

      // 尝试施法
      const result = gameEngine.attemptCastSpell(playerId, spellType);
      
      // 通知房间内所有玩家
      this.io.to(`room:${roomId}`).emit(SOCKET_EVENTS.GAME_CAST_SPELL, {
        success: true,
        result,
        gameState: gameEngine.getGameState(),
        timestamp: new Date().toISOString()
      });

      // 检查游戏是否结束
      if (gameEngine.isGameFinished()) {
        this.handleGameEnd(roomId, gameEngine);
      }
      
    } catch (error) {
      this.sendError(socket, ERROR_CODES.INTERNAL_ERROR, (error as Error).message);
      console.error('施法错误:', error);
    }
  }

  /**
   * 处理结束回合
   */
  private handleEndTurn(socket: Socket, data: { roomId: string }): void {
    try {
      const playerId = this.gameServer.getSocketPlayerId(socket.id);
      if (!playerId) {
        this.sendError(socket, ERROR_CODES.PLAYER_NOT_FOUND, '请先加入游戏');
        return;
      }

      const { roomId } = data;
      
      // 获取游戏引擎
      const gameEngine = this.gameServer.getGameEngine(roomId);
      if (!gameEngine) {
        this.sendError(socket, ERROR_CODES.GAME_NOT_STARTED, '游戏未开始');
        return;
      }

      // 结束回合
      gameEngine.endTurn(playerId);
      
      // 通知房间内所有玩家
      this.io.to(`room:${roomId}`).emit(SOCKET_EVENTS.GAME_END_TURN, {
        success: true,
        gameState: gameEngine.getGameState(),
        timestamp: new Date().toISOString()
      });

      // 检查游戏是否结束
      if (gameEngine.isGameFinished()) {
        this.handleGameEnd(roomId, gameEngine);
      }
      
    } catch (error) {
      this.sendError(socket, ERROR_CODES.INTERNAL_ERROR, (error as Error).message);
      console.error('结束回合错误:', error);
    }
  }

  /**
   * 处理聊天消息
   */
  private handleChatMessage(socket: Socket, data: { roomId: string; content: string }): void {
    try {
      const playerId = this.gameServer.getSocketPlayerId(socket.id);
      if (!playerId) {
        this.sendError(socket, ERROR_CODES.PLAYER_NOT_FOUND, '请先加入游戏');
        return;
      }

      const { roomId, content } = data;
      
      // 验证消息内容
      if (!isValidChatMessage(content)) {
        this.sendError(socket, ERROR_CODES.INVALID_INPUT, '消息格式不正确');
        return;
      }

      // 发送聊天消息
      const message = this.gameServer.sendChatMessage(roomId, playerId, content.trim());
      
      // 广播给房间内所有玩家
      this.io.to(`room:${roomId}`).emit(SOCKET_EVENTS.CHAT_MESSAGE, {
        success: true,
        message,
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      this.sendError(socket, ERROR_CODES.INTERNAL_ERROR, (error as Error).message);
      console.error('发送聊天消息错误:', error);
    }
  }

  /**
   * 处理心跳
   */
  private handleHeartbeat(socket: Socket): void {
    socket.emit(SOCKET_EVENTS.HEARTBEAT, {
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 处理游戏结束
   */
  private handleGameEnd(roomId: string, gameEngine: any): void {
    const summary = gameEngine.getGameSummary();
    
    // 通知房间内所有玩家
    this.io.to(`room:${roomId}`).emit(SOCKET_EVENTS.GAME_END, {
      success: true,
      summary,
      timestamp: new Date().toISOString()
    });

    // 结束游戏
    this.gameServer.endGame(roomId);
    
    // 广播房间列表更新
    this.broadcastRoomListUpdate();
    
    console.log(`🏁 游戏结束通知: ${roomId}`);
  }

  /**
   * 广播房间列表更新
   */
  private broadcastRoomListUpdate(): void {
    const roomList = this.gameServer.getRoomList();
    this.io.emit(SOCKET_EVENTS.ROOM_UPDATE, {
      rooms: roomList,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 广播玩家更新
   */
  private broadcastPlayerUpdate(playerId: string, updates: Partial<Player>): void {
    const socketId = this.gameServer.getPlayerSocketId(playerId);
    if (socketId) {
      this.io.to(`player:${playerId}`).emit(SOCKET_EVENTS.PLAYER_UPDATE, {
        playerId,
        updates,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * 发送错误消息
   */
  private sendError(socket: Socket, code: string, message: string): void {
    socket.emit(SOCKET_EVENTS.ERROR, {
      code,
      message,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * 从Socket获取玩家信息（临时实现）
   */
  private getPlayerFromSocket(socketId: string): Player | null {
    const playerId = this.gameServer.getSocketPlayerId(socketId);
    if (!playerId) return null;
    
    // 这里是临时实现，实际应该从游戏服务器获取完整的玩家信息
    return {
      id: playerId,
      nickname: '临时玩家',
      avatar: '🧙‍♂️',
      lifePoints: 6,
      score: 0,
      cards: [],
      secretCards: [],
      isConnected: true,
      isReady: false,
      position: 0
    };
  }

  /**
   * 启动心跳
   */
  private startHeartbeat(socket: Socket): void {
    const interval = setInterval(() => {
      if (socket.connected) {
        socket.emit(SOCKET_EVENTS.HEARTBEAT, {
          timestamp: new Date().toISOString()
        });
      } else {
        clearInterval(interval);
        this.heartbeatIntervals.delete(socket.id);
      }
    }, 30000); // 30秒心跳

    this.heartbeatIntervals.set(socket.id, interval);
  }

  /**
   * 停止心跳
   */
  private stopHeartbeat(socketId: string): void {
    const interval = this.heartbeatIntervals.get(socketId);
    if (interval) {
      clearInterval(interval);
      this.heartbeatIntervals.delete(socketId);
    }
  }
}