/**
 * ConnectionBadge — shows green/amber/red dot for socket connection state.
 * Props: status 'connected' | 'reconnecting' | 'disconnected'
 */
import styles from './ConnectionBadge.module.css';

const LABELS = {
  connected:    'Connected',
  reconnecting: 'Reconnecting…',
  disconnected: 'Disconnected',
};

export default function ConnectionBadge({ status = 'connected' }) {
  return (
    <div className={`${styles.badge} ${styles[status]}`} title={LABELS[status]}>
      <span className={styles.dot} />
      <span className={styles.label}>{LABELS[status]}</span>
    </div>
  );
}
