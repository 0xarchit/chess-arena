/**
 * GameChat — in-game chat panel.
 * Props:
 *   messages   [{ userId, username, text, at }]
 *   onSend     (text) => void
 *   disabled   bool
 *   currentUserId string
 */
import { useState, useEffect, useRef } from 'react';
import styles from './GameChat.module.css';

const PROFANITY = ['badword1', 'badword2']; // extend as needed

function filter(text) {
  let out = text;
  PROFANITY.forEach(w => {
    out = out.replace(new RegExp(`\\b${w}\\b`, 'gi'), '***');
  });
  return out;
}

export default function GameChat({ messages = [], onSend, disabled = false, currentUserId }) {
  const [text, setText] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend?.(filter(trimmed));
    setText('');
  }

  return (
    <div className={styles.chat}>
      <div className={styles.header}>Chat</div>
      <div className={styles.messages} role="log" aria-live="polite" aria-label="Game chat">
        {messages.map((m, i) => (
          <div
            key={i}
            className={`${styles.msg} ${m.userId === currentUserId ? styles.mine : styles.theirs}`}
          >
            <span className={styles.username}>{m.username}:</span>
            <span className={styles.text}>{filter(m.text)}</span>
          </div>
        ))}
        {messages.length === 0 && <p className={styles.empty}>No messages yet</p>}
        <div ref={bottomRef} />
      </div>
      <form className={styles.form} onSubmit={handleSubmit}>
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={disabled ? 'Chat disabled' : 'Type a message…'}
          disabled={disabled}
          maxLength={200}
          aria-label="Chat message input"
        />
        <button type="submit" disabled={disabled || !text.trim()} className={styles.sendBtn}>
          Send
        </button>
      </form>
    </div>
  );
}
