/**
 * LobbyStub — placeholder for Task 1 (Lobby and accounts).
 * Task 1 will replace this with the full lobby implementation.
 */
import { useSession } from '../../context/SessionContext.jsx';
import { connectSocket, joinQueue, leaveQueue } from '../../lib/socket.js';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './Stubs.module.css';

const TIME_CONTROLS = ['1+0', '3+2', '5+0', '10+0'];

export default function LobbyStub() {
  const { user, token } = useSession();
  const navigate = useNavigate();
  const [searching, setSearching] = useState(false);
  const [currentTc, setCurrentTc] = useState(null);

  useEffect(() => {
    if (!token) return;
    const socket = connectSocket(token);

    function onMatchFound({ gameId }) {
      setSearching(false);
      navigate(`/game/${gameId}`);
    }

    socket.on('match:found', onMatchFound);
    return () => socket.off('match:found', onMatchFound);
  }, [token, navigate]);

  function handleJoinQueue(tc) {
    if (!token) { navigate('/login'); return; }
    setCurrentTc(tc);
    setSearching(true);
    joinQueue(tc, true);
  }

  function handleCancel() {
    leaveQueue();
    setSearching(false);
    setCurrentTc(null);
  }

  return (
    <div className={styles.page}>
      <h1>Chess Arena</h1>
      <p className={styles.sub}>
        {user ? `Welcome, ${user.username}` : 'Please log in to play.'}
      </p>

      {searching ? (
        <div className={styles.searching}>
          <span className={styles.spinner} />
          <p>Searching for opponent ({currentTc})…</p>
          <button onClick={handleCancel}>Cancel</button>
        </div>
      ) : (
        <div className={styles.tcGrid}>
          {TIME_CONTROLS.map(tc => (
            <button key={tc} className={styles.tcBtn} onClick={() => handleJoinQueue(tc)}>
              ♟ {tc}
            </button>
          ))}
        </div>
      )}

      {!user && (
        <div className={styles.authLinks}>
          <a href="/login">Login</a> · <a href="/signup">Sign Up</a>
        </div>
      )}
    </div>
  );
}
