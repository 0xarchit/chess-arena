const W = [{ t:'q', l:'♕', n:'Queen' },{ t:'r', l:'♖', n:'Rook' },{ t:'b', l:'♗', n:'Bishop' },{ t:'n', l:'♘', n:'Knight' }];
const B = [{ t:'q', l:'♛', n:'Queen' },{ t:'r', l:'♜', n:'Rook' },{ t:'b', l:'♝', n:'Bishop' },{ t:'n', l:'♞', n:'Knight' }];

export default function PromotionPicker({ color = 'w', onSelect, onCancel }) {
  const pieces = color === 'w' ? W : B;
  return (
    <div onClick={onCancel} style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:10, borderRadius:'4px' }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label="Choose promotion piece"
        style={{ background:'#262421', border:'1px solid #3d3a37', borderRadius:'12px', padding:'20px 24px', display:'flex', flexDirection:'column', alignItems:'center', gap:'12px' }}>
        <p style={{ color:'#9e9b97', fontSize:'13px' }}>Promote pawn to:</p>
        <div style={{ display:'flex', gap:'8px' }}>
          {pieces.map(p => (
            <button key={p.t} onClick={() => onSelect(p.t)} aria-label={p.n} title={p.n}
              style={{ width:'56px', height:'56px', fontSize:'36px', background:'#302e2b', border:'2px solid #3d3a37', borderRadius:'8px', color:'#e8e8e8', display:'flex', alignItems:'center', justifyContent:'center', padding:0 }}>
              {p.l}
            </button>
          ))}
        </div>
        <button onClick={onCancel} style={{ fontSize:'12px', color:'#9e9b97', background:'transparent', padding:'4px 8px' }}>Cancel</button>
      </div>
    </div>
  );
}
