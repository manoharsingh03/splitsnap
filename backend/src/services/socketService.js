const connectedUsers = new Map();

function setupSocketHandlers(io) {
  io.on('connection', (socket) => {
    const userId = socket.handshake.query.userId;
    if (userId) {
      connectedUsers.set(userId, socket.id);
      socket.join(`user:${userId}`);
    }

    socket.on('join_split', (splitId) => {
      socket.join(`split:${splitId}`);
    });

    socket.on('leave_split', (splitId) => {
      socket.leave(`split:${splitId}`);
    });

    socket.on('disconnect', () => {
      if (userId) connectedUsers.delete(userId);
    });
  });
}

function emitPaymentUpdate(io, { splitId, paymentRequestId, status, userId }) {
  io.to(`split:${splitId}`).emit('payment_update', {
    payment_request_id: paymentRequestId,
    status,
    user_id: userId,
    timestamp: new Date().toISOString(),
  });
  if (userId) {
    io.to(`user:${userId}`).emit('payment_update', { payment_request_id: paymentRequestId, status });
  }
}

function emitSplitUpdate(io, { splitId, event, data }) {
  io.to(`split:${splitId}`).emit('split_update', { event, data, timestamp: new Date().toISOString() });
}

module.exports = { setupSocketHandlers, emitPaymentUpdate, emitSplitUpdate };
