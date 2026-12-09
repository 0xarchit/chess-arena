import { useState, useCallback, useEffect } from 'react';
import ReactDOM from 'react-dom';

let _add = null;
let _id  = 0;

export function toast(type, msg) { _add?.({ type, msg }); }

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);
  const add = useCallback(({ type, msg }) => {
    const id = ++_id;
    setToasts(p => [...p, { id, type, msg }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 4000);
  }, []);
  useEffect(() => { _add = add; return () => { _add = null; }; }, [add]);

  const colors = { success: '#1e3a1e', error: '#3a1a1a', info: '#1a2a3a' };
  const borders = { success: '#4caf50', error: '#e5484d', info: '#4a8abf' };

  const portal = document.getElementById('toast-root') || document.body;
  return ReactDOM.createPortal(
    toasts.map(t => (
      <div key={t.id} role="alert" style={{
        padding:'10px 16px', borderRadius:'8px', fontSize:'14px', pointerEvents:'auto',
        boxShadow:'0 4px 16px rgba(0,0,0,0.4)', background: colors[t.type],
        border: `1px solid ${borders[t.type]}`, color:'#e8e8e8', maxWidth:'320px',
        animation:'slideIn 0.2s ease',
      }}>{t.msg}</div>
    )),
    portal
  );
}
