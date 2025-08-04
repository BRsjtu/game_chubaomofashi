// 《出包魔法师》游戏服务器入口文件

import express from 'express';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import { GameServer } from './game-server.js';
import { SocketHandler } from './socket-handler.js';
import { ApiRoutes } from './api-routes.js';

// 服务器配置
const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || 'localhost';
const NODE_ENV = process.env.NODE_ENV || 'development';
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'];

console.log('🎮 《出包魔法师》游戏服务器启动中...');

// 创建 Express 应用
const app = express();
const httpServer = createServer(app);

// 创建 Socket.IO 服务器
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports: ['websocket', 'polling'],
  pingTimeout: 60000,
  pingInterval: 25000
});

// 安全中间件
app.use(helmet({
  contentSecurityPolicy: NODE_ENV === 'production' ? undefined : false,
  crossOriginEmbedderPolicy: false
}));

// CORS 配置
app.use(cors({
  origin: ALLOWED_ORIGINS,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// 速率限制
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15分钟
  max: NODE_ENV === 'production' ? 100 : 1000, // 生产环境更严格的限制
  message: '请求过于频繁，请稍后再试',
  standardHeaders: true,
  legacyHeaders: false
});
app.use('/api', limiter);

// 解析中间件
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 请求日志中间件
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`${timestamp} ${req.method} ${req.path} - ${req.ip}`);
  next();
});

// 创建游戏服务器实例
const gameServer = new GameServer();

// API 路由
app.use('/api', ApiRoutes.createRoutes(gameServer));

// 健康检查端点
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    environment: NODE_ENV,
    version: '1.0.0'
  });
});

// 静态文件服务（生产环境）
if (NODE_ENV === 'production') {
  app.use(express.static('dist/client'));
  
  // SPA 路由回退
  app.get('*', (req, res) => {
    res.sendFile('index.html', { root: 'dist/client' });
  });
}

// 开发环境根路径
if (NODE_ENV === 'development') {
  app.get('/', (req, res) => {
    res.json({
      message: '《出包魔法师》游戏服务器',
      status: '开发中',
      environment: NODE_ENV,
      endpoints: {
        health: '/health',
        api: '/api',
        websocket: '/socket.io'
      },
      timestamp: new Date().toISOString()
    });
  });
}

// 404 处理
app.use((req, res) => {
  res.status(404).json({
    error: '页面未找到',
    path: req.path,
    timestamp: new Date().toISOString()
  });
});

// 错误处理中间件
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('服务器错误:', err);
  
  res.status(err.status || 500).json({
    error: NODE_ENV === 'production' ? '服务器内部错误' : err.message,
    timestamp: new Date().toISOString(),
    ...(NODE_ENV !== 'production' && { stack: err.stack })
  });
});

// 初始化 Socket.IO 处理器
const socketHandler = new SocketHandler(io, gameServer);
socketHandler.initialize();

// 启动服务器
httpServer.listen(PORT, HOST, () => {
  console.log(`✅ 服务器已启动在 http://${HOST}:${PORT}`);
  console.log(`🌍 环境: ${NODE_ENV}`);
  console.log(`🔗 允许的来源: ${ALLOWED_ORIGINS.join(', ')}`);
  console.log(`🎮 游戏服务器已准备就绪`);
  
  if (NODE_ENV === 'development') {
    console.log(`📊 健康检查: http://${HOST}:${PORT}/health`);
    console.log(`🔧 API端点: http://${HOST}:${PORT}/api`);
  }
});

// 优雅关闭处理
const gracefulShutdown = (signal: string) => {
  console.log(`🛑 接收到 ${signal} 信号，正在关闭服务器...`);
  
  // 停止接受新连接
  httpServer.close(() => {
    console.log('✅ HTTP 服务器已关闭');
    
    // 关闭 Socket.IO 服务器
    io.close(() => {
      console.log('✅ Socket.IO 服务器已关闭');
      
      // 清理游戏服务器资源
      gameServer.shutdown();
      console.log('✅ 游戏服务器已清理');
      
      console.log('✅ 服务器已安全关闭');
      process.exit(0);
    });
  });
  
  // 强制关闭超时
  setTimeout(() => {
    console.error('⚠️  强制关闭服务器（超时）');
    process.exit(1);
  }, 10000);
};

// 监听关闭信号
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// 处理未捕获的异常
process.on('uncaughtException', (err) => {
  console.error('💥 未捕获的异常:', err);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('💥 未处理的 Promise 拒绝:', reason, 'at:', promise);
  gracefulShutdown('UNHANDLED_REJECTION');
});

export { app, httpServer, io, gameServer };