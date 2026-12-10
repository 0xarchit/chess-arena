import { lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import RequireAuth from './components/RequireAuth.jsx'
import Lobby from './pages/Lobby.jsx'
import Landing from './pages/Landing.jsx'
import { useSession } from './auth/SessionContext.jsx'
import { LoadingState } from './components/States.jsx'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import Profile from './pages/Profile.jsx'
import Leaderboard from './pages/Leaderboard.jsx'
import JoinChallenge from './pages/JoinChallenge.jsx'
import LiveRoom from './pages/LiveRoom.jsx'
import NotImplemented from './pages/NotImplemented.jsx'
import PlayerAccount from './pages/PlayerAccount.jsx'
import RecoverAccount from './pages/RecoverAccount.jsx'

const AiPlay = lazy(() => import('./pages/AiPlay.jsx'))
const GameReview = lazy(() => import('./pages/GameReview.jsx'))
const Admin = lazy(() => import('./pages/Admin.jsx'))

export default function App() {
  const { user, restoring } = useSession()

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={restoring ? <LoadingState label="Restoring session…" /> : user ? <Lobby /> : <Landing />} />
        <Route path="/login" element={<Login key="player" />} />
        <Route path="/admin/login" element={<Login key="admin" admin />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/recover" element={<RecoverAccount />} />
        <Route path="/account" element={<RequireAuth><PlayerAccount /></RequireAuth>} />
        <Route path="/u/:username" element={<Profile />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/join/:token" element={<JoinChallenge />} />
        <Route path="/challenge/:token" element={<JoinChallenge />} />
        <Route path="/game/:id" element={<RequireAuth><LiveRoom /></RequireAuth>} />
        <Route path="/review/:gameId" element={<RequireAuth><GameReview /></RequireAuth>} />
        <Route path="/ai" element={<RequireAuth><AiPlay /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth signInPath="/admin/login"><Admin /></RequireAuth>} />
        <Route path="/watch/:id" element={<LiveRoom spectator />} />
        <Route path="*" element={<NotImplemented owner="nobody" />} />
      </Route>
    </Routes>
  )
}
