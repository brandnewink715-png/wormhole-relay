import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
function generateRoomId() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let id = '';
  for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}
export default function App() {
  const [roomInput, setRoomInput] = useState('');
  const [nickname, setNickname] = useState(() => localStorage.getItem('wh-nickname') || '');
  const navigate = useNavigate();
  const goToRoom = (roomId) => {
    if (nickname.trim()) localStorage.setItem('wh-nickname', nickname.trim());
    const name = nickname.trim() || 'User-' + Math.random().toString(36).slice(2, 6);
    navigate('/room/' + roomId + '?nick=' + encodeURIComponent(name));
  };
  const handleJoin = (e) => { e.preventDefault(); if (roomInput.trim()) goToRoom(roomInput.trim().toLowerCase()); };
  return (
    <div className="home">
      <div className="logo">&#127371;&#65039;</div>
      <h1 className="title">Wormhole Relay</h1>
      <p className="subtitle">Open a wormhole. Share anything.</p>
      <div className="home-card">
        <label>Nickname</label>
        <input type="text" placeholder="pick a name..." value={nickname} onChange={e => setNickname(e.target.value)} className="nickname-input"/>
        <button className="btn" onClick={() => goToRoom(generateRoomId())} style={{marginTop:'0.5rem'}}>Create new room</button>
        <div className="or-divider">or</div>
        <label>Join existing room</label>
        <form onSubmit={handleJoin}>
          <div className="input-row">
            <input type="text" placeholder="room code..." value={roomInput} onChange={e => setRoomInput(e.target.value)}/>
            <button type="submit" className="btn btn-ghost">Join</button>
          </div>
        </form>
      </div>
      <p style={{marginTop:'2rem',fontSize:'0.75rem',color:'var(--text-dim)',zIndex:1,textAlign:'center',lineHeight:1.6}}>
        No signup needed &middot; Messages auto-delete in 24h &middot; Self-hosted &amp; open source
      </p>
    </div>
  );
}
