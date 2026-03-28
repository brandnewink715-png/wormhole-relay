import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useSocket } from './useSocket';
function formatTime(ts) { const d = new Date(ts); return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }); }
function formatSize(bytes) { if (bytes < 1024) return bytes + ' B'; if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB'; return (bytes / 1048576).toFixed(1) + ' MB'; }
function fileIcon(name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  const m = { pdf:'📄',doc:'📝',docx:'📝',xls:'📊',xlsx:'📊',ppt:'📑',pptx:'📑',zip:'📦',rar:'📦',jpg:'🖼️',jpeg:'🖼️',png:'🖼️',gif:'🖼️',webp:'🖼️',mp4:'🎬',mp3:'🎵',js:'💻',py:'💻',ts:'💻',json:'💻',txt:'📃',md:'📃',csv:'📃' };
  return m[ext] || '📎';
}
export default function Room() {
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const nickname = searchParams.get('nick') || 'Anonymous';
  const { connected, messages, members, systemMessages, sendMessage, notifyFileUploaded } = useSocket(roomId, nickname);
  const [input, setInput] = useState('');
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(null);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  useEffect(() => { messagesEndRef.current && messagesEndRef.current.scrollIntoView({ behavior: 'smooth' }); }, [messages, systemMessages]);
  useEffect(() => { const ta = textareaRef.current; if (ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; } }, [input]);
  const showToast = (text) => { setToast(text); setTimeout(() => setToast(null), 2000); };
  const copyRoomLink = () => { navigator.clipboard.writeText(window.location.origin + '/room/' + roomId).then(() => showToast('Link copied')); };
  const handleSend = () => { const text = input.trim(); if (!text) return; sendMessage(text, 'text'); setInput(''); };
  const handleKeyDown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } };
  const uploadFile = useCallback(async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('sender', nickname);
      const res = await fetch('/api/upload/' + roomId, { method: 'POST', body: formData });
      if (!res.ok) throw new Error('fail');
      const data = await res.json();
      notifyFileUploaded(data.file);
      showToast('File sent');
    } catch (err) { showToast('Upload failed'); }
    finally { setUploading(false); }
  }, [roomId, nickname, notifyFileUploaded]);
  const handlePaste = useCallback((e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) { if (item.type.startsWith('image/')) { e.preventDefault(); const file = item.getAsFile(); if (file) uploadFile(file); return; } }
  }, [uploadFile]);
  const downloadFile = (file) => { window.open('/api/download/' + file.storedName + '?name=' + encodeURIComponent(file.originalName), '_blank'); };
  return (
    <div className="room-container" onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={(e) => { if (e.currentTarget.contains(e.relatedTarget)) return; setDragging(false); }} onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) uploadFile(f); }}>
      <div className="room-header">
        <div style={{display:'flex',alignItems:'center',gap:'0.75rem'}}>
          <button className="icon-btn" onClick={() => navigate('/')}>&#8592;</button>
          <span className="room-id" onClick={copyRoomLink}>&#128371;&#65039; {roomId}</span>
        </div>
        <div className="room-meta"><span><span className="member-dot" style={{background:connected?'var(--green)':'var(--red)'}}></span>{members} online</span></div>
      </div>
      <div className="messages">
        <div className="msg-system">Room {roomId} — messages auto-delete in 24h</div>
        {messages.map((msg) => {
          if (msg.type === 'file' && msg.fileInfo) return (
            <div key={msg.id} className="msg-file" onClick={() => downloadFile(msg.fileInfo)}>
              <span className="file-icon">{fileIcon(msg.fileInfo.originalName)}</span>
              <div className="file-info"><div className="file-name">{msg.fileInfo.originalName}</div><div className="file-size">{formatSize(msg.fileInfo.size)} · {msg.sender} · {formatTime(msg.timestamp)}</div></div>
              <span style={{color:'var(--accent)',fontSize:'0.8rem'}}>Download</span>
            </div>
          );
          const isSelf = msg.sender === nickname;
          return (<div key={msg.id} className={'msg ' + (isSelf ? 'msg-self' : 'msg-other')}>{!isSelf && <div className="msg-sender">{msg.sender}</div>}<div style={{whiteSpace:'pre-wrap'}}>{msg.content}</div><div className="msg-time">{formatTime(msg.timestamp)}</div></div>);
        })}
        {systemMessages.map((sys) => <div key={sys.id} className="msg-system">{sys.text}</div>)}
        <div ref={messagesEndRef}/>
      </div>
      <div className="input-area">
        <input type="file" ref={fileInputRef} onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) uploadFile(f); e.target.value = ''; }} style={{display:'none'}}/>
        <button className="icon-btn" onClick={() => fileInputRef.current && fileInputRef.current.click()} disabled={uploading}>{uploading ? '⏳' : '📎'}</button>
        <textarea ref={textareaRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown} onPaste={handlePaste} placeholder="Type a message, Ctrl+V to paste images..." rows={1}/>
        <button className="icon-btn send-btn" onClick={handleSend} disabled={!input.trim()}>&#8593;</button>
      </div>
      {dragging && <div className="drop-overlay"><div className="drop-text">Drop to send file</div></div>}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
