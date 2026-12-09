# Frontend Task 2 — Live Game & Spectating

Owned by: **Task 2 developer**

## What's here

| Path | Description |
|---|---|
| `src/pages/GameRoom.jsx` | `/game/:id` — full live game room |
| `src/pages/WatchRoom.jsx` | `/watch/:id` — read-only spectate page |
| `src/components/ChessBoard.jsx` | Reusable board (drag/click, legal dots, highlights, promotion picker, read-only mode) |
| `src/components/Clock.jsx` | Live countdown clock with low-time pulse |
| `src/components/MoveList.jsx` | SAN move list with active-move highlight |
| `src/components/ConnectionBadge.jsx` | Socket connection status indicator |
| `src/components/GameChat.jsx` | In-game chat with profanity filter |
| `src/components/ResultModal.jsx` | Game-over modal with result, rating delta, rematch & review links |
| `src/hooks/useGameRoom.js` | All Socket.IO game-room logic (snapshot restore, moves, reconnect) |
| `src/hooks/useWatchRoom.js` | Socket.IO spectate logic |
| `src/lib/socket.js` | Singleton socket client + send helpers |
| `src/lib/api.js` | REST client |
| `src/context/SessionContext.jsx` | JWT session provider (handoff to Task 1) |
| `src/pages/stubs/` | Temporary lobby & login stubs (Task 1 replaces these) |

## Run

```bash
cd frontend/task2
npm install
cp .env.example .env   # set VITE_API_BASE_URL and VITE_SOCKET_URL
npm run dev            # http://localhost:5173
```

## Handoff to Task 1

Task 1 owns `SessionContext` — it can replace `src/context/SessionContext.jsx` and the stub pages.
The board component interface is exported for Task 3 (AI / review): `<ChessBoard fen orientation onMove readOnly lastMove checkSquare pendingMove />`.
