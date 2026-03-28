class RoomManager {
  constructor(options = {}) {
    this.rooms = new Map();
    this.messageTTL = options.messageTTL || 86400 * 1000;
    this.maxMessages = options.maxMessages || 200;
    this.maxRooms = options.maxRooms || 1000;
    this.cleanupInterval = setInterval(() => this.cleanup(), 10 * 60 * 1000);
  }
  createRoom(roomId, password = null) {
    if (this.rooms.size >= this.maxRooms) {
      let oldest = null, oldestTime = Infinity;
      for (const [id, room] of this.rooms) {
        if (room.lastActivity < oldestTime && room.members.size === 0) { oldest = id; oldestTime = room.lastActivity; }
      }
      if (oldest) this.rooms.delete(oldest);
    }
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, { id: roomId, password, messages: [], files: [], members: new Set(), createdAt: Date.now(), lastActivity: Date.now() });
    }
    return this.rooms.get(roomId);
  }
  getRoom(roomId) { return this.rooms.get(roomId) || null; }
  joinRoom(roomId, socketId, password = null) {
    let room = this.rooms.get(roomId);
    if (!room) room = this.createRoom(roomId, null);
    if (room.password && room.password !== password) return { success: false, error: 'wrong_password' };
    room.members.add(socketId);
    room.lastActivity = Date.now();
    return { success: true, room: { id: room.id, hasPassword: !!room.password, memberCount: room.members.size, messages: room.messages.filter(m => Date.now() - m.timestamp < this.messageTTL), files: room.files.filter(f => Date.now() - f.timestamp < this.messageTTL) } };
  }
  leaveRoom(roomId, socketId) { const room = this.rooms.get(roomId); if (room) room.members.delete(socketId); }
  leaveAllRooms(socketId) { for (const [, room] of this.rooms) room.members.delete(socketId); }
  addMessage(roomId, message) {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const msg = { id: message.id, type: message.type || 'text', content: message.content, sender: message.sender || 'anonymous', timestamp: Date.now() };
    room.messages.push(msg);
    room.lastActivity = Date.now();
    if (room.messages.length > this.maxMessages) room.messages = room.messages.slice(-this.maxMessages);
    return msg;
  }
  addFile(roomId, fileInfo) {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    const file = { id: fileInfo.id, originalName: fileInfo.originalName, storedName: fileInfo.storedName, size: fileInfo.size, mimeType: fileInfo.mimeType, sender: fileInfo.sender || 'anonymous', timestamp: Date.now() };
    room.files.push(file);
    room.lastActivity = Date.now();
    return file;
  }
  setPassword(roomId, password) { const room = this.rooms.get(roomId); if (room) { room.password = password || null; return true; } return false; }
  getRoomStats() {
    const stats = { totalRooms: this.rooms.size, activeRooms: 0, totalMembers: 0, totalMessages: 0 };
    for (const [, room] of this.rooms) { if (room.members.size > 0) stats.activeRooms++; stats.totalMembers += room.members.size; stats.totalMessages += room.messages.length; }
    return stats;
  }
  cleanup() {
    const now = Date.now();
    for (const [roomId, room] of this.rooms) {
      room.messages = room.messages.filter(m => now - m.timestamp < this.messageTTL);
      room.files = room.files.filter(f => now - f.timestamp < this.messageTTL);
      if (room.members.size === 0 && now - room.lastActivity > this.messageTTL) this.rooms.delete(roomId);
    }
  }
  destroy() { clearInterval(this.cleanupInterval); }
}
module.exports = RoomManager;
