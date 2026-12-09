import { useEffect, useRef } from 'react';

export default function MoveList({ moves = [], currentPly = null }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.scrollIntoView({ block:'nearest', behavior:'smooth' }); }, [currentPly, moves.length]);

  const pairs = [];
  for (let i = 0; i < moves.length; i += 2)
    pairs.push({ w: moves[i], b: moves[i+1], n: Math.floor(i/2)+1 });

  return (
    <div style={{ flex:1, overflowY:'auto', padding:'8px 4px', display:'flex', flexDirection:'column', gap:'2px', fontSize:'14px' }}>
      {pairs.map(({ w, b, n }) => (
        <div key={n} style={{ display:'grid', gridTemplateColumns:'28px 1fr 1fr', gap:'4px', alignItems:'center', padding:'2px 4px' }}>
          <span style={{ color:'#9e9b97', fontSize:'12px', textAlign:'right' }}>{n}.</span>
          <span ref={currentPly === (n-1)*2 ? ref : null}
            style={{ padding:'3px 6px', borderRadius:'4px', fontFamily:'Courier New,monospace', background: currentPly===(n-1)*2 ? '#f5a524' : 'transparent', color: currentPly===(n-1)*2 ? '#000' : '#e8e8e8', fontWeight: currentPly===(n-1)*2 ? 700 : 400 }}>
            {w?.san ?? '…'}
          </span>
          {b && <span ref={currentPly===(n-1)*2+1 ? ref : null}
            style={{ padding:'3px 6px', borderRadius:'4px', fontFamily:'Courier New,monospace', background: currentPly===(n-1)*2+1 ? '#f5a524' : 'transparent', color: currentPly===(n-1)*2+1 ? '#000' : '#e8e8e8', fontWeight: currentPly===(n-1)*2+1 ? 700 : 400 }}>
            {b.san}
          </span>}
        </div>
      ))}
      {!moves.length && <p style={{ color:'#9e9b97', fontSize:'13px', padding:'8px', textAlign:'center' }}>No moves yet</p>}
    </div>
  );
}
