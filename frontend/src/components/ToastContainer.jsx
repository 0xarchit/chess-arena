/**
 * ToastContainer + useToast hook.
 * Usage: import { useToast } from '../components/ToastContainer';
 *        const toast = useToast();
 *        toast.success('Move accepted');
 *        toast.error('Illegal move');
 *        toast.info('Draw offered');
 */
import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import ReactDOM from 'react-dom';
import styles from './ToastContainer.module.css';

const ToastContext = createContext(null);

let _addToast = null;

export function useToast() {
  const ctx = useContext(ToastContext);
  if (ctx) return ctx;
  // Fallback for components outside provider
  return {
    success: (msg) => _addToast?.({ type: 'success', msg }),
    error:   (msg) => _addToast?.({ type: 'error',   msg }),
    info:    (msg) => _addToast?.({ type: 'info',     msg }),
  };
}

let _id = 0;

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  const add = useCallback(({ type, msg }) => {
    const id = ++_id;
    setToasts(prev => [...prev, { id, type, msg }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  useEffect(() => { _addToast = add; return () => { _addToast = null; }; }, [add]);

  const portal = document.getElementById('toast-root') || document.body;

  return ReactDOM.createPortal(
    <ToastContext.Provider value={{ success: m => add({ type:'success', msg:m }), error: m => add({ type:'error', msg:m }), info: m => add({ type:'info', msg:m }) }}>
      {toasts.map(t => (
        <div key={t.id} className={`${styles.toast} ${styles[t.type]}`} role="alert">
          {t.msg}
        </div>
      ))}
    </ToastContext.Provider>,
    portal
  );
}
