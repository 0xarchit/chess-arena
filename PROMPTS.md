# Prompts

## Premium Chess Arena frontend redesign

# CHESS ARENA — COMPLETE PREMIUM UI/UX & GAMEPLAY EXPERIENCE OVERHAUL

Act as an elite gaming UI/UX designer, senior frontend engineer, creative developer, motion designer, and chess application specialist.

You are working inside my EXISTING full-stack project, Chess Arena, built according to the attached PS02 — Online Chess Arena (AI Based) problem statement.

I am extremely dissatisfied with the current visual quality. The application currently looks like a generic CRUD dashboard instead of a premium competitive chess gaming platform.

Your task is to completely transform the existing application into a visually stunning, immersive, polished, production-grade chess gaming experience.

This is NOT a minor styling update. This is a complete frontend design and interaction overhaul.

## 1. Understand the existing project before changing anything

First, inspect:

- The entire existing repository and frontend architecture.
- The attached problem statement PDF, including all P0, P1 and P2 requirements.
- The attached screenshots showing the current poor UI.
- Existing components, routes, APIs, Socket.io events, authentication, chess logic, Stockfish integration and database connections.
- Existing chessboard rendering and piece movement implementation.

Identify visual, usability, animation and functional problems.

Preserve all working functionality. Do not unnecessarily rewrite the backend or replace working integrations.

The problem statement is the source of truth for functionality and evaluation.

Implement changes in logical phases, validating each phase before proceeding.

Do not stop after providing a design plan. Actually implement the redesign in the repository.

## 2. Creative direction

Create an original visual identity inspired by the quality of:

- Premium AAA strategy games.
- Chess.com's gameplay usability.
- Lichess's responsiveness and clarity.
- Modern esports gaming platforms.
- Cinematic luxury chess photography.
- High-end interactive gaming websites.

Do not directly clone any existing website.

The overall experience should feel like entering a prestigious digital chess arena, not opening an administrative dashboard.

The design must communicate intelligence, competition, mastery, strategy and prestige.

Use a sophisticated wooden-modern dark aesthetic with carefully controlled cinematic depth.

Avoid excessive cyberpunk neon, childish cartoon graphics and unnecessary visual noise.

## 3. Complete design system

Use the problem statement's official palette as the foundation:

- Main background: #161512
- Surface: #262421
- Light board square: #EEEED2
- Dark board square: #769656
- Primary accent: #F5A524
- Danger: #E5484D

Enhance this palette with warm charcoal, champagne gold, ivory, subtle bronze and deep forest-green tones.

Create reusable design tokens for typography, spacing, colors, elevation, borders, shadows and animation timings.

Use:

- Space Grotesk or a similar premium display font for headings.
- Inter or Manrope for interface text.
- Tabular monospaced digits for clocks and ratings.
- Strong editorial typography.
- Carefully designed visual hierarchy.
- Subtle material textures.
- Refined metallic accents.
- Realistic depth and ambient shadows.
- Intentional asymmetrical layouts where appropriate.
- Custom iconography using Lucide icons and original chess illustrations.

Do not use emojis as primary UI icons.

Do not make every component look like the same rounded rectangular card.

Avoid excessive glassmorphism, random gradients, generic AI-generated dashboard aesthetics and oversized empty sections.

Every screen must feel like part of the same premium gaming product.

## 4. Completely redesign the application shell

Replace the boring navigation and page structure.

Create a compact, premium gaming navigation system with:

- Custom Chess Arena brand identity using a knight or crown motif.
- Play Arena.
- Play vs AI.
- Live Games.
- Leaderboard.
- Profile.
- Settings.
- Admin navigation for authorized admins only.

Include a polished player identity section with avatar, rating and online status.

Use a compact sidebar on desktop where appropriate and responsive navigation on mobile.

During active gameplay, use a distraction-free game layout.

Remove oversized generic footers from gameplay and authenticated dashboard screens.

Use the available viewport efficiently.

## 5. Redesign the home lobby into a gaming arena

The lobby should create an immediate visual WOW factor.

Create a cinematic hero section featuring a high-quality three-dimensional chess knight, king or chessboard composition.

Hero copy:

ENTER THE ARENA

Every move matters.

Challenge real players, master your strategy and rise through the ranks.

Primary CTA: Find a Match

Secondary CTA: Challenge AI

Use optimized original 3D renders, properly licensed assets, or lightweight Three.js / React Three Fiber visuals if compatible with the existing stack.

The decorative hero should have subtle lighting, realistic material quality and optional pointer-based parallax.

Provide a static fallback for low-performance devices.

Do not let decorative 3D rendering interfere with gameplay performance.

Redesign the quick-pairing section into visually distinct game-mode cards:

- Bullet — 1+0
- Blitz — 3+2
- Blitz — 5+0
- Rapid — 10+0

Each mode should have a unique visual identity, meaningful icon, time control, rating and clear interaction feedback.

Create a compact player overview showing real ratings, current rank where available, recent performance and match history.

Redesign the Live Games section with:

- Player versus player presentation.
- Ratings.
- Time controls.
- Live indicators.
- Spectator count.
- Miniature board previews derived from actual game state.
- Watch Game action.

If no games are live, show a designed empty state with a chess illustration and meaningful CTA.

Never fabricate live games or online player counts.

## 6. Premium matchmaking experience

Replace plain loading text with an immersive matchmaking interface.

When a player enters the queue:

- Display an elegant searching animation.
- Show selected game mode.
- Show the player's actual rating.
- Show elapsed search time.
- Display the current rating search range using real matchmaking state or the documented widening rules.
- Provide a clear Cancel Search button.

Preserve the required initial ±100 rating band, widening by 50 every 10 seconds.

After 60 seconds, offer Play AI instead.

When an opponent is found, create a short cinematic VS introduction with both player identities, ratings and assigned colors.

Keep the introduction brief and non-blocking. It must not delay gameplay or interfere with the server's abort window or clocks.

## 7. CHESSBOARD — THE MOST IMPORTANT PART OF THIS REDESIGN

The chessboard is the central product experience.

The current chess pieces look flat, generic and visually unappealing.

Replace the existing low-quality pieces with a beautiful, consistent, high-resolution chess piece set.

Do not use Unicode chess characters as the primary pieces.

Use custom SVG pieces or properly licensed high-quality rendered chess assets.

Visual style:

- Classic Staunton-inspired silhouettes.
- White pieces with polished ivory or ceramic material.
- Black pieces with deep ebony or charcoal material.
- Subtle realistic highlights.
- Clear separation between white and black pieces.
- Consistent perspective.
- Soft contact shadows.
- Balanced piece sizes.
- Excellent readability at every screen size.

Create a premium 2.5D chessboard experience.

Keep the board perfectly aligned, square and easy to read from a top-down gameplay perspective.

Use the required green and ivory board as the default.

Optional walnut, marble or tournament themes may be added through settings, provided the default remains compliant with the problem statement.

Add a refined board frame, subtle depth and clean coordinate labels.

Do not use a tilted perspective that makes squares difficult to identify.

Do not turn the actual playable board into an unnecessarily heavy WebGL scene.

Prioritize precise chess interactions over decorative complexity.

## 8. Chess piece movement — non-negotiable

The movement of every chess piece must be clearly visible, smooth, natural and satisfying.

Pieces must NEVER appear to teleport from one square to another during normal play.

Implement approximately 150ms piece movement animations as specified in the problem statement.

When a pawn moves from e2 to e4, the user must visibly see the same pawn travel from e2 to e4.

This applies to:

- Player moves.
- Opponent moves.
- Stockfish moves.
- Captures.
- Castling.
- En passant.
- Pawn promotion.
- Game review navigation.

Use the existing board library's animation support if it works reliably.

If it does not, implement a reusable animation layer using stable piece identities and GPU-accelerated CSS transforms or a compatible motion library.

Do not recreate the entire board DOM on every move.

Do not remount pieces because of clock updates or unrelated React state changes.

For click-to-move:

1. Highlight the selected piece.
2. Show all legal destination squares.
3. Animate the piece from the source square to the destination.
4. Highlight the previous and current squares.
5. Reconcile the optimistic visual move with the authoritative server response.

For drag-and-drop:

- The piece must follow the pointer accurately.
- Lift it visually using a subtle shadow.
- Clearly indicate valid destinations.
- Snap smoothly into the destination square.
- Animate invalid drops back to the original square.

For captures:

- Move the attacking piece naturally.
- Remove the captured piece at the correct moment.
- Update captured-piece indicators.
- Play the appropriate capture sound.

For castling:

- Animate both the king and rook to their correct destinations.

For en passant:

- Animate the pawn and remove the captured pawn from its actual square.

For promotion:

- Show a premium, accessible promotion picker.
- Allow queen, rook, bishop and knight selection.
- Submit the correct promotion move.
- Replace the pawn with the selected piece after validation.

Prevent duplicate animations when the optimistic move is acknowledged by the server.

Handle stale move numbers, rapid consecutive moves, rejected moves, board flipping and reconnection correctly.

On reconnection, restore the authoritative snapshot directly rather than replaying obsolete animations.

Keep logical game state separate from presentation and animation state.

The animation system must never determine chess legality or clock state.

## 9. Board interaction feedback

Implement:

- Clearly visible legal move dots.
- Capture target indicators.
- Selected-square highlighting.
- Last-move source and destination highlighting.
- Check highlighting on the threatened king.
- Board flip.
- Accurate captured-piece display.
- Material advantage indicator derived from actual board state.
- Smooth mouse and touch interactions.
- Accessible square labels and keyboard interactions where feasible.

Use static highlights around the active board.

Do not add particles, floating objects, continuous glow animations, screen shake or distracting ambient animations near the active board.

The problem statement explicitly requires a focused gameplay environment.

## 10. Redesign the game room

Create a professional tournament-style gameplay layout.

The board must dominate the screen.

Desktop layout:

- Large chessboard in the main gameplay area.
- Opponent identity and clock above the board.
- Current player identity and clock below the board.
- Compact right-side match control panel.

The match panel should contain:

- Game mode and time control.
- Rated or casual status.
- Current turn.
- Connection status.
- Scrollable SAN move history.
- Captured pieces.
- Resign.
- Offer draw.
- Abort when allowed.
- Chat where supported.
- Sound settings.
- Board settings.

Make move history readable, interactive and visually organized.

Do not use a giant empty card containing only a few lines of text.

The game screen should fit comfortably within common laptop and desktop viewports without unnecessary page scrolling.

## 11. Premium chess clocks

Redesign the clocks to look like professional digital tournament clocks.

Requirements:

- Large, highly readable tabular digits.
- Clearly highlighted active clock.
- Inactive clock with subdued contrast.
- Red low-time state below 10 seconds.
- Display tenths of a second below 10 seconds.
- Optional low-time sound.
- Clear disconnected and reconnecting indicators.

Clock rendering must be derived from server timestamps and authoritative snapshots.

Never introduce independent client-side clock authority.

Clock updates must not cause chess pieces or the entire board to rerender unnecessarily.

Animations must not delay move submission, increment application or timeout detection.

## 12. Redesign Play vs AI

Do not immediately dump the player into a generic board against Stockfish.

Create a dedicated AI opponent selection experience.

Provide eight visually distinct AI difficulty levels, for example:

1. Apprentice
2. Rookie
3. Strategist
4. Challenger
5. Tactician
6. Expert
7. Master
8. Grandmaster

Each level should include:

- A distinct chess-themed avatar or illustration.
- Difficulty indicator.
- Short description.
- Actual engine strength configuration.

Do not claim official Elo equivalents unless they are properly calibrated.

Allow selection of:

- AI difficulty.
- White, Black or Random.
- Time control.

Provide a prominent Start Battle action.

During gameplay, display an elegant static or unobtrusive thinking indicator away from the board.

Stockfish must continue running inside a Web Worker.

The UI must remain responsive while the engine calculates.

Ensure AI levels have genuinely different strengths, not just different labels.

AI games must remain unrated and update the separate AI game record.

## 13. Cinematic game result experience

The existing plain “0-1 checkmate” result is unacceptable.

Create a premium result modal for:

- Victory.
- Defeat.
- Draw.
- Checkmate.
- Timeout.
- Resignation.
- Aborted games.

Use appropriate visual hierarchy, chess illustrations and restrained motion.

For rated games, show:

- Final result.
- Exact end reason.
- Previous rating.
- New rating.
- Actual rating delta.
- Opponent identity.

For AI and casual games, clearly show that the match is unrated.

Provide:

- Review Game.
- Rematch where supported.
- New Game.
- Return to Arena.

Keep the final board position visible.

Do not display fabricated accuracy or rating changes.

Any celebration effects must occur only after gameplay ends and must respect reduced-motion settings.

## 14. Game Review — make this a flagship feature

Create an impressive professional chess analysis workspace.

The Game Review page should feel like a premium personal chess coach.

Include:

- Interactive chessboard.
- Evaluation bar beside the board.
- Evaluation graph below the board.
- Clickable graph points.
- Previous and next move controls.
- First and last move controls.
- Keyboard arrow navigation.
- White and Black accuracy cards.
- Classified move history.
- Best-move visualization.
- Played-move visualization.
- AI coach explanation panel.

Use distinct classification icons and accessible labels for:

- Best.
- Excellent.
- Good.
- Inaccuracy.
- Mistake.
- Blunder.

Use the problem statement's actual classification and accuracy formulas.

When the user selects a move, synchronize the board, evaluation bar, graph and move list.

Animate adjacent move transitions smoothly.

For non-adjacent graph jumps, restore the correct position without misleading piece movement.

Display a polished analysis progress state with real progress while Stockfish processes the game.

Keep the UI responsive during analysis.

Reuse cached analysis when available.

The AI coach must explain:

- What the player did.
- Why the move was good or bad.
- What the engine recommends.
- The relevant tactical or positional lesson.

Coach explanations must be grounded in actual FEN, played move, best move, evaluation and principal variation data.

Never invent engine evaluations, accuracy values or chess lines.

If analysis or AI coaching is unavailable, show an honest error state and retry action.

## 15. Leaderboard — esports Hall of Fame

Replace the boring plain table with a competitive ranking experience.

Create a Hall of Fame section featuring the actual top three players.

Use:

- Gold, silver and bronze podium treatments.
- Premium player avatars.
- Rank emblems.
- Actual ratings.
- Strong visual hierarchy.

Below the podium, create a clean, paginated ranking table.

Support Bullet, Blitz and Rapid filters.

Highlight the current player's row when present.

Display the current player's overall rank only if the backend provides or can correctly calculate it.

Do not invent ranks, leagues, rating trends or player statistics.

## 16. Player profile — gaming identity

Transform the profile page into a premium player career dashboard.

Include:

- Player banner.
- Avatar and username.
- Player rating overview.
- Bullet, Blitz and Rapid rating cards.
- Rating history chart.
- Win/loss/draw donut chart.
- Separate AI performance.
- Recent match history.
- Game review actions.
- PGN download.

Add rank or progression visuals only when backed by actual ratings and clearly documented thresholds.

Avoid fake XP, fake achievements, fake streaks and artificial progression systems.

If a player has no match history, show a thoughtfully designed onboarding state instead of a blank chart.

Make every chart responsive, interactive and readable.

## 17. Challenge a friend

Replace the current oversized form with a polished challenge creation experience.

Include:

- Visual time-control selection.
- White, Black and Random color cards.
- Rated or casual selection.
- Clear invitation creation CTA.
- Copy invitation link.
- Copy success feedback.
- Waiting state.
- Challenge expiration or failure feedback.

Preserve existing invitation-link functionality and server validation.

## 18. Authentication, spectator and admin screens

Redesign login and signup with a premium split-screen layout and cinematic chess artwork.

Include proper validation, show/hide password, loading states and meaningful error feedback.

Redesign the spectator page with:

- Read-only board.
- Live clocks.
- Player identities.
- Move history.
- Viewer count.
- Clear spectator status.

Spectators must never be able to submit moves or player-only actions.

Redesign the admin panel using the same visual system, but prioritize moderation clarity and efficiency over decorative gaming visuals.

Include the required KPIs, reports, user moderation, ban and void-game actions with proper permissions and confirmations.

## 19. Sound design

Implement a coherent chess sound system:

- Piece movement.
- Capture.
- Check.
- Low time.
- Game start.
- Game end.

Use subtle, premium wooden chess sounds instead of harsh arcade effects.

Use properly licensed or original audio assets.

Prevent duplicate sounds when optimistic moves are acknowledged.

Provide a global sound toggle and persist the user's preference.

Respect browser autoplay restrictions.

## 20. Motion and interaction design

Use Motion / Framer Motion, CSS transitions or the existing animation library where appropriate.

Use motion intentionally:

- Page transitions.
- Button press feedback.
- Card hover feedback.
- Matchmaking.
- Opponent introduction.
- Result modal.
- Lobby hero.
- Chess piece transitions.

Keep interface transitions approximately 150–250ms.

Keep chess piece movement approximately 150ms.

Avoid animating every component.

Respect prefers-reduced-motion.

Never block user interaction while decorative animations run.

Target smooth 60 FPS gameplay on capable devices, with graceful fallback on slower hardware.

## 21. Mobile responsiveness

The entire application must work beautifully at:

- 360px mobile.
- 390px mobile.
- 768px tablet.
- 1024px laptop.
- 1440px desktop.
- 1920px desktop.

On mobile:

- Board uses the available width.
- Board remains square and at least 320px where viewport permits.
- Opponent clock above.
- Player clock below.
- Move history collapsible.
- Game actions accessible.
- Touch drag-and-drop works correctly.
- Promotion picker fits the viewport.
- No horizontal overflow.
- No accidental page scrolling while dragging pieces.

Do not simply shrink the desktop dashboard.

Design the mobile gameplay experience intentionally.

## 22. Functional integrity — absolutely mandatory

Do not sacrifice functionality for visuals.

Preserve and verify:

- MERN architecture.
- Existing JWT authentication.
- Socket.io authentication.
- Server-authoritative move validation.
- Server-owned clocks and increments.
- All required chess end conditions.
- Matchmaking rating bands.
- Elo calculations and rating transactions.
- Reconnection and full state restoration.
- Stockfish Web Worker.
- AI game persistence.
- Analysis caching.
- PGN export.
- Role-based permissions.
- Existing REST API and Socket.io contracts.

The server must remain the referee.

Never trust client timestamps for authoritative clocks.

Never accept illegal moves because of animation state.

Never introduce mock data to disguise missing functionality.

Do not remove mandatory features to simplify the redesign.

If a required feature is missing, identify it and implement it properly using the existing architecture where feasible.

Prioritize P0, then P1, then P2.

## 23. Engineering quality and performance

Build reusable components such as:

- AppShell
- ArenaHero
- GameModeCard
- PlayerIdentity
- AnimatedChessBoard
- ChessPiece
- ChessClock
- CapturedPieces
- MatchmakingOverlay
- PromotionPicker
- GameResultModal
- MoveHistory
- EvalBar
- EvalGraph
- AccuracyCard
- CoachPanel
- LeaderboardPodium
- RatingHistoryChart

Adapt these names to the existing repository conventions.

Avoid unnecessary dependencies and overengineering.

Use memoization where appropriate.

Lazy-load decorative 3D assets and heavy analysis components.

Keep clock rendering isolated from board rendering.

Clean up socket listeners, workers, timers and animations.

Ensure no memory leaks, duplicated events or stale subscriptions.

Use real loading, empty, error and success states.

Ensure keyboard accessibility, sufficient contrast and accessible labels.

All implementation must remain understandable enough for a student to explain during the examination viva.

## 24. Testing and visual quality assurance

After implementation, run the application and inspect every redesigned page in the browser.

Use browser automation or Playwright if available.

Do not claim visual quality or functionality without testing.

Verify:

- Pawn movement is visibly animated from source to destination.
- Opponent and Stockfish moves animate correctly.
- Drag-and-drop is accurate.
- Invalid moves return to the original square.
- Captures work.
- Castling works.
- En passant works.
- Promotion works.
- Board flipping works.
- Clocks do not reset or jump due to UI changes.
- Two browser clients remain synchronized.
- Disconnect and reconnect restore the correct state.
- Illegal and stale socket moves are rejected.
- Game results and Elo deltas are correct.
- Game review navigation is synchronized.
- AI calculations do not freeze the UI.
- Mobile layout has no overflow.
- All existing routes and functional buttons work.
- Production build succeeds.
- No unexpected console errors.

Capture screenshots of the completed lobby, game room, AI selection, game review, leaderboard and profile at desktop and mobile sizes.

Review those screenshots critically and iterate if the application still looks like a generic dashboard.

## 25. Execution priority

Execute in this order:

Phase 1: Audit existing project and establish the new design system.

Phase 2: Rebuild the chessboard rendering, piece movement and gameplay interactions.

Phase 3: Redesign the game room and clocks.

Phase 4: Redesign the lobby, matchmaking and AI opponent selection.

Phase 5: Redesign game review and AI coaching.

Phase 6: Redesign leaderboard, profile, challenge, auth, spectator and admin screens.

Phase 7: Responsive design, sound, accessibility and performance.

Phase 8: Functional testing, browser screenshots and final visual polish.

Complete and verify each phase before moving forward.

## 26. Final deliverables

Provide:

- Fully implemented redesigned application.
- Summary of modified files.
- Explanation of the chess piece animation architecture.
- Before-and-after screenshots where available.
- Test results.
- Remaining limitations or blockers.
- Updated README where necessary.
- Updated PROMPTS.md with this prompt and a short implementation summary.
- Concise viva-ready explanation of major technical decisions.

Do not claim that unfinished features are complete.

Do not merely provide sample components or a conceptual redesign.

Implement the changes in the actual project.

The final product should look like a professionally designed, premium chess gaming platform that could realistically compete with established chess products in visual quality and interaction polish.

The most important acceptance criterion is this:

When I open the website, it should immediately feel like a real competitive chess game. When I move a pawn, knight, bishop or any other piece, I must clearly see it move smoothly across the board. Every interaction must feel deliberate, responsive and satisfying.

Make the application visually exceptional without compromising chess correctness, performance or problem statement compliance.

Start by inspecting the existing repository, then execute the redesign.

## Implementation summary

The redesign builds on the existing React routes, authoritative game snapshots, Socket.IO clock and move events, and Stockfish Web Worker. It updates the lobby, match room, AI play, review, account screens, and moderation. The live-game preview fields are delivered through a separate backend PR.

---

<!-- 0xarchit prompt-records: main-agent and parallel-side-agent -->

# Main Agent Prompt

**By:** 0xarchit

## Prompt 1 — Problem Statement Review (Read-Only)

**Intent:** Understand the examination brief and establish the implementation priorities before making changes.

**Prompt:**

> Please review `ps.md` for the Online Chess Arena project (PS 02) in read-only mode. Do not modify any files. Summarize the document's structure and content, including the project overview, P0/P1/P2 functional requirements, user roles, REST API and Socket.IO contracts, MongoDB design, game and rating rules, UI requirements, submission deliverables, and evaluation rubric.

**Constraints applied:** Read-only access; findings grounded in the project brief.

**Outcome produced:** A structured baseline of the required features, with P0 requirements, role permissions, gameplay rules, real-time events, Elo calculations, and rubric priorities identified for implementation.

---

## Prompt 2 — Local Browser AI Implementation

**Intent:** Build the browser-side chess engine as an isolated, testable component.

**Prompt:**

> Implement the local chess AI under `localai/` using Stockfish WebAssembly inside a Web Worker. Provide a clean UCI bridge, handle engine initialization and cancellation, keep computation off the main thread, and restrict the feature to unrated Player-vs-AI games. Add a minimal validation interface and commit the work on a separate branch once the core engine flow is functional.

**Constraints applied:** Keep the initial work inside `localai/`; prioritize working engine logic over production UI styling.

**Outcome produced:** A browser-side WASM engine component with a worker boundary, test interface, and branch-based progress commits ready for later frontend integration.

---

## Prompt 3 — Backend Gap Audit and Completion

**Intent:** Determine what remains missing from the server implementation and complete the required backend work.

**Prompt:**

> Compare the current `backend/` implementation with `ps.md` and produce a gap list of missing server features. Implement the remaining requirements using Express, Mongoose, MongoDB, JWT authentication, Zod validation, Socket.IO, and the configured environment variables. Cover server-authoritative moves and clocks, matchmaking, challenges, Elo and rating history, game history, moderation, and consistent API error handling. Use separate branches and focused commits.

**Constraints applied:** Implement real features and remaining requirements rather than placeholder tests or mock behavior.

**Outcome produced:** A backend feature audit, prioritized implementation list, and completed server work organized through reviewable commits and pull requests.

---

## Prompt 4 — Git Integration and History Cleanup

**Intent:** Reconcile parallel work safely while preserving clear ownership and reviewable history.

**Prompt:**

> Use the GitHub CLI to reconcile the required pull requests. Resolve conflicts, preserve attribution with an appropriate co-author trailer, merge through GitHub, and pull the synchronized `main` branch locally. Split the large frontend change into atomic commits and verify the final repository state.

**Constraints applied:** Do not rewrite `PROMPTS.md`; use GitHub-based merges where requested and resolve conflicts carefully.

**Outcome produced:** Reconciled branches, clean attribution, atomic commit history, and a locally synchronized `main` branch.

---

## Prompt 5 — Frontend Integration Verification

**Intent:** Verify frontend behavior against the actual backend contract and close functional gaps.

**Prompt:**

> Audit the React frontend against the backend REST and Socket.IO contracts. Fix mismatches in authentication payloads, rating-history rendering, PGN responses, matchmaking feedback, time-control selection, lobby layout, and friend management permissions. Ensure aborted rated games are not displayed as Rated in profile history when Elo updates are skipped. Run the frontend tests and production build after the fixes.

**Constraints applied:** Preserve existing working flows while correcting integration and display inconsistencies.

**Outcome produced:** Frontend API and socket mismatches resolved, friendship permissions made symmetric, aborted-game status corrected, and verification completed with tests and a production build.

---

## Prompt 6 — Frontend Visual Redesign

**Intent:** Improve the product's visual quality and usability without changing the core game contract.

**Prompt:**

> Rework the landing page and interior screens into a cohesive chess-focused interface with 3D-style motion and clear visual hierarchy. Remove the drag-to-rotate hint, improve the login page and demo-account autofill behavior, add a favicon, make the lobby responsive without oversized side panels, and replace generic loading text with accessible chess-themed animated loaders.

**Constraints applied:** Keep the interface usable on desktop and mobile; avoid unnecessary changes to game logic.

**Outcome produced:** A more polished landing experience, updated authentication and lobby screens, favicon support, responsive sponsored layouts, and chess-themed loading states.

---

## Prompt 7 — Architecture and Stack Documentation

**Intent:** Document the implemented system clearly for contributors and evaluators.

**Prompt:**

> Update `README.md` to open-source quality. Add a technology-stack table and a collapsible Architecture section containing Mermaid diagrams for the data-flow diagram, high-level design, and low-level design. Document the actual MERN and Socket.IO architecture, MongoDB persistence, browser WASM engine, Valkey usage, observability, and deployment topology.

**Constraints applied:** Diagrams and documentation must describe the real implementation rather than an intended architecture.

**Outcome produced:** A complete project README with stack details, architecture diagrams, operational notes, and clear explanations of where Valkey and the browser engine are used.

---

## Prompt 8 — Production Hardening

**Intent:** Prepare the application for safer deployment and lower operational risk.

**Prompt:**

> Implement the approved production-hardening plan. Validate asset requests against the configured `CLIENT_URL`, source demo credentials from environment variables, support Backblaze B2 configuration using the `B2_` prefix, replace the email provider with Maileroo using environment configuration, wire OpenTelemetry variables, exclude unused Stockfish assets from the production build, support real admin provisioning, and connect backup and restore Healthchecks. Keep secrets out of version control and configure CI variables through GitHub Actions.

**Constraints applied:** No hardcoded credentials; preserve local development behavior while tightening production defaults.

**Outcome produced:** Origin-protected static assets, environment-driven demo credentials, Backblaze B2 and Maileroo support, telemetry wiring, admin provisioning, backup verification hooks, and a leaner production Docker build.

---

## Prompt 9 — System Design and Production Plan

**Intent:** Turn the remaining backlog and production ideas into an actionable, dependency-aware plan.

**Prompt:**

> Create `__local__/plan.md` with a practical free-tier production plan for Railway and Aiven Valkey. Include the remaining `ps.md` backlog items such as premoves and engine hints, caching and rate-limiting improvements, deployment reliability, observability, admin-panel improvements, and implementation order with dependencies. Prefer services without restrictive monthly limits and keep Railway as the primary hosting platform.

**Constraints applied:** Use free-tier or low-cost services; make the plan practical for the project's scope.

**Outcome produced:** A phased production-readiness plan covering architecture, reliability, caching, rate limiting, observability, admin tooling, and game-feature backlog.

---

## Prompt 10 — Match Privacy and Operational Visibility

**Intent:** Make public watching an explicit user choice and improve operational visibility without breaking free-tier hosting constraints.

**Prompt:**

> Implement private-by-default match visibility with explicit player controls and intentional public live watching. Ensure visibility changes invalidate public listings and revoke spectator access. Evaluate Railway and OpenTelemetry metrics for Grafana Cloud without adding polling that prevents Railway from sleeping. Add a public live-games preview showing three games and a separate view for all live games.

**Constraints applied:** Privacy must be enforced by the backend; observability must not keep an idle Railway service awake.

**Outcome produced:** Match visibility controls with invalidation and spectator enforcement, a three-game live preview with a full listing dialog, and an observability approach aligned with Railway's request-driven hosting model.

---

## Prompt 11 — Platform-Wide Token-Bucket Rate Limiting

**Intent:** Protect shared backend resources under concurrent traffic while remaining resilient during cache outages.

**Prompt:**

> Design and implement a platform-wide token-bucket rate limiter backed by Aiven Valkey and `@redis/client`. Use atomic Lua or EVAL scripts for concurrent requests, define per-IP and per-account policies, and keep a bounded in-memory fallback for ordinary traffic during a Valkey outage. Preserve shared-only enforcement for recovery-email quotas. Document limits, retry behavior, and failure modes before implementation.

**Constraints applied:** Rate-limit decisions must be consistent across requests and degrade safely; shared recovery quotas must not fall back to per-process state.

**Outcome produced:** A Valkey-backed token-bucket implementation with atomic shared checks, local fallback for ordinary traffic, explicit recovery-email unavailability handling, telemetry counters, and documented policies.

---

## Prompt 12 — Hosted Load-Test Summary

**Intent:** Record system behavior under realistic hosted load using measured evidence.

**Prompt:**

> Summarize the supplied 10-minute hosted load-test data, including cache hits, misses, unavailable responses, MongoDB fallbacks, request throughput, and platform capacity observations. Add a clearly labeled stress-test section to `README.md`. Present only measured values with denominators and wait for approval before committing the documentation update.

**Constraints applied:** Do not infer performance from local tests or present unsupported claims.

**Outcome produced:** A measured stress-test summary with cache outcomes, throughput context, and platform observations documented in the README after approval.

---

## Prompt 13 — Valkey Availability and Cache Review

**Intent:** Evaluate cache reliability and effectiveness against current client and managed-service behavior before changing it.

**Prompt:**

> Review the Valkey integration against the installed `@redis/client` behavior and official Aiven Valkey guidance. Audit connection lifecycle, command timeouts, queue bounds, backoff behavior, TTLs, invalidation, cache hit rate, memory policy, and idle connection handling. Improve availability and cache efficiency while preserving correctness for private games, visibility changes, deadlines, and leaderboard updates. Keep the deployment single-instance where local previews or revisions are used, avoid background polling, and verify changes with unit, integration, and disposable Valkey tests on a feature branch.

**Constraints applied:** Ground recommendations in the current codebase and official documentation; avoid unsafe retries for non-idempotent commands and do not disturb rate-limiter semantics unnecessarily.

**Outcome produced:** A code-grounded cache audit covering connection startup, failure backoff, write isolation, preview invalidation, key coverage, TTLs, and single-instance assumptions; implementation was limited to verified, low-risk changes and the remaining cache work was kept scoped for review.

---

# Parallel Side Agent 1 Prompt

**By:** 0xarchit

---

## Prompt 1 — Problem Statement Review (Read-Only)

**Intent:** Understand the examination brief before any implementation discussion.

**Prompt:**

> Please review the problem statement document (`ps.md`) for the Online Chess Arena project (PS 02) in read-only mode. Do not modify any files. Summarize the document's structure and content, including the project overview, functional requirements and their priorities (P0/P1/P2), user roles, API and Socket.IO specifications, database design, business rules and formulas, design system, submission deliverables, and evaluation rubric.

**Constraints applied:** Read-only access; no edits, no other files opened.

**Outcome produced:** A structured summary of the full 19-page brief, organised by section, with the P0 requirements, socket event contract, Elo/classification formulas, and rubric weights called out explicitly.

---

## Prompt 2 — Initial Codebase Progress Audit

**Intent:** Establish what had actually been built against the brief at that point in the project.

**Prompt:**

> Please inspect the current codebase and report the implementation status against the problem statement. Cover each major component (frontend, backend, and the local AI engine), indicate which P0/P1/P2 requirements are implemented, partially implemented, or missing, and identify any integration issues between the frontend and backend. Remain in read-only mode.

**Constraints applied:** Findings must be grounded in the actual files and git history; unsupported claims are not acceptable.

**Outcome produced:** A component-by-component status report identifying a near-complete backend, a largely unfinished frontend (game room, AI play, and review screens still placeholders), three concrete frontend and backend contract mismatches (login payload, rating-history shape, PGN response format), and the rubric areas consequently at risk.

---

## Prompt 3 — Updated Codebase Re-Assessment (Delta Review)

**Intent:** Re-evaluate progress after substantial further development, and verify the earlier findings rather than re-deriving them from scratch.

**Prompt:**

> Please re-inspect the updated codebase and report how the project now stands. Specifically: confirm whether the gaps identified in the earlier audit have been resolved, assess current coverage of the P0/P1/P2 requirements, verify the integration of the local browser AI engine into the frontend, and where feasible validate the state of the project by running the existing test suites and production build. Remain in read-only mode with respect to source files.

**Constraints applied:** Every progress claim must be traceable to current evidence (commits, routes, or executed tests/builds); anything that could not be exercised (for example, suites requiring a provisioned database) must be reported as unverified rather than assumed working.

**Outcome produced:** A delta report confirming the earlier blockers were resolved (live game room, AI play, review, and admin screens implemented; contract mismatches fixed; deployment and CI in place, releases to v1.3.4), with backend (11/11) and frontend (12/12) unit tests and the production build executed successfully. Residual process risks were also noted: commit-history imbalance across contributors, `PROMPTS.md` format, and stray untracked files.

---

# Parallel Side Agent 2 Prompt

**By** 0xarchit

## Prompt 1 — Container deployment and versioned CI

> Have the backend serve the built frontend alongside the API and Socket.IO. Package the application as a single deployable Docker image. Configure GitHub Actions to verify the build and publish the image on version tags. Investigate the Railway startup and routing errors using the deployment logs and configured port.

**Outcome.** One container serves the application. Tagged builds publish to GHCR, and the Railway routing issue was traced to the service's listening port.

## Prompt 2 — Railway tracing and Grafana coexistence

> Diagnose why Railway shows edge spans without application spans. Explain the endpoint validation failure before editing code. Set up application and dependency tracing, keep Grafana metrics and logs flowing, and identify the Railway environment variables required for both paths. Verify against a deployed image.

**Outcome.** Version `v1.3.2` carried the tracing changes, with separate configuration for Railway traces and Grafana metrics and logs.

## Prompt 3 — Production observability dashboard

> Build a Railway dashboard with KPIs at the top, followed by CPU, memory, network and project cost. Add move acknowledgement, event-loop and cache panels where data is available. Check which Valkey signals Railway can display and verify memory usage against the provider's quota.

**Outcome.** The Railway dashboard gained infrastructure and application panels plus a Valkey DNS lookup panel. Valkey memory usage and quota were checked directly against Aiven.

## Prompt 4 — Valkey reliability and local verification

> Turn the earlier Valkey investigation into a local implementation plan. Reproduce cache availability failures, check whether live-list invalidation is causing unnecessary misses, and compare the old and new behavior using disposable services. Record results before merging. Once verified, open a pull request and publish `v1.3.4`.

**Outcome.** Write failures stopped suppressing healthy reads, and warmed live lists continued serving current board previews after moves and takebacks. The change was merged in PR #39 and released as `v1.3.4`.

## Prompt 5 — Nightly backup timing

> Compare the GitHub Actions backup cron with Healthchecks. Investigate the late and missing runs and whether the observed offset points to a timezone issue. Apply the UTC schedule change directly on `main` and run a backup to cover the missed window.

**Outcome.** Both backup schedules now declare `Etc/UTC`. The manual run completed the encrypted snapshot upload, verification and Healthchecks notification. The manual run did not verify the next scheduled trigger.

## Prompt 6 — Feature audit against the problem statement

> Reanalyse Chess Arena against `ps.md`. Create a table covering all feature IDs and their implementation status, with code references and remaining work. Include screen, API, data-model and submission requirements. Run the existing tests and report which scenarios still need verification.

**Outcome.** The audit mapped all 21 functional requirements, identified cheat flagging as partial, and documented access-policy differences and submission gaps. Backend unit and integration tests, frontend tests, smoke checks and the production build passed.
