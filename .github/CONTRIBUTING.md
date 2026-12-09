# Contributing to Chess Arena

Read the [local setup guide](../README.md#run-locally) and the [repository guidance](../AGENTS.md). Open an issue for a bug or a proposed feature when a maintainer's input would help.

1. Start from `main` and make changes on a separate branch.
2. Run `npm test` in `backend/` for backend changes. Use a disposable MongoDB replica set for the integration suite.
3. Run `npm run build` and `node --test scripts/*.test.mjs` in `frontend/` for frontend changes.
4. Open a pull request explaining what changed and how you verified it. Include a screenshot for visual changes when it helps review.

Use short, descriptive commit messages. Keep secrets and real player data out of commits, screenshots, and logs. Keep `main` usable by merging verified changes.
