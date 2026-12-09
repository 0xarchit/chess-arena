# Online Chess Arena

Read [ps.md](ps.md) for the project requirements and prioritize P0 features.

## Ownership

| Directory | Owner | Scope |
| --- | --- | --- |
| `frontend/` | Teammate | Chess UI, player flows, and integration with the backend and local AI. |
| `backend/` | Teammate | API, persistence, and server-authoritative multiplayer, including move validation, clocks, and ratings. |
| `localai/` | Project owner | Browser-side WASM engine in a Web Worker for unrated Player vs AI games. The project owner develops this component independently. |

Work in the directory assigned by your developer. Coordinate shared interface changes with the relevant owner before editing another area.

## Branch workflow

- Keep `main` working and ready to use at all times.
- Create a separate branch from `main` for each change. Verify the change works before merging it into `main`.
- Keep commit messages short and professional. Include AI attribution or co-author trailers only when explicitly requested.
