import { useState, useEffect, useRef } from 'react';

function fmt(ms) {
  if (ms <= 0) return '0:00.0';
  const s = Math.floor(ms / 1000), m = Math.floor(s / 60), sec = s % 60;
  if (ms < 10000) return `${m}:${String(sec).padStart(2,'0')}.${Math.floor((ms%1000)/100)}`;
  return `${m}:${String(sec).padStart(2,'0')}`;
}

export default function Clock({ msLeft, serverTs, active, lowTimeMs = 10000, label }) {
  const [display, setDisplay] = useState(msLeft);
  const raf = useRef(null);

  useEffect(() => {
    if (!active) { setDisplay(msLeft); return; }
    const tick = () => { const r = Math.max(0, msLeft - (Date.now() - serverTs)); setDisplay(r); if (r > 0) raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [active, msLeft, serverTs]);

  const low = display < lowTimeMs && display > 0;
  return (
    <div style={{
      display:'flex', flexDirection:'column', alignItems:'flex-end',
      padding:'8px 16px', background: low ? '#2a1414' : active ? '#2a2614' : '#302e2b',
      border: `2px solid ${low ? '#e5484d' : active ? '#f5a524' : '#3d3a37'}`,
      borderRadius:'8px', minWidth:'110px',
      animation: low ? 'pulse 1s ease-in-out infinite' : 'none',
    }}>
      {label && <span style={{ fontSize:'11px', color:'#9e9b97', textTransform:'uppercase', letterSpacing:'0.5px', marginBottom:'2px' }}>{label}</span>}
      <span style={{ fontSize:'28px', fontFamily:'Courier New,monospace', fontWeight:700, color: low ? '#e5484d' : '#e8e8e8', letterSpacing:'1px' }}>
        {fmt(display)}
      </span>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.75} }`}</style>
    </div>
  );
}
