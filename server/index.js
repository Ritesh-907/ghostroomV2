const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.static(path.join(__dirname, '../public')));

/**
 * rooms map:
 * {
 *   roomId: {
 *     password,
 *     users: Map<socketId, username>,
 *     createdBy: socketId,
 *     maxUsers: number,        // user limit
 *     isFixed: boolean,        // fixed room = persists even if creator leaves
 *     fixedName: string|null,  // friendly name for fixed rooms
 *   }
 * }
 */
const rooms = {};

function generateRoomId() {
  return 'GHOST-' + Math.random().toString(36).substring(2, 6).toUpperCase();
}

// Fixed rooms use a slug derived from their name, e.g. "team-alpha"
function generateFixedRoomId(name) {
  const slug = name.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').substring(0, 20);
  return 'FIXED-' + slug.toUpperCase();
}

function deleteRoom(roomId) {
  if (rooms[roomId]) {
    delete rooms[roomId];
    io.to(roomId).emit('room_deleted', { message: 'The room has been closed. All messages are gone.' });
    console.log(`[Room Deleted] ${roomId}`);
  }
}

io.on('connection', (socket) => {
  console.log(`[Connected] ${socket.id}`);

  // ── CREATE EPHEMERAL ROOM ──────────────────────────────────────
  socket.on('create_room', ({ username, password, maxUsers }, callback) => {
    const roomId = generateRoomId();
    const limit = parseInt(maxUsers) || 50;

    rooms[roomId] = {
      password,
      users: new Map(),
      createdBy: socket.id,
      maxUsers: limit,
      isFixed: false,
      fixedName: null,
    };

    socket.join(roomId);
    rooms[roomId].users.set(socket.id, username);
    socket.data.roomId = roomId;
    socket.data.username = username;

    console.log(`[Room Created] ${roomId} by ${username} (max ${limit})`);
    callback({ success: true, roomId });

    io.to(roomId).emit('user_joined', {
      username,
      userCount: rooms[roomId].users.size,
      maxUsers: limit,
      users: [...rooms[roomId].users.values()]
    });
  });

  // ── CREATE FIXED ROOM ──────────────────────────────────────────
  socket.on('create_fixed_room', ({ username, roomName, password, maxUsers }, callback) => {
    const roomId = generateFixedRoomId(roomName);
    const limit = parseInt(maxUsers) || 50;

    // Don't allow duplicate fixed room names
    if (rooms[roomId]) {
      return callback({ success: false, error: 'A fixed room with that name already exists.' });
    }

    rooms[roomId] = {
      password,
      users: new Map(),
      createdBy: socket.id,
      maxUsers: limit,
      isFixed: true,
      fixedName: roomName.trim(),
    };

    socket.join(roomId);
    rooms[roomId].users.set(socket.id, username);
    socket.data.roomId = roomId;
    socket.data.username = username;

    console.log(`[Fixed Room Created] ${roomId} by ${username} (max ${limit})`);
    callback({ success: true, roomId, fixedName: roomName.trim() });

    io.to(roomId).emit('user_joined', {
      username,
      userCount: rooms[roomId].users.size,
      maxUsers: limit,
      users: [...rooms[roomId].users.values()]
    });
  });

  // ── JOIN FIXED ROOM (by name + password, no room ID needed) ───
  socket.on('join_fixed_room', ({ username, roomName, password }, callback) => {
    const roomId = generateFixedRoomId(roomName);
    const room = rooms[roomId];

    if (!room || !room.isFixed) return callback({ success: false, error: 'Fixed room not found. Check the room name.' });
    if (room.password !== password) return callback({ success: false, error: 'Wrong password.' });
    if (room.users.size >= room.maxUsers) return callback({ success: false, error: `Room is full. Max ${room.maxUsers} users allowed.` });

    socket.join(roomId);
    room.users.set(socket.id, username);
    socket.data.roomId = roomId;
    socket.data.username = username;

    console.log(`[Joined Fixed] ${username} → ${roomId}`);
    callback({ success: true, roomId, fixedName: room.fixedName, maxUsers: room.maxUsers });

    io.to(roomId).emit('user_joined', {
      username,
      userCount: room.users.size,
      maxUsers: room.maxUsers,
      users: [...room.users.values()]
    });
  });

  // ── JOIN EPHEMERAL ROOM (by room ID + password) ───────────────
  socket.on('join_room', ({ username, roomId, password }, callback) => {
    const room = rooms[roomId];
    if (!room) return callback({ success: false, error: 'Room not found.' });
    if (room.password !== password) return callback({ success: false, error: 'Wrong password.' });
    if (room.users.size >= room.maxUsers) return callback({ success: false, error: `Room is full. Max ${room.maxUsers} users allowed.` });

    socket.join(roomId);
    room.users.set(socket.id, username);
    socket.data.roomId = roomId;
    socket.data.username = username;

    console.log(`[Joined] ${username} → ${roomId}`);
    callback({ success: true, roomId, maxUsers: room.maxUsers });

    io.to(roomId).emit('user_joined', {
      username,
      userCount: room.users.size,
      maxUsers: room.maxUsers,
      users: [...room.users.values()]
    });
  });

  // ── SEND MESSAGE ──────────────────────────────────────────────
  socket.on('send_message', ({ message }) => {
    const { roomId, username } = socket.data;
    if (!roomId || !rooms[roomId]) return;

    io.to(roomId).emit('new_message', {
      username,
      message,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      id: uuidv4()
    });
  });

  // ── CLOSE ROOM (creator only) ─────────────────────────────────
  socket.on('close_room', () => {
    const { roomId } = socket.data;
    if (!roomId || !rooms[roomId]) return;
    if (rooms[roomId].createdBy !== socket.id) return;
    deleteRoom(roomId);
  });

  // ── DISCONNECT ────────────────────────────────────────────────
  socket.on('disconnect', () => {
    const { roomId, username } = socket.data;
    if (!roomId || !rooms[roomId]) return;

    rooms[roomId].users.delete(socket.id);
    const userCount = rooms[roomId].users.size;
    const room = rooms[roomId];

    io.to(roomId).emit('user_left', {
      username,
      userCount,
      maxUsers: room.maxUsers,
      users: [...room.users.values()]
    });

    // Fixed rooms persist even when creator leaves (unless explicitly closed)
    // Ephemeral rooms: delete if creator leaves OR empty
    if (!room.isFixed) {
      if (room.createdBy === socket.id || userCount === 0) {
        deleteRoom(roomId);
      }
    } else {
      // Fixed rooms: only delete when explicitly closed by creator
      if (userCount === 0) {
        console.log(`[Fixed Room empty] ${roomId} — keeping alive until creator closes it`);
      }
    }

    console.log(`[Disconnected] ${username} from ${roomId} (${userCount} remaining)`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🔮 GhostRoom v2 running at http://localhost:${PORT}\n`);
});
