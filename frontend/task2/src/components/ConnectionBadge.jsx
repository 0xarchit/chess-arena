const LABELS = { connected:'Connected', reconnecting:'Reconnecting…', disconnected:'Disconnected' };
const COLORS  = { connected:'#4caf50',  reconnecting:'#f5a524',       disconnected:'#e5484d' };

export default function ConnectionBadge({ status = 'connected' }) {
  return (
    <div title={LABELS[status]} style={{ display:'inline-flex', alignItems:'center', gap:'5px', fontSize:'12px', color:'#9e9b97', padding:'3px 8px', borderRadius:'20px', background:'#302e2b', border:'1px solid #3d3a37' }}>
      <span style={{ width:'8px', height:'8px', borderRadius:'50', background: COLORS[status], flexShrink:0, animation: status==='reconnecting' ? 'blink 1s ease infinite' : 'none' }} />
      {LABELS[status]}
      <style>{`@keyframes blink{0%,100%{opacity:1}50%{opacity:0.3}}`}</style>
    </div>
  );
}
