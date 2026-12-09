import { Link, useNavigate } from 'react-router-dom';
import { useSession } from '../context/SessionContext.jsx';
import styles from './NavBar.module.css';

export default function NavBar() {
  const { user, clearSession } = useSession();
  const navigate = useNavigate();

  function handleLogout() {
    clearSession();
    navigate('/login');
  }

  return (
    <nav className={styles.nav}>
      <Link to="/" className={styles.brand}>♟ Chess Arena</Link>
      <div className={styles.links}>
        {user ? (
          <>
            <Link to={`/u/${user.username}`} className={styles.link}>{user.username}</Link>
            <button className={styles.logoutBtn} onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login" className={styles.link}>Login</Link>
            <Link to="/signup" className={styles.link}>Sign Up</Link>
          </>
        )}
      </div>
    </nav>
  );
}
