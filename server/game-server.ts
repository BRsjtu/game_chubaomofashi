// 《出包魔法师》游戏服务器核心

import { Room, Player, GameState, RoomStatus, RoomSummary, ChatMessage, GameHistory } from '@shared/types/index.js';
import { GAME_CONSTANTS, ERROR_CODES, getSecretCardCount } from '@shared/constants/index.js';
import { GameEngine } from '@shared/game-engine/index.js';
import { generateRoomId, generateId, isExpired, deepClone } from '@shared/utils/index.js';

/**
 * 游戏服务器核心类
 * 管理所有房间、游戏实例和玩家连接
 */
export class GameServer {
  private rooms = new Map<string, Room>();              // 房间映射
  private gameEngines = new Map<string, GameEngine>();  // 游戏引擎映射
  private playerSockets = new Map<string, string>();    // 玩家ID到SocketID的映射
  private socketPlayers = new Map<string, string>();    // SocketID到玩家ID的映射
  private chatHistory = new Map<string, ChatMessage[]>(); // 聊天历史
  private gameHistory: GameHistory[] = [];              // 游戏历史记录
  private cleanupInterval: NodeJS.Timeout;              // 清理定时器

  constructor() {
    // 启动定期清理任务
    this.cleanupInterval = setInterval(() => {
      this.performCleanup();
    }, GAME_CONSTANTS.CLEANUP_INTERVAL);

    console.log('🎮 游戏服务器已初始化');
  }

  /**
   * 关闭服务器，清理资源
   */
  shutdown(): void {
    clearInterval(this.cleanupInterval);
    
    // 强制结束所有进行中的游戏
    this.gameEngines.forEach(engine => {
      if (!engine.isGameFinished()) {
        engine.forceEndGame('server_shutdown');
      }
    });
    
    this.rooms.clear();
    this.gameEngines.clear();
    this.playerSockets.clear();
    this.socketPlayers.clear();
    this.chatHistory.clear();
    
    console.log('🛑 游戏服务器已关闭');
  }

  /**
   * 玩家连接处理
   */
  handlePlayerConnect(socketId: string): void {
    console.log(`🔗 新玩家连接: ${socketId}`);
  }

  /**
   * 玩家断开连接处理
   */
  handlePlayerDisconnect(socketId: string): void {
    const playerId = this.socketPlayers.get(socketId);
    
    if (playerId) {
      console.log(`🔌 玩家断开连接: ${playerId} (${socketId})`);
      
      // 更新玩家连接状态
      this.updatePlayerConnectionStatus(playerId, false);
      
      // 清理映射
      this.playerSockets.delete(playerId);
      this.socketPlayers.delete(socketId);
    }
  }

  /**
   * 绑定玩家和Socket
   */
  bindPlayerSocket(playerId: string, socketId: string): void {
    // 清理旧连接
    const oldSocketId = this.playerSockets.get(playerId);
    if (oldSocketId) {
      this.socketPlayers.delete(oldSocketId);
    }
    
    const oldPlayerId = this.socketPlayers.get(socketId);
    if (oldPlayerId) {
      this.playerSockets.delete(oldPlayerId);
      this.updatePlayerConnectionStatus(oldPlayerId, false);
    }
    
    // 建立新绑定
    this.playerSockets.set(playerId, socketId);
    this.socketPlayers.set(socketId, playerId);
    
    // 更新连接状态
    this.updatePlayerConnectionStatus(playerId, true);
  }

  /**
   * 更新玩家连接状态
   */
  private updatePlayerConnectionStatus(playerId: string, isConnected: boolean): void {
    this.rooms.forEach(room => {
      const gameState = room.gameState;
      if (gameState) {
        const player = gameState.players.get(playerId);
        if (player) {
          player.isConnected = isConnected;
        }
      }
    });
  }

  /**
   * 创建房间
   */
  createRoom(hostPlayer: Player, roomName: string, password?: string): Room {
    if (this.rooms.size >= GAME_CONSTANTS.MAX_ROOMS) {
      throw new Error('服务器房间数量已满');
    }

    const roomId = generateRoomId();
    const room: Room = {
      id: roomId,
      name: roomName,
      password,
      hostId: hostPlayer.id,
      status: RoomStatus.WAITING,
      currentPlayers: 1,
      maxPlayers: GAME_CONSTANTS.MAX_PLAYERS,
      spectators: [],
      createdAt: new Date(),
      lastActivityAt: new Date(),
      gameState: undefined
    };

    // 初始化游戏状态
    room.gameState = this.createInitialGameState([hostPlayer]);
    
    this.rooms.set(roomId, room);
    this.chatHistory.set(roomId, []);

    console.log(`🏠 房间已创建: ${roomName} (${roomId}) by ${hostPlayer.nickname}`);
    return deepClone(room);
  }

  /**
   * 加入房间
   */
  joinRoom(roomId: string, player: Player, password?: string): Room {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      throw new Error(ERROR_CODES.ROOM_NOT_FOUND);
    }

    if (room.password && room.password !== password) {
      throw new Error(ERROR_CODES.ROOM_PASSWORD_INCORRECT);
    }

    if (room.currentPlayers >= room.maxPlayers) {
      throw new Error(ERROR_CODES.ROOM_FULL);
    }

    if (room.status === RoomStatus.PLAYING) {
      // 游戏进行中，只能观战
      room.spectators.push(player.id);
      return deepClone(room);
    }

    // 检查玩家是否已经在房间中
    if (room.gameState?.players.has(player.id)) {
      throw new Error(ERROR_CODES.ALREADY_IN_ROOM);
    }

    // 添加玩家到游戏状态
    if (room.gameState) {
      player.position = room.currentPlayers;
      room.gameState.players.set(player.id, player);
      room.currentPlayers++;
      room.lastActivityAt = new Date();
    }

    console.log(`👥 ${player.nickname} 加入房间: ${room.name} (${roomId})`);
    return deepClone(room);
  }

  /**
   * 离开房间
   */
  leaveRoom(roomId: string, playerId: string): void {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      throw new Error(ERROR_CODES.ROOM_NOT_FOUND);
    }

    // 从观战者中移除
    const spectatorIndex = room.spectators.indexOf(playerId);
    if (spectatorIndex > -1) {
      room.spectators.splice(spectatorIndex, 1);
      return;
    }

    // 从玩家中移除
    if (room.gameState?.players.has(playerId)) {
      room.gameState.players.delete(playerId);
      room.currentPlayers--;
      room.lastActivityAt = new Date();

      // 如果房主离开，转移房主权限
      if (room.hostId === playerId && room.currentPlayers > 0) {
        const remainingPlayer = Array.from(room.gameState.players.values())[0];
        room.hostId = remainingPlayer.id;
      }

      // 如果房间空了，删除房间
      if (room.currentPlayers === 0) {
        this.deleteRoom(roomId);
        return;
      }

      // 如果游戏进行中，强制结束游戏
      if (room.status === RoomStatus.PLAYING) {
        const gameEngine = this.gameEngines.get(roomId);
        if (gameEngine && !gameEngine.isGameFinished()) {
          gameEngine.forceEndGame('player_left');
          this.endGame(roomId);
        }
      }
    }

    console.log(`👋 玩家 ${playerId} 离开房间: ${room.name} (${roomId})`);
  }

  /**
   * 开始游戏
   */
  startGame(roomId: string, hostId: string): GameEngine {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      throw new Error(ERROR_CODES.ROOM_NOT_FOUND);
    }

    if (room.hostId !== hostId) {
      throw new Error(ERROR_CODES.NOT_ROOM_HOST);
    }

    if (room.status === RoomStatus.PLAYING) {
      throw new Error(ERROR_CODES.GAME_ALREADY_STARTED);
    }

    if (!room.gameState || room.currentPlayers < GAME_CONSTANTS.MIN_PLAYERS) {
      throw new Error('玩家数量不足');
    }

    // 检查所有玩家是否准备就绪
    const players = Array.from(room.gameState.players.values());
    const notReadyPlayers = players.filter(p => !p.isReady);
    if (notReadyPlayers.length > 0) {
      throw new Error('还有玩家未准备就绪');
    }

    // 创建游戏引擎
    const gameEngine = new GameEngine(players, room.gameState.gameSettings);
    this.gameEngines.set(roomId, gameEngine);

    // 更新房间状态
    room.status = RoomStatus.PLAYING;
    room.gameState = gameEngine.getGameState();
    room.lastActivityAt = new Date();

    console.log(`🎮 游戏开始: ${room.name} (${roomId})`);
    return gameEngine;
  }

  /**
   * 结束游戏
   */
  endGame(roomId: string): void {
    const room = this.rooms.get(roomId);
    const gameEngine = this.gameEngines.get(roomId);
    
    if (!room || !gameEngine) {
      return;
    }

    // 保存游戏历史
    const gameState = gameEngine.getGameState();
    const summary = gameEngine.getGameSummary();
    
    const gameRecord: GameHistory = {
      id: generateId(),
      gameId: gameState.gameId,
      roomName: room.name,
      players: Array.from(gameState.players.values()).map(p => p.nickname),
      winner: summary.winner,
      duration: summary.duration,
      finalScores: gameState.scoreBoard,
      playedAt: new Date()
    };
    
    this.gameHistory.push(gameRecord);

    // 重置房间状态
    room.status = RoomStatus.WAITING;
    room.gameState = this.createInitialGameState(Array.from(gameState.players.values()));
    room.lastActivityAt = new Date();

    // 清理游戏引擎
    this.gameEngines.delete(roomId);

    console.log(`🏁 游戏结束: ${room.name} (${roomId})`);
  }

  /**
   * 获取房间列表
   */
  getRoomList(): RoomSummary[] {
    return Array.from(this.rooms.values())
      .filter(room => room.status !== RoomStatus.FINISHED)
      .map(room => ({
        id: room.id,
        name: room.name,
        hasPassword: !!room.password,
        hostName: this.getPlayerNickname(room.hostId) || '未知',
        currentPlayers: room.currentPlayers,
        maxPlayers: room.maxPlayers,
        status: room.status,
        createdAt: room.createdAt
      }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * 获取房间信息
   */
  getRoom(roomId: string): Room | null {
    const room = this.rooms.get(roomId);
    return room ? deepClone(room) : null;
  }

  /**
   * 获取游戏引擎
   */
  getGameEngine(roomId: string): GameEngine | null {
    return this.gameEngines.get(roomId) || null;
  }

  /**
   * 发送聊天消息
   */
  sendChatMessage(roomId: string, senderId: string, content: string): ChatMessage {
    const room = this.rooms.get(roomId);
    
    if (!room) {
      throw new Error(ERROR_CODES.ROOM_NOT_FOUND);
    }

    const senderName = this.getPlayerNickname(senderId) || '未知玩家';
    const message: ChatMessage = {
      id: generateId(),
      type: 'player',
      senderId,
      senderName,
      content,
      timestamp: new Date(),
      roomId
    };

    const chatHistory = this.chatHistory.get(roomId) || [];
    chatHistory.push(message);
    
    // 限制聊天历史长度
    if (chatHistory.length > 100) {
      chatHistory.splice(0, chatHistory.length - 100);
    }
    
    this.chatHistory.set(roomId, chatHistory);
    room.lastActivityAt = new Date();

    return message;
  }

  /**
   * 发送系统消息
   */
  sendSystemMessage(roomId: string, content: string): ChatMessage {
    const message: ChatMessage = {
      id: generateId(),
      type: 'system',
      content,
      timestamp: new Date(),
      roomId
    };

    const chatHistory = this.chatHistory.get(roomId) || [];
    chatHistory.push(message);
    this.chatHistory.set(roomId, chatHistory);

    return message;
  }

  /**
   * 获取聊天历史
   */
  getChatHistory(roomId: string): ChatMessage[] {
    return [...(this.chatHistory.get(roomId) || [])];
  }

  /**
   * 获取游戏历史
   */
  getGameHistory(): GameHistory[] {
    return [...this.gameHistory];
  }

  /**
   * 获取服务器统计信息
   */
  getServerStats() {
    const totalRooms = this.rooms.size;
    const playingRooms = Array.from(this.rooms.values()).filter(r => r.status === RoomStatus.PLAYING).length;
    const totalPlayers = Array.from(this.rooms.values()).reduce((sum, room) => sum + room.currentPlayers, 0);
    const totalSpectators = Array.from(this.rooms.values()).reduce((sum, room) => sum + room.spectators.length, 0);

    return {
      totalRooms,
      playingRooms,
      waitingRooms: totalRooms - playingRooms,
      totalPlayers,
      totalSpectators,
      totalGamesPlayed: this.gameHistory.length,
      uptime: process.uptime(),
      memory: process.memoryUsage()
    };
  }

  /**
   * 获取玩家Socket ID
   */
  getPlayerSocketId(playerId: string): string | undefined {
    return this.playerSockets.get(playerId);
  }

  /**
   * 获取Socket对应的玩家ID
   */
  getSocketPlayerId(socketId: string): string | undefined {
    return this.socketPlayers.get(socketId);
  }

  /**
   * 删除房间
   */
  private deleteRoom(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (room) {
      // 清理相关数据
      this.rooms.delete(roomId);
      this.gameEngines.delete(roomId);
      this.chatHistory.delete(roomId);
      
      console.log(`🗑️  房间已删除: ${room.name} (${roomId})`);
    }
  }

  /**
   * 获取玩家昵称
   */
  private getPlayerNickname(playerId: string): string | null {
    for (const room of this.rooms.values()) {
      if (room.gameState) {
        const player = room.gameState.players.get(playerId);
        if (player) {
          return player.nickname;
        }
      }
    }
    return null;
  }

  /**
   * 创建初始游戏状态
   */
  private createInitialGameState(players: Player[]): GameState {
    const playersMap = new Map<string, Player>();
    const scoreBoard: any = {};
    
    players.forEach((player, index) => {
      // 重置玩家状态
      const resetPlayer = {
        ...player,
        lifePoints: GAME_CONSTANTS.INITIAL_LIFE_POINTS,
        score: 0,
        cards: [],
        secretCards: [],
        isReady: false,
        position: index
      };
      
      playersMap.set(player.id, resetPlayer);
      scoreBoard[player.id] = {
        score: 0,
        totalGames: 0,
        wins: 0,
        winRate: 0
      };
    });

    return {
      gameId: generateId(),
      status: GameStatus.WAITING,
      currentRound: 0,
      currentPlayer: players[0]?.id || '',
      players: playersMap,
      secretCards: [],
      gameSettings: {
        maxPlayers: GAME_CONSTANTS.MAX_PLAYERS,
        winScore: GAME_CONSTANTS.WIN_SCORE,
        initialLifePoints: GAME_CONSTANTS.INITIAL_LIFE_POINTS,
        maxLifePoints: GAME_CONSTANTS.MAX_LIFE_POINTS,
        cardsPerPlayer: GAME_CONSTANTS.CARDS_PER_PLAYER
      },
      scoreBoard,
      createdAt: new Date(),
      lastActionAt: new Date()
    };
  }

  /**
   * 执行定期清理
   */
  private performCleanup(): void {
    const now = Date.now();
    const roomsToDelete: string[] = [];

    // 清理超时的房间
    this.rooms.forEach((room, roomId) => {
      if (isExpired(room.lastActivityAt, GAME_CONSTANTS.GAME_TIMEOUT)) {
        roomsToDelete.push(roomId);
      }
    });

    roomsToDelete.forEach(roomId => {
      const room = this.rooms.get(roomId);
      if (room) {
        // 强制结束进行中的游戏
        const gameEngine = this.gameEngines.get(roomId);
        if (gameEngine && !gameEngine.isGameFinished()) {
          gameEngine.forceEndGame('timeout');
          this.endGame(roomId);
        }
        
        this.deleteRoom(roomId);
      }
    });

    // 清理旧的游戏历史（保留最近1000条）
    if (this.gameHistory.length > 1000) {
      this.gameHistory = this.gameHistory.slice(-1000);
    }

    if (roomsToDelete.length > 0) {
      console.log(`🧹 清理了 ${roomsToDelete.length} 个超时房间`);
    }
  }
}