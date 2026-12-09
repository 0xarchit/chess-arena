import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import Lobby from './pages/Lobby.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import Profile from './pages/Profile.jsx'
import Leaderboard from './pages/Leaderboard.jsx'
import JoinChallenge from './pages/JoinChallenge.jsx'
import LiveRoom from './pages/LiveRoom.jsx'
import AiPlay from './pages/AiPlay.jsx'
import GameReview from './pages/GameReview.jsx'
import Admin from './pages/Admin.jsx'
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
        <Route path="/challenge/:token" element={<JoinChallenge />} />
        <Route path="/game/:id" element={<RequireAuth><LiveRoom /></RequireAuth>} />
        <Route path="/review/:gameId" element={<RequireAuth><GameReview /></RequireAuth>} />
        <Route path="/ai" element={<RequireAuth><AiPlay /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
        <Route path="/watch/:id" element={<LiveRoom spectator />} />
        <Route path="*" element={<NotImplemented owner="nobody" />} />
      </Route>
    </Routes>
  )
}
