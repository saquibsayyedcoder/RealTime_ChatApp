// ✅ backend/lib/socket.js - PRODUCTION READY
import { Server } from "socket.io";
import http from "http";
import express from "express";

const app = express();
const server = http.createServer(app);

// ✅ Parse allowed origins from env (same as Express CORS)
const allowedOrigins = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map(url => url.trim())
  : ['http://localhost:5173'];

const io = new Server(server, {
  cors: {
    origin: function (origin, callback) {
      // Allow connections with no origin (React Native, etc.)
      if (!origin) return callback(null, true);
      
      if (allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        console.warn(`🚫 Socket CORS blocked: ${origin}`);
        callback(new Error("Not allowed by CORS"));
      }
    },
    methods: ["GET", "POST"],
    credentials: true,
  },
  // ✅ Optional: Add connection timeout for production stability
  connectTimeout: 45000,
  pingTimeout: 60000,
});

// Store online users: { userId: socketId }
const userSocketMap = {};

export function getReceiverSocketId(userId) {
  return userSocketMap[userId];
}

export function getUserSocketId(userId) {
  return userSocketMap[userId];
}

io.on("connection", (socket) => {
  console.log(`✅ User connected: ${socket.id}`);

  const userId = socket.handshake.query.userId;
  
  if (userId && typeof userId === "string") {
    userSocketMap[userId] = socket.id;
    console.log(`📍 User ${userId} mapped to socket ${socket.id}`);
  }

  // Broadcast updated online users list
  io.emit("getOnlineUsers", Object.keys(userSocketMap));

  socket.on("disconnect", () => {
    console.log(`❌ User disconnected: ${socket.id}`);
    
    if (userId) {
      delete userSocketMap[userId];
      console.log(`🗑️ Removed mapping for user ${userId}`);
    }
    
    io.emit("getOnlineUsers", Object.keys(userSocketMap));
  });

  // ✅ Optional: Handle connection errors
  socket.on("error", (error) => {
    console.error(`⚠️ Socket error for ${socket.id}:`, error.message);
  });
});

export { io, app, server };