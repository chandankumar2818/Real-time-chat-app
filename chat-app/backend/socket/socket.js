const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const allowedOrigins = (process.env.FRONTEND_URLS || 'http://localhost:5173,http://localhost:5174')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST'],
  },
});

const userSocketMap = {};

const getReceiverSocketId = (receiverId) => userSocketMap[receiverId];

io.on('connection', (socket) => {
  const userId = socket.handshake.query.userId;
  const showOnlineStatus = socket.handshake.query.showOnlineStatus !== 'false';
  socket.userId = userId;
  socket.showOnlineStatus = showOnlineStatus;

  if (userId && showOnlineStatus) {
    userSocketMap[userId] = socket.id;
  }

  io.emit('getOnlineUsers', Object.keys(userSocketMap));

  socket.on('typing', ({ receiverId }) => {
    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('userTyping', { senderId: socket.userId });
    }
  });

  socket.on('stopTyping', ({ receiverId }) => {
    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('userStopTyping', { senderId: socket.userId });
    }
  });

  socket.on('messagesSeen', ({ senderId, receiverId }) => {
    const senderSocketId = getReceiverSocketId(senderId);
    if (senderSocketId) {
      io.to(senderSocketId).emit('messagesSeen', {
        senderId,
        receiverId: receiverId || socket.userId,
      });
    }
  });

  socket.on('messageDeleted', ({ receiverId, message }) => {
    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('messageDeleted', message);
    }
  });

  socket.on('messageEdited', ({ receiverId, message }) => {
    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('messageEdited', message);
    }
  });

  socket.on('call:initiate', ({ receiverId, callType, offer }) => {
    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('call:incoming', {
        callerId: socket.userId,
        callType,
        offer,
      });
    } else {
      socket.emit('call:unavailable');
    }
  });

  socket.on('call:accepted', ({ callerId, answer }) => {
    const callerSocketId = getReceiverSocketId(callerId);
    if (callerSocketId) {
      io.to(callerSocketId).emit('call:answered', { answer });
    }
  });

  socket.on('call:rejected', ({ callerId }) => {
    const callerSocketId = getReceiverSocketId(callerId);
    if (callerSocketId) {
      io.to(callerSocketId).emit('call:ended', { reason: 'rejected' });
    }
  });

  socket.on('call:ice-candidate', ({ targetId, candidate }) => {
    const targetSocketId = getReceiverSocketId(targetId);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call:ice-candidate', { candidate });
    }
  });

  socket.on('call:end', ({ targetId }) => {
    const targetSocketId = getReceiverSocketId(targetId);
    if (targetSocketId) {
      io.to(targetSocketId).emit('call:ended', { reason: 'ended' });
    }
  });

  socket.on('disconnect', () => {
    if (socket.userId && socket.showOnlineStatus) {
      delete userSocketMap[socket.userId];
    }

    io.emit('getOnlineUsers', Object.keys(userSocketMap));
  });
});

module.exports = { app, server, io, getReceiverSocketId };
