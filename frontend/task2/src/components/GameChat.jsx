import { useState, useEffect, useRef } from 'react';

const FILTER = ['badword1', 'badword2'];
const clean  = t => FILTER.reduce((s,w) => s.replace(new RegExp(`\\b${w}\\b`,'gi'),'***'), t);

export default function GameChat({ messages = [], onSend, disabled = false, currentUserId }) {
  const [text, setText] = useState('');
  const bottom = useRef(null);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior:'smooth' }); }, [messages.length]);

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'220px', border:'1px solid #3d3a37', borderRadius:'8px', overflow:'hidden', background:'#262421' }}>
      <div style={{ padding:'6px 12px', fontSize:'12px', fontWeight:600, color:'#9e9b97', background:'#302e2b', borderBottom:'1px solid #3d3a37', textTransform:'uppercase', letterSpacing:'0.5px' }}>Chat</div>
      <div style={{ flex:1, overflowY:'auto', padding:'8px 10px', display:'flex', flexDirection:'column', gap:'4px' }} role="log" aria-live="polite">
        {messages.map((m,i) => (
          <div key={i} style={{ display:'flex', gap:'6px', fontSize:'13px', flexWrap:'wrap' }}>
            <span style={{ color: m.userId===currentUserId ? '#7ec8a0' : '#f5a524', fontWeight:600, flexShrink:0 }}>{m.username}:</span>
            <span style={{ color:'#e8e8e8', wordBreak:'break-word' }}>{clean(m.text)}</span>
          </div>
        ))}
        {!messages.length && <p style={{ color:'#9e9b97', fontSize:'12px', textAlign:'center', padding:'12px 0' }}>No messages yet</p>}
        <div ref={bottom} />
      </div>
      <form onSubmit={e => { e.preventDefault(); const t=text.trim(); if(t&&!disabled){onSend?.(clean(t));setText('');} }} style={{ display:'flex', gap:'6px', padding:'6px 8px', borderTop:'1px solid #3d3a37' }}>
        <input value={text} onChange={e=>setText(e.target.value)} placeholder={disabled?'Chat disabled':'Type a message…'} disabled={disabled} maxLength={200} style={{ flex:1, fontSize:'13px', padding:'5px 8px' }} />
        <button type="submit" disabled={disabled||!text.trim()} style={{ background:'#f5a524', color:'#000', fontWeight:600, fontSize:'13px', padding:'5px 10px', borderRadius:'8px', flexShrink:0 }}>Send</button>
      </form>
    </div>
  );
}
