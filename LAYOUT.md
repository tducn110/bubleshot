<!-- trustmebro -->
# Layout (08_shoot - Bubble Shooter)

## Overview
Bubble Shooter arcade game running on React 19 + PixiJS 8. Gameplay uses hex-grid math, a 2D physical ball trajectory, and a deterministic state engine. 

## Folder Tree
- `src/main.tsx` - React entrypoint; mounts UI shell and applies global CSS.
- `src/App.tsx` - Primary application shell.
- `src/components/BubbleGame.tsx` - Host component; bridges React and PixiJS engine.
- `src/game/` - Pure domain logic (engine, board, physics, scoring, settings).
- `src/game/render/` - PixiJS renderers (layers, hud, overlays, core).
- `src/integrations/wink/` - Wink SDK v1 integration.
- `src/i18n.ts` - i18next configuration.

## Architecture & Ownership
| Layer | Owner | Responsibilities | Key Files |
|---|---|---|---|
| UI Presentation | React | Shell, Modals, Overlays, i18n, Loading | `src/App.tsx`, `src/components/BubbleGame.tsx` |
| Render Stage | PixiJS | WebGL rendering, sprites, particle FX | `src/game/render/` |
| Game Simulation | Domain | Grid math, trajectory physics, state machine | `src/game/engine.ts`, `src/game/board.ts` |
| Platform SDK | Wink | Social bridge, Leaderboards | `src/integrations/wink/client.ts` |
| Audio Engine | WebAudio | Audio limiting, SFX, BGM streaming | `src/game/audio.ts` |
| Storage | Settings | Guarded persistence for prefs & best score | `src/game/settings.ts`, `src/i18n.ts` |

## Lifecycles & Flows
- **Boot Barrier**: `game-loader.ts` blocks rendering until critical assets load and Wink SDK handshake completes.
- **Input -> Render**: Pointer events -> `src/game/engine.ts` updates `GameView` state -> `src/game/render/` reads view and updates Pixi display objects.
- **Lost Focus**: Visibility changes trigger `gameplayPaused` in `GameSettingsStore`, pausing WebAudio BGM and stopping Pixi ticker.

## Viewport & Layout Contracts
- **Viewport**: Handled by `src/game/viewport.ts` and `src/game/layout.ts`.
- **Safe Area**: Uses logical bounds mapping device layout, ensuring no zero-collapse.

## Platform SDK & Audio Contracts
- **Wink SDK v1**: Provides `isGuest`, pause/mute syncing from host, and handles leaderboard submittals.
- **Audio Engine**: Strict synchronization between `bgmEnabled`, `gameplayPaused`, and `parentMuted` via `GameSettingsStore`.

## Persistence & Storage
| Key | Type | Owner | Default |
|---|---|---|---|
| `bubbleShooter.settings` | JSON | `GameSettingsStore` | `{ bgmEnabled: true, sfxEnabled: true, hapticsEnabled: true }` |
| `shoot_vi_lang` | string | `i18n.ts` | `en` |
