import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import Lobby from './pages/Lobby.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import Profile from './pages/Profile.jsx'
import Leaderboard from './pages/Leaderboard.jsx'
import JoinChallenge from './pages/JoinChallenge.jsx'
import NotImplemented from './pages/NotImplemented.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<RequireAuth><Lobby /></RequireAuth>} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/u/:username" element={<Profile />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/join/:token" element={<JoinChallenge />} />
        {/* Owned by Frontend 2 / Frontend 3 — route placeholders so links resolve */}
        <Route path="/game/:id" element={<NotImplemented owner="Frontend 2 (live game)" />} />
        <Route path="/review/:gameId" element={<NotImplemented owner="Frontend 3 (AI review)" />} />
        <Route path="/ai" element={<NotImplemented owner="Frontend 3 (Play vs AI)" />} />
        <Route path="/watch/:id" element={<NotImplemented owner="Frontend 2 (spectate)" />} />
        <Route path="*" element={<NotImplemented owner="nobody" />} />
      </Route>
    </Routes>
  )
}
