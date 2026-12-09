FULL STACK DEVELOPMENT · END-TERM VIBE CODING EXAMINATION · TEAM ROUND 

## W3grads 

PROBLEM STATEMENT  ·  END-TERM 

# **02** 

### **Online Chess Arena (AI Based)** 

Play rated chess against humans in real time or against an AI that adapts to your level — then let an AI coach replay your game and explain every blunder in plain language. 

|Domain|**Gaming / EdTech**|Core challenge|**Server-authoritative real-time game,**<br>**clocks, engine analysis**|
|---|---|---|---|
|Difficulty|**Advanced**|Stack|**MERN + Socket.io**|
|Roles|**Player · Admin · (Spectator)**|Mode|**Team · Vibe coding**|



###### **IMPORTANT · Read this entire document before you write your first prompt** 

Every section is part of the evaluation. Pages, APIs, data models and rules listed as **P0 (Must Have)** are mandatory. Your team will be asked to explain any part of the code during the viva — AI-generated code you cannot explain earns no marks. 

W3Grads · For examination use only · Do not redistribute 

Full Stack Exam · End-Term 2026 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



#### **Contents** 

|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>1. Exam Instructions & Ground Rules|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 3|
|---|---|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>2. Problem Overview|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 4|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>3. Objectives — What Is Being Tested|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 4|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>4. Key Concepts & Glossary|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 5|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>5. User Roles & Permission Matrix|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 5|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>6. Example Use Case — End-to-End Walkthrough|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 6|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>7. Functional Requirements|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 7|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>8. User Flows|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 8|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>9. Pages & Screens|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 8|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>10. API Specification|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 9|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>11. Database Design (MongoDB)|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 10|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>12. Business Rules, Calculations & Edge Cases|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 12|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>13. UI / UX & Design System|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 13|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>14. Authentication & Security|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 14|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>15. Tech Stack & Libraries|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 14|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>16. Suggested Folder Structure|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 14|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>17. Team Division & Milestones|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 15|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>18. Vibe Coding Playbook|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 15|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>19. Submission Format|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 16|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>20. Evaluation Rubric (100 marks)|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 18|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>21. Hints|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 18|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>22. Common Mistakes to Avoid|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 19|
|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .<br>23. FAQ & Extra Information|.  .  .  .  .  .  .  .  .  .  .  .  .  .  .  . 19|



Page 2 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



#### **1  Exam Instructions & Ground Rules** 

This is a **team-based, vibe-coding examination** — the **End-Term** round. You are allowed — and expected — to use AI coding tools to build a **production-grade** application. The goal is not to type every line yourself; the goal is to **architect, direct, review, integrate and ship** a complete product, and to fully understand what you shipped. 

##### **1.1 What is allowed** 

- AI coding assistants: Cursor, Claude, ChatGPT, GitHub Copilot, Windsurf, v0, Bolt, Lovable, Gemini, etc. 

- Official documentation, npm packages, UI component libraries (shadcn/ui, MUI, Chakra, Aceternity, Magic UI), icon packs and free stock media. 

- Free-tier cloud services: MongoDB Atlas, Cloudinary, Vercel, Netlify, Render, Railway, Upstash Redis. 

- Discussion **within** your own team. 

##### **1.2 What is NOT allowed** 

- Cloning a complete existing project / GitHub repo / paid template and submitting it as your own. 

- Sharing code, prompts or repositories with other teams. 

- Committing secrets (API keys, DB passwords, JWT secrets) to the repository. 

- Submitting a UI-only mock where the backend, database or auth is faked (unless the PS explicitly allows a mock for that part). 

##### **1.3 Team working rules** 

- Create **one** GitHub repository per team at the start of the exam and add every member as a collaborator. 

- **Every member must commit from their own GitHub account.** Commit history is checked to verify contribution. 

- Commit early and often with meaningful messages (e.g. `feat(auth): add JWT refresh flow` ), not `final` , `asdf` or one giant commit at the end. 

- Use branches per feature ( `feature/auth` , `feature/dashboard` ) and merge via pull requests if time permits. 

- Keep a running `PROMPTS.md` file in the repo where you paste the key prompts your team used. This is part of the evaluation. 

##### **1.4 What “production-grade” means in this exam** 

|Area|Minimum expectation|
|---|---|
|**Authentication**|Signup, login, logout, protected routes, hashed passwords (bcrypt), JWT (access token; refresh token<br>is a bonus), role-based access where roles exist.|
|**Validation**|Every form validated on the client**and**every API body validated on the server (Zod / Joi /<br>express-validator). Clear inline error messages.|
|**Error handling**|Central Express error middleware, consistent JSON error shape, no raw stack traces in responses,<br>toast/inline errors on the UI.|
|**UI states**|Loading (skeletons/spinners), empty states, error states and success feedback on every data-driven<br>screen.|
|**Responsiveness**|Works on mobile (360px), tablet and desktop. No horizontal scroll.|
|**Config**|All secrets in`.env`; a complete`.env.example`committed; no hard-coded URLs.|



Page 3 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



|Area|Minimum expectation|
|---|---|
|**Code quality**|Sensible folder structure, reusable components, no dead code dumps, consistent naming,|
||ESLint/Prettier.|
|**Security basics**|CORS configured, helmet, rate limiting on auth routes, input sanitisation, authorisation checks on<br>every protected endpoint (not just hidden buttons).|
|**Data**|Seed script with realistic demo data so the evaluator can test immediately.|



###### **RULE · Viva** 

Each member will be asked to explain parts of the codebase — an API route, a schema, a component, a design decision. If nobody in the team can explain a piece of code, that feature is treated as not implemented. 

#### **2  Problem Overview** 

Chess.com and Lichess are among the most-used web apps in the world, and every part of them is a classic full-stack problem: real-time multiplayer, clocks that cannot be faked, rating systems, matchmaking queues, and heavy computation (engine analysis) that must not freeze the UI. 

Build an **Online Chess Arena** where players can (1) play **rated games against each other** in real time with chess clocks, (2) play **against an AI opponent** at different strengths, and (3) open any finished game in a **Game Review** where an engine evaluates every move and an **AI coach** explains the key mistakes in simple language. 

###### **IMPORTANT · The real challenge** 

The **server** is the referee. The client only proposes moves — the server validates legality, owns the clock, detects checkmate/stalemate/draws/timeouts and updates ratings. A client that edits its own clock or sends an illegal move over the socket must not be able to cheat. Evaluators will try. 

##### **Real-world references (research these for inspiration)** 

- Lichess (open source — study its UX, not its code), Chess.com Game Review 

- Stockfish (engine), chess.js (rules), chessground / react-chessboard (board UI) 

- Elo and Glicko-2 rating systems 

#### **3  Objectives — What Is Being Tested** 

|Skill|How it shows up in this PS|
|---|---|
|**Real-time systems**|Socket.io rooms per game, move broadcast, reconnection with full state restore, spectators.|
|**Server authority**|Move validation, clock ownership, game-end detection on the server.|
|**Algorithms**|Elo rating update, matchmaking with widening rating bands, move classification from<br>engine evals.|
|**Compute offloading**|Stockfish in a Web Worker (client) or worker process (server) so nothing blocks.|
|**AI integration**|LLM coach that explains moves using structured engine data — not hallucinated chess.|



Page 4 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



|Skill|How it shows up in this PS|
|---|---|
|**Data modelling**|Games, moves (PGN/FEN), ratings history, analysis cache.|



#### **4  Key Concepts & Glossary** 

|Term|Meaning in this application|
|---|---|
|**FEN**|One-line text describing a full board position (e.g. after each move). Used to restore a game.|
|**PGN**|Standard text format of a whole game (moves + headers). Used for export/import and review.|
|**SAN / UCI**|Move notations:`Nf3`(SAN, human) vs`g1f3`(UCI, engine).|
|**Time control**|`base+increment`, e.g.`3+2`= 3 minutes each, +2 seconds after every move.|
|**Elo rating**|Number representing strength. Starts at 1200; changes after each rated game by K × (score −<br>expected).|
|**Matchmaking queue**|Players waiting for an opponent with the same time control and a similar rating.|
|**Centipawn (cp)**|Engine evaluation unit: +100 ≈ one pawn advantage for White. Mate scores are separate.|
|**Move classification**|Best / Excellent / Good / Inaccuracy / Mistake / Blunder, based on eval loss.|
|**Accuracy %**|Single number for how close a player's moves were to the engine's best moves.|
|**Abort / Resign / Draw**<br>**offer**|Abort: no moves yet (unrated). Resign: lose. Draw offer: opponent may accept.|



#### **5  User Roles & Permission Matrix** 

Player — registered user 

- Plays rated/casual games vs humans, plays vs AI, views own history and stats, runs Game Review, chats in game, adds friends and sends challenges. 

Spectator — anyone with a live game link 

- Watches live games (read-only), sees clocks and moves, cannot chat with players. 

###### Admin 

- Sees live games and platform stats, bans/flags accounts, reviews cheat reports, voids games (ratings reverted). 

##### **Permission matrix** 

|Action|Admin|Player|Spectator|
|---|---|---|---|
|**Join matchmaking / challenge a friend**|—|✓|—|
|**Play vs AI**|—|✓|—|
|**Make a move in a game**|—|Own game, own turn|—|



Page 5 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



|Action|Admin|Player|Spectator|
|---|---|---|---|
|**Resign / offer draw / abort**|—|Own game|—|
|**In-game chat**|—|Own game|—|
|**Watch live game**|✓|✓|✓|
|**Game Review + AI coach**|✓|Any finished game|—|
|**Report a player**|—|✓|—|
|**Ban user / void game**|✓|—|—|



###### **RULE · Server-side enforcement** 

A move event from a socket that is not the player whose turn it is, or for a game that has ended, is rejected with an error event — never applied. Ratings are only changed by the server. 

#### **6  Example Use Case — End-to-End Walkthrough** 

Follow this story exactly when you record your demo video. 

- **1 Riya** (1200) and **Kabir** (1260) both click **Play → Blitz 3+2** . They are matched within 3 s (rating gap 60 ≤ 100). 

- **2** The server creates a game, assigns colours randomly (Riya White), starts Riya's clock only after her first move (abort window 20 s). 

- **3** Each move: client sends `{gameId, uci, clientTs}` → server validates with chess.js, deducts elapsed time, adds increment, broadcasts new FEN + clocks. 

- **4** At move 18 Kabir's Wi-Fi drops. His clock keeps running. He reconnects 8 s later and the board, clocks and move list are restored exactly. 

- **5** Kabir blunders his queen and resigns at move 27. Result `1-0` . Elo (K = 32): Riya +19 → 1219, Kabir −19 → 1241. 

- **6** Riya opens **Game Review** : eval graph, accuracy (Riya 81.4%, Kabir 63.2%), each move classified, move 22 marked **Blunder (−5.8)** . 

- **7** She clicks “Explain” on move 22 → the AI coach says why `Qd4??` loses the queen and what `Rd1` would have done, using the engine's best line. 

- **8** Riya then plays the AI at **Level 4** , loses, and her “vs AI” record updates separately (AI games are unrated). 

##### **Elo calculation for this example** 

|Item|Value|
|---|---|
|**Expected score Riya**|1 / (1 + 10^((1260 − 1200)/400)) =**0.4145**|
|**Riya new rating**|1200 + 32 × (1 − 0.4145) =**1218.7 → 1219**|
|**Kabir new rating**|1260 + 32 × (0 − 0.5855) =**1241.3 → 1241**|
|**Check**|Rating changes are symmetric (±18.7, stored as +19 / −19); store the exact deltas on the<br>game document.|



Page 6 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



**NOTE · Evaluators will check one game by hand** Use the formula in Section 12 and show the exact deltas on the result screen. 

#### **7  Functional Requirements** 

**P0** = must have (mandatory for passing) · **P1** = should have (needed for high marks) · **P2** = bonus. 

|ID|Requirement|Priority|
|---|---|---|
|`AUTH-1`|Signup/login/logout, JWT, protected routes; socket connections authenticated with the same JWT.|P0|
|`PLAY-1`|Matchmaking for time controls (1+0, 3+2, 5+0, 10+0); rating band ±100 widening by 50 every 10 s.|P0|
|`PLAY-2`|Server-validated moves (chess.js on server), promotion, castling, en passant; illegal moves<br>rejected.|P0|
|`PLAY-3`|Server-owned clocks with increment; timeout detection on the server even if the loser never sends<br>anything.|P0|
|`PLAY-4`|Game end: checkmate, stalemate, threefold repetition, 50-move rule, insufficient material, resign,<br>timeout, draw agreement, abort.|P0|
|`PLAY-5`|Reconnection: full state restore (FEN, move list, clocks, chat) after refresh or network drop.|P0|
|`PLAY-6`|Challenge a friend via link (casual or rated), with chosen time control and colour.|P1|
|`PLAY-7`|Draw offers, takeback requests (casual only), premoves.|P2|
|`AI-1`|Play vs AI: Stockfish (WASM in a Web Worker) with at least 6 levels (skill level + depth/movetime).|P0|
|`AI-2`|AI shows “thinking” state and never blocks the UI thread.|P0|
|`RATE-1`|Elo update per time category (bullet/blitz/rapid) after rated games; rating history stored.|P0|
|`REV-1`|Game Review: engine eval for every position, eval graph, move classification, accuracy % per side.|P0|
|`REV-2`|Analysis cached per game (computed once, reused).|P1|
|`COACH-1`|AI coach: explain a selected move in plain language using engine data (best move, eval<br>before/after, PV).|P1|
|`COACH-2`|Post-game summary: 3 key moments + 1 thing to practise.|P2|
|`SPEC-1`|Spectate live games; live games list on home page.|P1|
|`PROF-1`|Profile: ratings per category, rating graph, W/L/D, recent games, PGN export.|P0|
|`CHAT-1`|In-game chat with basic profanity filter; can be disabled.|P1|
|`ADM-1`|Admin: live games count, users, reports queue, ban, void game (revert ratings).|P1|
|`CHEAT-1`|Basic cheat signal: flag accounts whose accuracy is > 95% over 5+ rated games for admin review.|P2|
|`PUZ-1`|Puzzles generated from your own blunders (“find the move you missed”).|P2|



Page 7 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



#### **8  User Flows** 

##### **Rated game flow** 



<!-- Start of picture text -->
Rated game flow<br>1 2 3 4<br>Choose time control → Server finds opponent in Game room created, Moves: validate → clock →<br>Join queue rating band colours assigned broadcast<br>5 6 7 8<br>Game end detected on Ratings updated<br>server (transaction) Result screen + rematch Open Game Review<br>Play vs AI<br>1 2 3 4<br>Engine runs in Web Moves validated & saved Review available after<br>Select AI level & colour Worker as unrated game game<br><!-- End of picture text -->

|From|To|Who|Condition|
|---|---|---|---|
|`WAITING`|`ACTIVE`|System|Both players joined; White's clock starts after White's first|
||||move|
|`WAITING`|`ABORTED`|Player / System|No first move within 20 s, or abort before move 2 —<br>unrated|
|`ACTIVE`|`FINISHED`|System|Mate / stalemate / draw rule / timeout / resign / draw<br>agreed|
|`FINISHED`|`VOIDED`|Admin|Cheating confirmed — rating deltas reverted|



#### **9  Pages & Screens** 

Routes are suggestions; naming may differ but every screen must exist. 

|Route|Page|What it must contain|
|---|---|---|
|`/`|Home / Lobby|Quick-pair buttons per time control, Play AI, Challenge friend, live games list,<br>online players count, your ratings.|
|`/login, /signup`|Auth|Validation, show/hide password.|
|`/game/:id`|Game room|Board (drag + click moves, legal move dots, last-move highlight, check<br>highlight), both clocks (low-time red), move list (SAN), resign/draw/abort, chat,<br>connection indicator, result modal with rating change + rematch.|
|`/ai`|Play vs AI|Level slider (1–8), colour, time control; same board; engine “thinking…”<br>indicator; hint button (P2).|
|`/review/:gameId`|Game Review|Board with navigation (←/→ keys), eval bar, eval graph (click to jump), move list<br>with classification icons, accuracy cards, “Explain this move” coach panel.|



Page 8 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



|Route|Page|What it must contain|
|---|---|---|
|`/watch/:id`|Spectate|Read-only board and clocks, viewers count.|
|`/u/:username`|Profile|Rating cards per category, rating history chart, results donut, recent games<br>table, PGN download.|
|`/leaderboard`|Leaderboard|Top players per category, paginated.|
|`/admin`|Admin|KPIs (online users, live games, games today), reports queue, users table with<br>ban, void game.|



#### **10  API Specification** 

##### **API conventions (apply to every endpoint)** 

- Base URL: `/api/v1` . All request/response bodies are JSON unless uploading files ( `multipart/form-data` ). 

- Auth header: `Authorization: Bearer <accessToken>` (or an httpOnly cookie — pick one and be consistent). 

- Success shape: `{ success: true, data: ..., message?: string }` . 

- Error shape: `{ success: false, error: { code: 'VALIDATION_ERROR', message: '...', details?: [...] } }` . 

- Status codes: 200 OK, 201 Created, 400 Validation, 401 Unauthenticated, 403 Forbidden (wrong role), 404 Not found, 409 Conflict, 429 Too many requests, 500 Server error. 

- List endpoints support `?page=1&limit=20&sort=-createdAt&search=...` and return `{ items, page, limit, total, totalPages }` . 

##### **REST endpoints** 

|Method|Endpoint|Access|Purpose|
|---|---|---|---|
|`POST`|`/auth/register | /auth/login`|Public|Auth|
|`GET`|`/auth/me`|Auth|Me + ratings|
|`GET`|`/games/:id`|Public|Game state (FEN, moves, clocks, players,<br>result)|
|`GET`|`/games/:id/pgn`|Public|PGN download|
|`GET`|`/games/live`|Public|Live games list|
|`POST`|`/games/ai`|Player|Create AI game {level, colour, timeControl}|
|`POST`|`/games/ai/:id/moves`|Player|Save AI-game moves (validated server-side)|
|`POST`|`/challenges`|Player|Create friend challenge link|
|`GET`|`/games/:id/analysis`|Player|Cached analysis or 404|
|`POST`|`/games/:id/analysis`|Player|Store analysis computed by worker<br>(validated) / or enqueue server analysis|



Page 9 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



|Method|Endpoint|Access|Purpose|
|---|---|---|---|
|`POST`|`/coach/explain`|Player|{gameId, ply} → explanation text|
|`GET`|`/users/:username |`<br>`/users/:username/games`|Public|Profile + history|
|`GET`|`/leaderboard?category=blitz`|Public|Top players|
|`POST`|`/reports`|Player|Report a player for a game|
|`GET/PATC`<br>`H`|`/admin/reports | /admin/users/:id |`<br>`/admin/games/:id/void`|Admin|Moderation|



##### **Socket.io events** 

|Direction|Event|Payload / meaning|
|---|---|---|
|C → S|`queue:join / queue:leave`|`{ timeControl: "3+2", rated: true }`|
|S → C|`match:found`|`{ gameId, colour, opponent: {username, rating} }`|
|C → S|`game:join`|`{ gameId }`→ server replies`game:state`(full snapshot)|
|C → S|`game:move`|`{ gameId, uci: "e2e4", promotion?: "q", moveNo }`|
|S → C|`game:moved`|`{ san, fen, clocks: {w, b}, turn, moveNo, serverTs`<br>`}`|
|S → C|`game:error`|`{ code: "ILLEGAL_MOVE" | "NOT_YOUR_TURN" |`<br>`"GAME_OVER" }`|
|C → S|`game:resign | game:draw-offer |`<br>`game:draw-accept | game:abort`|—|
|S → C|`game:over`|`{ result: "1-0", reason: "TIMEOUT", ratingDelta:`<br>`{w: 19, b: -19} }`|
|S → C|`opponent:status`|`{ connected: false, since }`(shows “opponent<br>disconnected”)|
|both|`chat:message`|`{ gameId, text }`|



#### **11  Database Design (MongoDB)** 

##### **users** 

|Field|Type|Notes|
|---|---|---|
|`username, email`|`String`|unique, indexed|
|`passwordHash`|`String`|bcrypt, select: false|
|`role`|`enum`|PLAYER | ADMIN|



Page 10 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



|Field|Type|Notes|
|---|---|---|
|`ratings`|`Object`|{ bullet: 1200, blitz: 1200, rapid: 1200 }|
|`stats`|`Object`|{ wins, losses, draws } per category + vsAI|
|`isBanned, flagged`|`Boolean`||



##### **games** 

|Field|Type|Notes|
|---|---|---|
|`white, black`|`ObjectId → users | "AI"`|AI games store`aiLevel`|
|`timeControl`|`Object`|{ baseMs: 180000, incMs: 2000, category: "blitz" }|
|`rated, mode`|`Boolean, enum`|mode: MATCHMAKING | CHALLENGE | AI|
|`status`|`enum`|WAITING | ACTIVE | FINISHED | ABORTED | VOIDED|
|`moves`|`[Object]`|{ san, uci, fen, by, timeLeftMs, at } — append only|
|`fen, turn`|`String`|current position (denormalised for fast restore)|
|`clocks`|`Object`|{ wMs, bMs, lastMoveAt } — source of truth on the server|
|`result, endReason`|`String, enum`|1-0 | 0-1 | ½-½; CHECKMATE | TIMEOUT | RESIGN |<br>STALEMATE | REPETITION | FIFTY_MOVE | INSUFFICIENT |<br>AGREEMENT|
|`ratingBefore,`<br>`ratingDelta`|`Object`|{ w, b } — needed to void games|



##### **Other collections** 

|Collection|Key fields|
|---|---|
|`analyses`|gameId (unique), depth, evals[{ ply, cp | mate, bestUci, pv[] }], classifications[], accuracy { w, b },<br>createdAt|
|`ratinghistory`|userId, category, rating, gameId, at — for the profile chart|
|`challenges`|from, to?, token, timeControl, rated, colour, expiresAt (TTL)|
|`reports`|reporterId, reportedId, gameId, reason, status, reviewedBy|
|`chats`|gameId, messages[{ userId, text, at }]|



Page 11 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



#### **12  Business Rules, Calculations & Edge Cases** 

##### **Formulas** 

```
calculations
expected(A)   = 1 / (1 + 10 ^ ((Rb - Ra) / 400))
newRating(A)  = round(Ra + K * (score - expected(A)))   // score 1 / 0.5 / 0
K             = 40 if gamesPlayed < 30, else 20 (or 32 flat - document your choice)
// clock (server)
elapsed       = now - clocks.lastMoveAt
mover.timeLeft = mover.timeLeft - elapsed + incMs        // if timeLeft - elapsed <= 0 -> TIMEOUT
clocks.lastMoveAt = now
// move classification (eval loss from mover's point of view, in pawns)
loss = evalBefore(best) - evalAfter(played)
Best <= 0.05 | Excellent <= 0.2 | Good <= 0.5 | Inaccuracy <= 1.0 | Mistake <= 2.0 | Blunder > 2.0
// accuracy per move (Lichess-style, winning-chances based)
winPct(cp) = 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)
moveAcc    = 103.1668 * exp(-0.04354 * (winBefore - winAfter)) - 3.1669   // clamp 0..100
```

##### **Rules** 

- The server never trusts client time. Clock deduction uses server timestamps only. 

- Run a server timer per active game (or a single ticker scanning `ACTIVE` games every 250 ms) so a player who closes the tab still loses on time. 

- Each move is processed **sequentially per game** (in-memory lock / queue keyed by gameId) so two quick events can't corrupt the state. 

- A move includes `moveNo` ; if it doesn't match the server's expected ply, reject as stale (protects against double-sends). 

- Rating updates for both players happen in **one MongoDB transaction** together with setting the game to FINISHED. 

- Insufficient material vs timeout: if the player with time left cannot mate (e.g. lone king), the result is a draw, not a win. 

- AI games are always unrated. Analysis is computed once per game and cached. 

- The AI coach receives only structured facts (FEN, played move, best move, PV, eval before/after). Prompt it to never invent moves not in the PV. 

##### **Edge cases you must handle** 

|Scenario|Expected behaviour|
|---|---|
|**Both players send a move at the same**<br>**time**|Only the side to move is accepted; the other gets`NOT_YOUR_TURN`.|
|**Player refreshes mid-game**|`game:state`restores everything; clock kept running during the refresh.|



Page 12 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



|Scenario|Expected behaviour|
|---|---|
|**Opponent disconnected > 60 s**|Show countdown; on expiry the connected player can claim the win (P1) or the<br>clock simply runs out.|
|**Same user opens the game in two tabs**|Both tabs stay in sync; moves from either tab are valid; no double-processing.|
|**Pawn reaches last rank without**<br>**promotion piece**|Reject until promotion piece provided; UI shows promotion picker.|
|**Queue: one player waiting alone for 60 s**|Band widens to ±400; offer “Play AI instead”.|
|**Engine analysis of a 120-move game**|Runs in a worker with progress %, UI usable during analysis, result cached.|
|**Banned user tries to join queue**|403 with message; socket disconnected.|



#### **13  UI / UX & Design System** 

Theme: **focused, wooden-modern** . Dark UI so the board pops; nothing animated near the board except the moved piece. 





<!-- Start of picture text -->
Background Surface<br>#161512 #262421<br>App shell Panels, move list<br>Light square Dark square<br>#EEEED2 #769656<br>Board Board<br>Accent Danger / low time<br>#F5A524 #E5484D<br>Buttons, highlights Clock < 10 s, blunders<br><!-- End of picture text -->

|Element|Guideline|
|---|---|
|**Board**|Responsive square (min 320px), drag & click-to-move, legal move dots, last move + check highlight,<br>flip board, piece animation 150 ms.|
|**Clocks**|Large tabular digits; tenths shown under 10 s; active clock highlighted; low-time sound (toggle).|
|**Review**|Eval bar beside board, eval graph below, classification icons (!! ! ?! ? ??) with colours, keyboard<br>navigation.|
|**Feedback**|Sounds for move, capture, check, game end (toggle). Toasts for draw offers. Connection badge<br>(green/amber/red).|
|**Mobile**|Board full width, clocks above and below the board, move list collapsible.|



##### **Design principles to follow** 

- **Zero lag feeling** — show the moved piece immediately (optimistic), roll back if the server rejects. 

- **Time is sacred** — clocks must never jump unexpectedly; sync from server timestamps. 

- **Explain, don't just score** — the review must tell the player _why_ , not only show numbers. 

- **Accessibility** — move list readable by screen readers; colour is never the only signal for classifications. 

Page 13 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



#### **14  Authentication & Security** 

- bcrypt, JWT; Socket.io handshake verifies the JWT ( `io.use` middleware) and attaches `userId` to the socket. 

- Every socket handler checks: user is a player of this game, it is their turn, game is ACTIVE. 

- Rate-limit socket events per connection (e.g. max 10 moves/s, 2 chat messages/s). 

- Never send hidden information (e.g. internal flags) in `game:state` . 

- Chat text is escaped; profanity filter; mute option. 

- helmet, CORS to your frontend origin, express-rate-limit on `/auth/*` . 

#### **15  Tech Stack & Libraries** 

|Layer|Required|Recommended libraries|
|---|---|---|
|**Frontend**|React (Vite) or Next.js|react-chessboard or chessground, chess.js, Zustand/Redux, Tailwind, Recharts<br>(eval graph), howler (sounds)|
|**Engine**|Stockfish|`stockfish`npm (WASM) in a Web Worker; optionally a server worker pool for<br>analysis|
|**Backend**|Node.js + Express +<br>Socket.io|chess.js (server validation), Mongoose, zod, socket.io rate limiter|
|**Realtime scale**|—|Redis adapter for Socket.io (P2, multiple instances)|
|**AI coach**|Any LLM API|Gemini / OpenAI / Groq / Claude|
|**Deploy**|—|Render/Railway (sockets need a long-running server — not serverless),<br>Vercel/Netlify frontend, Atlas|



#### **16  Suggested Folder Structure** 

```
repository layout
```

- `chess-arena/ ├─ client/src/ │  ├─ components/   board/, clock/, movelist/, review/ (EvalBar, EvalGraph) │  ├─ workers/      stockfish.worker.js │  ├─ pages/        Lobby, Game, PlayAI, Review, Profile, Admin │  └─ socket.js └─ server/src/ ├─ models/       User, Game, Analysis, RatingHistory, Report ├─ realtime/     index.js (io + auth), game.handlers.js, queue.handlers.js ├─ services/     game.service.js (apply move, end detection), clock.service.js, │                matchmaking.service.js, rating.service.js, coach.service.js ├─ routes/ controllers/ middlewares/ validators/ └─ scripts/seed.js` 

Page 14 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



```
server/.env.example
PORT=5000
MONGO_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/chess
JWT_SECRET=change_me
CLIENT_URL=http://localhost:5173
AI_API_KEY=
ELO_K=32
ABORT_WINDOW_MS=20000
```

#### **17  Team Division & Milestones** 

|Role in team|Owns|
|---|---|
|**Realtime lead**|Socket auth, game handlers, per-game lock, clocks, reconnection, spectating|
|**Game logic**|Matchmaking, end-condition detection, Elo + transactions, AI game saving|
|**Frontend lead**|Board UX, clocks, game room, lobby, sounds, mobile layout|
|**Analysis / AI**|Stockfish worker, review page, classification + accuracy, AI coach|
|**Everyone**|Edge cases, seed games, README, demo video|



|Phase|Share of time|Done when…|
|---|---|---|
|**0. Plan**|~5%|SPEC.md, event list agreed|
|**1. Foundation**|~15%|Auth, socket auth, board renders, chess.js on both sides|
|**2. Core game**|~35%|Matchmaking → validated moves → server clocks → game end → ratings|
|**3. AI & review**|~20%|Play vs AI, analysis worker, review page|
|**4. Polish**|~15%|Reconnect, spectate, coach, profile charts|
|**5. Ship**|~10%|Deploy, README, video|



#### **18  Vibe Coding Playbook** 

##### **How to vibe-code this well (general)** 

- **1 Plan before you prompt.** Spend the first slice of time agreeing on the data models, the API list and the page list (this document already gives you most of it). Paste them into a `SPEC.md` in the repo so every AI session can read it. 

- **2 Scaffold first, features second.** Get an empty frontend talking to an empty backend talking to MongoDB, deployed, before building features. 

- **3 One feature per prompt.** Ask for the schema, then the route, then the UI. Giant “build the whole app” prompts produce code that breaks in ten places. 

Page 15 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



- **4 Give the AI context.** Attach the relevant files and the spec. Tell it your stack, folder structure and conventions explicitly. 

- **5 Review every diff.** Read what the AI wrote. Run it. Test the unhappy paths (wrong password, empty form, unauthorised role, network drop). 

- **6 Commit after every working step** so you can roll back when a prompt breaks something. 

##### **Starter prompts (adapt, don't copy blindly)** 

```
PROMPTS.md (examples)
```

```
PROMPT 1 - Game service
```

```
"Write game.service.js applyMove(gameId, userId, uci, moveNo). Load game, check
ACTIVE, player's turn, moveNo matches. Use chess.js to validate. Compute clocks
from server time (deduct elapsed, add increment, detect timeout). Detect all end
conditions. Persist with an atomic update conditioned on the previous ply count.
Return the event payload. Pure helpers must be unit-tested."
```

```
PROMPT 2 - Per-game lock
```

```
"Add a tiny in-memory async queue keyed by gameId so handlers for the same game
run one at a time. Explain the limitation with multiple server instances."
```

```
PROMPT 3 - Stockfish worker
```

```
"Create stockfish.worker.js that loads the stockfish WASM build, accepts
{fen, depth} messages and posts back {bestmove, cp|mate, pv}. Then a React hook
useEngine() with a promise API and cancellation."
```

```
PROMPT 4 - Coach
"Given {fenBefore, played, best, pv, evalBefore, evalAfter}, write a prompt that
explains the mistake for a 1200 player in <= 80 words. Forbid moves not in pv."
```

#### **19  Submission Format** 

Submit the following through the form / channel announced by your instructor before the deadline. Late or incomplete submissions are penalised. 

|#|Deliverable|Details|
|---|---|---|
|1|GitHub repository|Public (or shared with the evaluator). Default branch must contain the final code. Every<br>team member must appear in the commit history.|
|2|README.md|Use the template below. Must include setup steps that work on a fresh machine.|
|3|.env.example|Every variable your app reads, with a one-line comment explaining it. No real secrets.|
|4|Live deployment|Frontend + backend URLs (Vercel / Netlify / Render / Railway). If deployment is not possible,<br>a flawless local setup is mandatory.|
|5|Demo video (3–5 min)|Screen recording with voice-over covering every P0 feature end-to-end. Upload to Google<br>Drive / YouTube (unlisted) and share the link.|
|6|Test credentials|One account per role, listed in the README (e.g.`admin@demo.com / Admin@123`).|
|7|PROMPTS.md|The 10–20 most important prompts your team used, in order, with a one-line note on what<br>each produced.|



Page 16 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



|#|Deliverable|Details|
|---|---|---|
|8|Two-browser demo|In the video, play a full blitz game between two browsers including a disconnect + reconnect<br>mid-game, and a timeout loss.|
|9|Anti-cheat proof|Show an illegal move sent directly over the socket (dev tools) being rejected by the server.|
|10|Postman / socket docs|REST collection + a table of every socket event with payloads.|



##### **README.md template** 

```
README.md
# <Project Name>  —  PS 02 | Team <Team Name>
## Team
| Name | Roll No. | GitHub | Primary responsibility |
|------|----------|--------|------------------------|
## Live Links
- Frontend: https://...
- Backend : https://...
- Demo video: https://...
## Tech Stack
React/Next.js, Node.js, Express, MongoDB, ... (list every major library)
## Features
- [x] P0 feature 1
- [x] P0 feature 2
- [ ] P2 bonus feature (not done)
## Architecture
Short paragraph + diagram/screenshot of how the pieces talk to each other.
## Local Setup
1. git clone ... && cd ...
2. cd server && npm install && cp .env.example .env     # fill values
3. npm run seed && npm run dev
4. cd ../client && npm install && npm run dev
## Test Credentials
admin@demo.com / Admin@123      (role: admin)
## API Documentation
Link to Postman collection / Swagger, or a table of endpoints.
## Known Limitations
Be honest. What does not work yet?
```

Page 17 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



#### **20  Evaluation Rubric (100 marks)** 

|Criterion|What evaluators check|Marks|
|---|---|---|
|**Real-time game engine**|Validated moves, sync between clients, all end conditions|18|
|**Clocks & server authority**|Server-owned clocks, increment, timeout without client, illegal/out-of-turn rejected|15|
|**Matchmaking & ratings**|Queue with widening band, Elo correct, transaction, history chart|12|
|**Play vs AI**|Levels feel different, worker (no UI freeze), saved games|10|
|**Game Review & coach**|Eval graph, classifications, accuracy, grounded explanations|13|
|**Reconnection & spectate**|Exact restore after refresh/drop, spectators read-only|8|
|**UI / UX quality**|Board feel, clocks, mobile, sounds, states|8|
|**Code, deploy & docs**|Structure, socket event docs, README, live links|8|
|**Viva & PROMPTS.md**|Every member can explain their part|8|
|**Bonus (max +10)**|Puzzles from blunders, premoves, Redis adapter, cheat flagging, post-game summary|+10|



#### **21  Hints** 

###### **TIP · Hint 1 — One function owns the truth** 

Write `applyMove()` as the only way a game changes. Socket handlers, AI games and tests all call it. If the logic lives in three places, the clocks will disagree. 

###### **TIP · Hint 2 — Store timestamps, not ticking numbers** 

Don't decrement clocks every second in the database. Store `timeLeft` and `lastMoveAt` ; the remaining time is always `timeLeft − (now − lastMoveAt)` for the side to move. Clients render it locally from the last server snapshot. 

###### **TIP · Hint 3 — Engine at depth 12–14 is enough** 

For review, depth 12–14 per position runs in a few seconds per game in WASM. Analyse in a worker, post progress, then save the result so nobody pays the cost twice. 

Page 18 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term 

PROBLEM STATEMENT 02 Online Chess Arena (AI Based) 



#### **22  Common Mistakes to Avoid** 

- Validating moves only in the browser — anyone can send any move over the socket. 

- Clocks running in the client with `setInterval` and trusted by the server. 

- Running Stockfish on the main thread — the board freezes while the AI thinks. 

- Updating one player's rating and crashing before the other's (no transaction). 

- Losing the game state on refresh because it only lived in React state. 

- Letting the LLM “analyse” the position by itself — it will invent moves. Feed it engine output. 

#### **23  FAQ & Extra Information** 

|Question|Answer|
|---|---|
|**Can we use chess.js and a board**<br>**library?**|Yes. The rules library is allowed; the server-authority, clocks and systems around it are<br>what we evaluate.|
|**Server-side or client-side Stockfish?**|Client WASM worker is fine for P0. A server worker pool is a good P2.|
|**Elo or Glicko-2?**|Elo is enough. Glicko-2 is a bonus if you can explain it.|
|**Can we deploy sockets on Vercel?**|No — use Render/Railway/Fly for the Socket.io server.|
|**How much seed data?**|6+ users across rating ranges, 20+ finished games (with PGN) so profiles and reviews<br>have content.|



Page 19 of 19 

W3Grads · Full Stack Vibe Coding Examination · End-Term
