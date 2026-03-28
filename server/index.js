const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const RoomManager = require('./roomManager');
const { setupFileRoutes } = require('./fileHandler');
const PORT = process.env.PORT || 3001;
const MESSAGE_TTL = (parseInt(process.env.MESSAGE_TTL) || 86400) * 1000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*', methods: ['GET', 'POST'] }, maxHttpBufferSize: 5 * 1024 * 1024 });
app.use(cors());
app.use(express.json());
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));
const roomManager = new RoomManager({ messageTTL: MESSAGE_TTL, maxMessages: 200 });
setupFileRoutes(app, roomManager);
app.get('/api/health', (req, res) => res.json({ status: 'ok', ...roomManager.getRoomStats() }));
app.get('/api/room/:roomId', (req, res) => {
  const room = roomManager.getRoom(req.params.roomId);
  if (!room) return res.json({ exists: false });
  res.json({ exists: true, hasPassword: !!room.password, memberCount: room.members.size });
});
io.on('connection', (socket) => {
  socket.on('join-room', ({ roomId, password, nickname }, callback) => {
    const result = roomManager.joinRoom(roomId, socket.id, password);
    if (!result.success) return callback({ success: false, error: result.error });
    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.data.nickname = nickname || 'User-' + socket.id.slice(0, 4);
    socket.to(roomId).emit('member-joined', { nickname: socket.data.nickname, memberCount: result.room.memberCount });
    callback({ success: true, room: result.room });
  });
  socket.on('send-message', ({ content, type }, callback) => {
    const roomId = socket.data.roomId;
    if (!roomId) return callback && callback({ error: 'Not in a room' });
    const { nanoid } = require('nanoid');
    const msg = roomManager.addMessage(roomId, { id: nanoid(8), type: type || 'text', content, sender: socket.data.nickname });
    if (msg) { io.to(roomId).emit('new-message', msg); callback && callback({ success: true, id: msg.id }); }
  });
  socket.on('file-uploaded', (fileInfo) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;
    io.to(roomId).emit('new-file', { ...fileInfo, sender: socket.data.nickname });
  });
  socket.on('set-password', ({ password }, callback) => {
    const roomId = socket.data.roomId;
    if (!roomId) return callback && callback({ error: 'Not in a room' });
    roomManager.setPassword(roomId, password);
    callback && callback({ success: true });
  });
  socket.on('disconnect', () => {
    const roomId = socket.data.roomId;
    if (roomId) { roomManager.leaveRoom(roomId, socket.id); const room = roomManager.getRoom(roomId); socket.to(roomId).emit('member-left', { nickname: socket.data.nickname, memberCount: room ? room.members.size : 0 }); }
    roomManager.leaveAllRooms(socket.id);
  });
});
app.get('/{0,}', (req, res) => {
  if (!req.path.startsWith('/api/') && !req.path.startsWith('/socket.io/')) res.sendFile(path.join(clientDist, 'index.html'));
});
server.listen(PORT, () => console.log('Wormhole Relay running on port ' + PORT));
