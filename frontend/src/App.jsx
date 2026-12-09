import { Routes, Route, Navigate } from 'react-router-dom';
import { useSession } from './context/SessionContext.jsx';
import NavBar from './components/NavBar.jsx';
import ToastContainer from './components/ToastContainer.jsx';

// Pages — Task 2 owns these
import GameRoom from './pages/GameRoom.jsx';
import WatchRoom from './pages/WatchRoom.jsx';

// Stubs for other tasks (Task 1 / Task 3 will replace these)
import LobbyStub from './pages/stubs/LobbyStub.jsx';
import LoginStub from './pages/stubs/LoginStub.jsx';

function ProtectedRoute({ children }) {
  const { token } = useSession();
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <>
      <NavBar />
      <ToastContainer />
      <Routes>
        {/* Task 1 owns these — stubs keep routing intact */}
        <Route path="/"         element={<LobbyStub />} />
        <Route path="/login"    element={<LoginStub />} />
        <Route path="/signup"   element={<LoginStub />} />

        {/* Task 2 — Live game & spectating */}
        <Route
          path="/game/:id"
          element={
            <ProtectedRoute>
              <GameRoom />
            </ProtectedRoute>
          }
        />
        <Route path="/watch/:id" element={<WatchRoom />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
