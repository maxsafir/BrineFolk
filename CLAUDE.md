# Brinefolk (working title)

An original 3D creature-evolution game for the browser. It is inspired by the genre; its name, creatures, art, levels, story, text and audio are our own. Do not copy them from Spore or any other game.

Stack: TypeScript, Vite, React Three Fiber / Three.js, Rapier physics (used directly through `@dimforge/rapier3d-compat`).

## Current scope
Microbial phase only. Read `docs/microbial-phase.md` before changing gameplay. Back new biology with a source there, and list anything invented as invented. Every part needs a clear shape, a real effect in the world and a price. Prefer pictures to words on screen. Keep the handmade look described there. Designs are never changed in place, because meshes and stats are cached by design. Do not start later phases until I ask.

## Commands
- `npm run dev`: local server
- `npm run build`: type check and production build

## Layout
- `src/creature/`: designs as data, names and prices (`catalog.ts`), part shapes, body surface, paint shader, what parts do, and the imagined descendant (`heir.ts`)
- `src/sim/`: the living world on Rapier and each layer's special rule (`wonders.ts`), sea events, guests and the huge visitor (`tides.ts`), giants' tricks (`giants.ts`), calling (`calls.ts`), with no drawing code
- `src/scene/`: draws the world, the title letters (`Wordmark.tsx`), and the opening and ending (`StoryScenes.tsx`)
- `src/editor/`: the creature editor
- `src/game/`: saved progress, settings (`settings.ts`), the evolution tree, partners, turning points and gifts (`legacy.ts`), what they do (`boosts.ts`), fossils and generated sound
- `src/ui/`: main menu, settings and pause (`Menu.tsx`), opening and ending words (`Story.tsx`), in-game display, field book (`Log.tsx`), life story, offers, fossils, icons, styles
- `src/App.tsx`: wires the modules together

## Rules
- **Missing info and API keys:** STOP and ask me with the interactive question tool whenever an API key, token, service ID, asset path or design decision is missing. Never invent placeholders, hardcode secrets or bypass auth.
- **Secret safety:** Never ask me to paste raw API keys into chat. Tell me the exact env var name and the gitignored local file (e.g. `.env`) to put it in, then wait for my confirmation. Vite exposes every `VITE_*` variable to the browser, so never use that prefix for a secret.
- **Pro-plan discipline:** Stay concise and avoid unnecessary agents. Give routine subtasks (UI, tests, boilerplate) to Sonnet 5.6 (`claude-sonnet-5-6`); keep core 3D and architecture work on Opus 5.6 (`claude-opus-5-6`). Leave Agent Teams off.
- **Parallel safety:** With 2 Worktree sessions, each session owns separate folders under `src/`. Only one session at a time edits shared files (`src/App.tsx`, `src/game/`, `package.json`, lockfile, configs).
- **MCP:** Do not add external MCP servers unless I ask.
- **Git:** After finishing any code changes, commit and push them to `main` on `maxsafir/BrineFolk` so I can pull the latest version. Run `npm run build` first, bring in the latest `main` before pushing, and never force-push. The repository is public, so check that nothing private is in the commit.
