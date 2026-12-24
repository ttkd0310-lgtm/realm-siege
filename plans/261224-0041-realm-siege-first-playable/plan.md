# Realm Siege: first playable

Co-op castle defense for 1–4 friends. Everyone holds one castle; each player picks a faction. Design decisions come from TRINH (see the Claude Doc "Kế hoạch game thủ thành co-op nhiều phe"); this file is the build plan.

## Stack

- Node 24 runs TypeScript directly (type stripping), so imports use `.ts` and no enums.
- Server: authoritative simulation at 20 Hz, `ws` WebSocket, one room, port 2600.
- Client: Three.js 0.187, bundled with esbuild into `client/dist`.
- VFX: Eteru-ThreeJS-VFX (Apache-2.0). `tools/build-eteru-vfx-bundle.mjs` exports the presets we use into one shared runtime, `client/vendor/eteru-vfx.mjs`.
- Host + LAN or Radmin VPN: friends open `http://<host-ip>:2600`.

## World

- Square castle, walls at ±30 m, a gate in the middle of each side, 6 wall segments per side, keep at the centre.
- Courtyard grid: 8 × 8 cells of 6 m, shared by all players, minus the two gate-to-gate roads.
- 12 tower slots on the walls (4 corners, 2 per side).
- Monsters spawn on a ring 110 m out, from the sides announced during the day.

## Rules

- 10 nights. Day = spend gold (skippable when everyone is ready). Night = fight until the wave is dead. Lose when the keep falls.
- No economy. Gold comes only from kills and is paid equally to every player; each faction has one bonus source.
- Damage is physical or magic. Monsters have physical resist, magic resist and block (flat reduction per hit).
- Ranged units and mages stand on a wall side. Melee squads wait behind a gate and can be ordered to sortie or recall. Fighting is automatic.
- Each unit kind has one cooldown skill, cast automatically when its trigger holds. Giants and heroes have a manual skill.
- One building houses one squad and refills its dead for free. Buildings level 1–3; level raises the squad tier.
- Tech tree per faction: 3 branches × 4 nodes, points from surviving nights and from the academy.
- Walls and gates are rebuilt each morning.

## Factions

Thánh Quang, Tháp Ngà, Chiến Cuồng, Rừng Thẳm: 9 unit kinds each (melee, ranged, mages, 2 giants) plus a hero. All four are data in `shared/`.

## Code layout

| Folder | Content |
| --- | --- |
| `shared/` | Constants, castle layout, unit/enemy/building/tech catalogs, wave table, protocol, snapshot codec |
| `server/` | HTTP + WebSocket entry, room/lobby, `sim/` (entities, spatial hash, AI, combat, skills, statuses, waves, gold, commands, tech) |
| `client/src/` | Net, scene, camera, castle/building/unit views, projectiles, VFX manager, input, DOM UI |
| `tests/` | Headless full-match simulation with a scripted builder, codec and damage tests |

## Phases

1. Shared data and protocol.
2. Server simulation and a headless full-match test.
3. Client rendering, input and UI.
4. Eteru VFX hooked to skill events, with a cap and a quality setting.
5. Typecheck, tests, run in a browser, fix what breaks.
6. README with how to run and what is still placeholder.

## Performance targets (to be measured)

- Server: 1,500 entities at 20 Hz on the host.
- Client: instanced units (one draw call per shape), 12-byte entity snapshots at 10 Hz, at most 16 live Eteru effects, Low/Medium/High quality.

## Known placeholders

- Units and buildings are procedural low-poly shapes, not modelled art.
- No sound.
- Balance numbers are first guesses, checked only by the headless test.
