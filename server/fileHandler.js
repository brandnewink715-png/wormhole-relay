const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { nanoid } = require('nanoid');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, 'uploads');
const MAX_FILE_SIZE = (parseInt(process.env.MAX_FILE_SIZE) || 100) * 1024 * 1024;
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => { const ext = path.extname(file.originalname); cb(null, nanoid(12) + ext); }
});
const upload = multer({ storage, limits: { fileSize: MAX_FILE_SIZE } });
function setupFileRoutes(app, roomManager) {
  app.post('/api/upload/:roomId', upload.single('file'), (req, res) => {
    try {
      const { roomId } = req.params;
      const room = roomManager.getRoom(roomId);
      if (!room) { if (req.file) fs.unlinkSync(req.file.path); return res.status(404).json({ error: 'Room not found' }); }
      if (!req.file) return res.status(400).json({ error: 'No file provided' });
      const fileInfo = roomManager.addFile(roomId, { id: nanoid(8), originalName: req.file.originalname, storedName: req.file.filename, size: req.file.size, mimeType: req.file.mimetype, sender: req.body.sender || 'anonymous' });
      res.json({ success: true, file: fileInfo });
    } catch (err) { console.error('Upload error:', err); res.status(500).json({ error: 'Upload failed' }); }
  });
  app.get('/api/download/:storedName', (req, res) => {
    const { storedName } = req.params;
    const filePath = path.join(UPLOAD_DIR, storedName);
    if (storedName.includes('..') || storedName.includes('/')) return res.status(400).json({ error: 'Invalid filename' });
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found or expired' });
    const originalName = req.query.name || storedName;
    res.download(filePath, originalName);
  });
  setInterval(() => {
    if (!fs.existsSync(UPLOAD_DIR)) return;
    const ttl = (parseInt(process.env.MESSAGE_TTL) || 86400) * 1000;
    for (const file of fs.readdirSync(UPLOAD_DIR)) {
      const filePath = path.join(UPLOAD_DIR, file);
      const age = Date.now() - fs.statSync(filePath).mtimeMs;
      if (age > ttl) { try { fs.unlinkSync(filePath); } catch (e) {} }
    }
  }, 30 * 60 * 1000);
}
module.exports = { setupFileRoutes, UPLOAD_DIR };
