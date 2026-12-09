import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import ToastContainer from './components/ToastContainer.jsx'
import Lobby from './pages/Lobby.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import Profile from './pages/Profile.jsx'
import Leaderboard from './pages/Leaderboard.jsx'
import NotImplemented from './pages/NotImplemented.jsx'
import GameRoom from './pages/GameRoom.jsx'
import WatchRoom from './pages/WatchRoom.jsx'

export default function App() {
  return (
    <>
      <ToastContainer />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<RequireAuth><Lobby /></RequireAuth>} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/u/:username" element={<Profile />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route
            path="/game/:id"
            element={<RequireAuth><GameRoom /></RequireAuth>}
          />
          <Route path="/watch/:id" element={<WatchRoom />} />
          <Route path="/review/:gameId" element={<NotImplemented owner="Frontend 3 (AI review)" />} />
          <Route path="/ai" element={<NotImplemented owner="Frontend 3 (Play vs AI)" />} />
          <Route path="*" element={<NotImplemented owner="nobody" />} />
        </Route>
      </Routes>
    </>
  )
}
