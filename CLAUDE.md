# Brinefolk (working title)

An original 3D creature-evolution game for the browser. It is inspired by the genre; its name, creatures, art, levels, story, text and audio are our own. Do not copy them from Spore or any other game.

Stack: TypeScript, Vite, React Three Fiber / Three.js, Rapier physics.

## Current scope
Microbial phase only. Read `docs/microbial-phase.md` before changing gameplay. Back new biology with a source there, and list anything invented as invented. Every gene needs a visible change on the body, at least one gain and one cost, and plain words instead of jargon. Do not start later phases until I ask.

## Commands
- `npm run dev`: local server
- `npm run build`: type check and production build

## Layout
- `src/microbe/`: the player's cell, its controls and physics
- `src/water/`: environment, food, other cells
- `src/game/`: shared state, energy rules, and gene data (`genes.ts`)
- `src/ui/`: HTML overlay, no Three.js imports
- `src/App.tsx`: wires the modules together

## Rules
- **Missing info and API keys:** STOP and ask me with the interactive question tool whenever an API key, token, service ID, asset path or design decision is missing. Never invent placeholders, hardcode secrets or bypass auth.
- **Secret safety:** Never ask me to paste raw API keys into chat. Tell me the exact env var name and the gitignored local file (e.g. `.env`) to put it in, then wait for my confirmation. Vite exposes every `VITE_*` variable to the browser, so never use that prefix for a secret.
- **Pro-plan discipline:** Stay concise and avoid unnecessary agents. Give routine subtasks (UI, tests, boilerplate) to Sonnet 5.6 (`claude-sonnet-5-6`); keep core 3D and architecture work on Opus 5.6 (`claude-opus-5-6`). Leave Agent Teams off.
- **Parallel safety:** With 2 Worktree sessions, each session owns separate folders under `src/`. Only one session at a time edits shared files (`src/App.tsx`, `src/game/`, `package.json`, lockfile, configs).
- **MCP:** Do not add external MCP servers unless I ask.
