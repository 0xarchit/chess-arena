/**
 * Clock — displays a chess clock that ticks in real time.
 *
 * Props:
 *   msLeft      number   Milliseconds remaining (server snapshot value)
 *   serverTs    number   Unix ms timestamp when msLeft was recorded
 *   active      bool     Whether this side's clock is currently running
 *   lowTimeMs   number   Threshold for red highlight (default 10 000)
 */
import { useState, useEffect, useRef } from 'react';
import styles from './Clock.module.css';

function formatMs(ms) {
  if (ms <= 0) return '0:00.0';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (ms < 10_000) {
    // Show tenths under 10 s
    const tenths = Math.floor((ms % 1000) / 100);
    return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function Clock({ msLeft, serverTs, active, lowTimeMs = 10_000, label }) {
  const [display, setDisplay] = useState(msLeft);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!active) {
      setDisplay(msLeft);
      return;
    }

    const tick = () => {
      const elapsed = Date.now() - serverTs;
      const remaining = Math.max(0, msLeft - elapsed);
      setDisplay(remaining);
      if (remaining > 0) rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [active, msLeft, serverTs]);

  const isLow = display < lowTimeMs && display > 0;

  return (
    <div className={`${styles.clock} ${active ? styles.active : ''} ${isLow ? styles.low : ''}`}>
      {label && <span className={styles.label}>{label}</span>}
      <span className={styles.time} aria-label={`${label ?? ''} clock: ${formatMs(display)}`}>
        {formatMs(display)}
      </span>
    </div>
  );
}
