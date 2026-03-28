import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
const SERVER_URL = import.meta.env.PROD ? '' : 'http://localhost:3001';
export function useSocket(roomId, nickname) {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [files, setFiles] = useState([]);
  const [members, setMembers] = useState(0);
  const [error, setError] = useState(null);
  const [systemMessages, setSystemMessages] = useState([]);
  useEffect(() => {
    if (!roomId) return;
    const socket = io(SERVER_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join-room', { roomId, nickname }, (res) => {
        if (res.success) { setMessages(res.room.messages || []); setFiles(res.room.files || []); setMembers(res.room.memberCount); setError(null); }
        else setError(res.error);
      });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('new-message', (msg) => setMessages(prev => [...prev, msg]));
    socket.on('new-file', (file) => {
      setFiles(prev => [...prev, file]);
      setMessages(prev => [...prev, { id: file.id, type: 'file', content: file.originalName, sender: file.sender, timestamp: file.timestamp, fileInfo: file }]);
    });
    socket.on('member-joined', ({ nickname: name, memberCount }) => {
      setMembers(memberCount);
      setSystemMessages(prev => [...prev, { id: Date.now(), text: name + ' joined' }]);
      setTimeout(() => setSystemMessages(prev => prev.slice(1)), 3000);
    });
    socket.on('member-left', ({ nickname: name, memberCount }) => {
      setMembers(memberCount);
      setSystemMessages(prev => [...prev, { id: Date.now(), text: name + ' left' }]);
      setTimeout(() => setSystemMessages(prev => prev.slice(1)), 3000);
    });
    return () => { socket.disconnect(); socketRef.current = null; };
  }, [roomId, nickname]);
  const sendMessage = useCallback((content, type = 'text') => {
    if (!socketRef.current) return;
    socketRef.current.emit('send-message', { content, type }, (res) => { if (res && res.error) console.error(res.error); });
  }, []);
  const notifyFileUploaded = useCallback((fileInfo) => {
    if (!socketRef.current) return;
    socketRef.current.emit('file-uploaded', fileInfo);
  }, []);
  return { connected, messages, files, members, error, systemMessages, sendMessage, notifyFileUploaded, nickname };
}
