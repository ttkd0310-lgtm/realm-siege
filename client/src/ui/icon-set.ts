// The game's own icons, drawn as small comic panels: flat colours, one highlight, an ink line.
// Everything sits on a 48 x 48 grid. Skills are looked up by the effect named in their data.

/** An inked shape. */
const p = (d: string, fill: string): string => `<path d="${d}" fill="${fill}"/>`;
/** A shape without a line, for shine and shade. */
const s = (d: string, fill: string, opacity = 1): string => `<path d="${d}" fill="${fill}" stroke="none" opacity="${opacity}"/>`;
/** An open stroke: an ink line with a coloured core. */
const l = (d: string, color: string, width = 3): string =>
  `<path d="${d}" fill="none" stroke-width="${width + 3.4}"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const o = (x: number, y: number, r: number, fill: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

const FLAME = 'M24 4c3 8 13 12 13 24a13 13 0 0 1-26 0c0-6 4-9 5-14 3 2 4 4 4 7 4-4 5-10 4-17z';
const DROP = 'M24 6c6 9 12 15 12 23a12 12 0 0 1-24 0c0-8 6-14 12-23z';
const BOLT = 'M28 4 11 27h10l-4 17 20-25H26z';
const SHIELD = 'M24 5c6 4 11 5 16 5 1 16-4 27-16 33C12 37 7 26 8 10c5 0 10-1 16-5z';
const STAR = 'M24 5l5.5 12.5L43 19l-10 9 3 14-12-7-12 7 3-14L5 19l13.500-1.500z';
const SKULL = 'M24 7c10 0 16 6 16 15 0 5-2 8-5 10v7H13v-7c-3-2-5-5-5-10C8 13 14 7 24 7z';
const SWORD = 'M39 5 42 9 23 30l-6-6zM12 25l11 11-3 3-4-4-6 7-4-4 7-6-4-4z';
const skullFace = s('M17 19a4 4 0 1 0 .1 0zM31 19a4 4 0 1 0 .1 0zM24 27l-2.500 4h5z', '#1d1226') + s('M19 34h1.500v5H19zM23.200 34h1.500v5h-1.500zM27.500 34H29v5h-1.500z', '#1d1226');

const DRAWINGS: Record<string, string> = {
  // --- Skills, by effect
  fireExplosion: p('M24 3l5 9 10-5-3 11 9 4-9 6 5 10-11-2-3 9-6-8-9 6 1-11-10-2 8-7-6-9 11 1z', '#ff6a1f') + p('M24 13l3 6 7 0-4 6 3 7-7-1-4 5-2-7-7-2 6-5-1-6z', '#ffd84a'),
  fireImpact: p(FLAME, '#ff6a1f') + s('M24 20c2 5 7 7 7 13a7 7 0 0 1-14 0c0-4 3-6 4-8 2 1 2 2 2 3 1-2 2-4 1-8z', '#ffd84a'),
  meteor: l('M42 5 27 20M44 16 33 27M31 4 20 15', '#ff9a3a', 4) + p('M20 18c9 0 14 6 13 14s-8 12-15 11S6 36 7 29s6-11 13-11z', '#7a4a44') + s('M14 26l5 2-2 5-5-1zM24 30l4 2-2 5-5-2z', '#ff7a2a') + s('M12 24c2-2 4-3 7-3', '#fff', 0),
  frostNova: l('M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19M24 12l-5-5M24 12l5-5M24 36l-5 5M24 36l5 5M13 18l-7 1M13 18l-1-7M35 30l7-1M35 30l1 7M35 18l7 1M35 18l1-7M13 30l-7-1M13 30l-1 7', '#9fe6ff', 3) + o(24, 24, 5, '#fff'),
  frostBreath: p('M5 30 30 6l-3 11 14-6-7 12 9 0-12 10 7 5-17 1-1 5z', '#8fdcff') + s('M14 29 27 15l-3 9 9-3-6 8z', '#fff'),
  chainLightning: l('M5 12l10 6-4 8 12-2-2 10 11-6 0 9 11-3', '#ffe45a', 4) + o(6, 12, 4, '#7fb4ff') + o(42, 34, 4, '#7fb4ff'),
  lightningStrike: p(BOLT, '#ffe45a') + s('M26 10 15 25h7z', '#fff'),
  heal: p('M18 6h12v12h12v12H30v12H18V30H6V18h12z', '#4fd67a') + s('M21 9h4v12H9v-1l12-1z', '#d4ffe0'),
  healRain: p('M14 24a8 8 0 0 1 1-16 11 11 0 0 1 20 3 7 7 0 0 1 0 13z', '#dff5ff') + p('M14 29c2 4 4 5 4 8a4 4 0 0 1-8 0c0-3 2-4 4-8zM34 29c2 4 4 5 4 8a4 4 0 0 1-8 0c0-3 2-4 4-8z', '#6fe9ff') + p('M22 29h4v4h4v4h-4v4h-4v-4h-4v-4h4z', '#5fe08a'),
  holySmite: s('M17 3h14l5 42H12z', '#ffe58a', 0.55) + p('M24 5l4 6-1.500 20h-5L20 11zM14 30h20v4H14zM22 34h4v9h-4z', '#fff3c4') + p('M14 30h20v4H14z', '#f2b83a'),
  resurrect: p('M24 14c-7-9-18-8-20-3 6 0 5 5 9 7-3 0-5 0-7-1 2 6 9 9 15 8zM24 14c7-9 18-8 20-3-6 0-5 5-9 7 3 0 5 0 7-1-2 6-9 9-15 8z', '#fff3c4') + p('M24 20c5 7 8 10 8 15a8 8 0 0 1-16 0c0-5 3-8 8-15z', '#ffc93a') + s('M24 29c2 3 3 4 3 6a3 3 0 0 1-6 0c0-2 1-3 3-6z', '#fff'),
  shield: p(SHIELD, '#5b8cf0') + s('M24 10v28c-8-5-12-13-11-24 4 0 7-1 11-4z', '#a9c6ff') + p('M24 15l4 7-4 9-4-9z', '#ffd84a'),
  poisonCloud: p('M13 38a9 9 0 0 1-1-18A12 12 0 0 1 35 15a9 9 0 0 1 2 18 8 8 0 0 1-9 6 9 9 0 0 1-15-1z', '#9be33a') + s('M18 24a3 3 0 1 0 .1 0zM30 24a3 3 0 1 0 .1 0zM19 33c3-2 7-2 10 0l-1 2c-3-2-5-2-8 0z', '#2f5212'),
  boulder: p('M14 10l14-4 13 11-1 15-13 10-15-4-6-13z', '#b3aa9c') + s('M14 10l14-4 5 12-15 3z', '#ded6c8') + s('M18 21l15-3 7 14-13 10z', '#8d8478'),
  groundSlam: p('M19 2h10v15h9L24 31 10 17h9z', '#ffb45a') + p('M3 36l10-3 5 4 6-6 6 6 5-4 10 3-5 8H8z', '#b98552') + l('M8 27l-4-5M40 27l4-5', '#ffe08a', 2.5),
  roots: l('M24 44C22 34 8 34 9 20c0-6 6-8 7-3M24 44c0-12 0-22-1-37M24 44c2-10 16-10 15-23 0-6-6-7-7-2', '#8fc24a', 4) + p('M23 8c-5 0-7-2-8-5 5-1 8 1 8 5zM17 17c4 0 6-2 7-5-5 0-7 2-7 5z', '#5fae48'),
  tornado: l('M8 10h32M12 18h26M17 26h17M20 34h10M24 41h3', '#d5f3f7', 4),
  arrowRain: l('M12 6v24M24 12v26M36 4v26', '#c99a5a', 2.5) + p('M7 27h10l-5 11zM19 35h10l-5 11zM31 27h10l-5 11z', '#e6ecf4') + p('M9 3h6v6l-3 3-3-3zM21 8h6v6l-3 3-3-3zM33 3h6v6l-3 3-3-3z', '#e5533d'),
  curse: p('M24 4c12 0 18 9 18 18S35 43 24 43 6 33 6 22 12 4 24 4z', '#6b3aa0') + p('M9 23c8-10 22-10 30 0-8 10-22 10-30 0z', '#f0d4ff') + p('M24 16c4 4 4 10 0 14-4-4-4-10 0-14z', '#c02ae0'),
  summon: p('M24 5a19 19 0 1 0 .1 0zM24 12a12 12 0 1 1-.1 0z', '#7f9cff') + p('M17 24l-4-9 8 4h6l8-4-4 9-1 7-6 5-6-5z', '#ffcf5a') + s('M19 25l3 1-2 2zM29 25l-3 1 2 2z', '#1d1226'),
  implosion: l('M24 24c4-3 9 1 7 7-3 7-14 6-17-1C10 19 19 9 29 11c11 2 15 14 11 23', '#b78bff', 4) + l('M6 8l6 5M42 6l-5 6M5 40l6-5', '#e6d4ff', 3) + o(24, 25, 4, '#2a1446'),
  warCry: p('M6 18l17-2L38 5l3 33-17-9-4 0 2 12h-7l-4-13-6-1z', '#e8b04a') + p('M38 5c5 2 7 30 3 33-5-2-7-30-3-33z', '#7a4a24') + s('M9 20l14-2v4l-14 1z', '#ffe7a8'),
  slash: p('M5 40C10 22 22 9 43 5 34 13 21 24 5 40z', '#fff') + p('M9 44c12-6 24-17 32-32-2 18-16 31-32 32z', '#ff9a3d'),
  wallCrater: p('M5 14h38v28H5z', '#b9b0a4') + l('M5 23h38M5 33h38M17 14v9M31 14v9M24 23v10M12 33v9M36 33v9', '#8d8478', 0) + p('M23 11l7 11-4 5 6 8-9 9 1-9-7-5 6-7z', '#ff8a3a'),
  boneDust: l('M12 36 36 12', '#f3ead4', 6) + p('M31 9a5 5 0 0 1 8-3 5 5 0 0 1 4 8 5 5 0 0 1-7 3zM17 39a5 5 0 0 1-8 3 5 5 0 0 1-4-8 5 5 0 0 1 7-3z', '#f3ead4'),
  heavyShot: p('M27 21 47 25 33 29 42 41 28 34 24 47 20 34 8 38 17 28z', '#ff8a2a') + l('M5 5 25 25', '#c99a5a', 4) + p('M3 9 9 3l2 8 8 2-6 6-8-2-2-8z', '#e5533d') + p('M35 35 18 29l11-11z', '#eef3fa') + s('M33 33 21 28.500l3-3z', '#aeb9c9'),
  // --- A hero's element
  'element-fire': o(24, 24, 20, '#7a2414') + p('M24 8c3 6 10 10 10 19a10 10 0 0 1-20 0c0-5 3-7 4-11 2 1 3 3 3 5 3-3 4-8 3-13z', '#ff7a22') + s('M24 24c2 4 5 5 5 9a5 5 0 0 1-10 0c0-3 2-4 3-6 1 1 1 1 1 2 1-1 1-3 1-5z', '#ffe06a'),
  'element-frost': o(24, 24, 20, '#1d4a7a') + p('M24 7l7 11-7 23-7-23z', '#bfefff') + p('M12 17l5 7-2 11-6-10zM36 17l-5 7 2 11 6-10z', '#6fc8f4') + s('M24 11l-4 8 4 16z', '#fff'),
  'element-storm': o(24, 24, 20, '#3a3a86') + p('M28 7 13 27h9l-4 14 17-20h-9z', '#ffe45a') + s('M26 13 18 25h6z', '#fff'),
  'element-venom': o(24, 24, 20, '#24522a') + p('M24 8c5 8 11 13 11 20a11 11 0 0 1-22 0c0-7 6-12 11-20z', '#a4ec3e') + s('M19 25a3.500 3.500 0 1 0 .1 0zM29 25a3.500 3.500 0 1 0 .1 0zM20 35h8v2h-8z', '#1f3d18'),
  'element-life': o(24, 24, 20, '#1f6a4c') + p('M24 41C10 36 9 20 13 11c10 2 14 10 11 30zM24 41c-2-16 3-25 12-26 4 10 0 22-12 26z', '#74e07a') + l('M17 17c4 6 6 13 7 22M33 21c-5 5-7 11-9 18', '#d9ffd0', 0),
  // --- Relics
  'relic-mirror': p('M24 3c9 0 13 7 13 15S33 32 24 32 11 26 11 18 15 3 24 3zM21 32h6v12h-6z', '#e0a93a') + p('M24 8c6 0 8 5 8 10s-2 9-8 9-8-4-8-9 2-10 8-10z', '#a9e6ff') + s('M20 12l6-2-8 14zM28 12l2 2-8 11h-2z', '#fff'),
  'relic-comet': p('M17 5h13l-1 18 13 7c3 2 3 8 1 9H15c-2-8 2-22 2-34z', '#5b7fe0') + p('M14 39h30v5H14z', '#2f3f86') + l('M12 14H3M13 22H5M12 30H3', '#ffb03a', 3) + s('M33 28l2 3.500 4 .5-3 2.500 1 4-4-2-3 2 .5-4-3-2.500 4-.5z', '#ffe45a'),
  'relic-chalice': p('M9 6h30c0 14-5 21-12 23v8h8v6H13v-6h8v-8C14 27 9 20 9 6z', '#e8b93c') + p('M12 9h24c0 4-1 7-2 9-6-3-13 3-20 0-1-2-2-5-2-9z', '#d42a40') + s('M14 21c2 4 4 5 6 6l-1 1c-4-1-6-4-7-7z', '#fff0b0'),
  'relic-crown': p('M5 13l10 9 9-16 9 16 10-9-4 22H9z', '#ffcf3a') + p('M8 34h32v8H8z', '#d8901c') + p('M24 20l5 6-5 7-5-7z', '#5ab4ff') + s('M12 36a2 2 0 1 0 .1 0zM36 36a2 2 0 1 0 .1 0z', '#fff0b0'),
  'relic-thornmail': p('M15 8l5 4h8l5-4 11 8-5 9-4-2v20H13V23l-4 2-5-9z', '#6a7a5a') + p('M10 12 7 3l8 6zM38 12l3-9-8 6zM19 21l5-7 5 7-5 5zM19 32l5-7 5 7-5 5zM13 28l-7 1 7 5zM35 28l7 1-7 5z', '#c7ea6a'),
  'relic-hourglass': p('M13 8h22c0 8-7 11-8 16 1 5 8 8 8 16H13c0-8 7-11 8-16-1-5-8-8-8-16z', '#c9efff') + s('M17 14h14c-2 4-5 6-7 8-2-2-5-4-7-8zM16 38c1-4 5-6 8-7 3 1 7 3 8 7z', '#ffa91f') + p('M9 3h30v6H9zM9 39h30v6H9z', '#b0762e'),
  'relic-phoenix': p('M9 44C5 26 14 8 41 3c1 20-6 33-26 34z', '#ff7a22') + p('M13 38C12 25 20 14 36 8c0 14-6 23-20 26z', '#ffd84a') + l('M8 45C14 30 22 20 33 11', '#c23a1c', 0),
  'relic-fang': p('M12 8c10-4 20-2 24 1-2 14-8 27-19 35 1-13-2-22-9-30z', '#fbf0d4') + s('M29 9c3 0 4 1 5 2-2 11-7 21-14 28 5-10 9-19 9-30z', '#cdb98e') + p('M8 16C7 8 12 3 20 3s15 2 17 6l-2 6C27 10 16 11 9 17z', '#8a3434'),
  'relic-bell': p('M21 3h6v5h-6zM24 7c9 0 12 7 12 16 0 6 2 9 6 12v3H6v-3c4-3 6-6 6-12 0-9 3-16 12-16z', '#6f8fd8') + p('M18 38h12c0 8-12 8-12 0z', '#3a4a90') + p('M27 14 18 26h5l-2 9 9-12h-5z', '#ffe45a'),
  'relic-horn': p('M4 12c4-2 8-1 9 1 3 14 13 19 21 12l3-7 8 7c-2 14-15 20-26 15C10 36 4 24 4 12z', '#f0e0b8') + p('M34 25l3-7 8 7-3 8zM10 22l7-4 3 6-7 5zM3 9h11v6H3z', '#d8901c'),
  // --- The kits of the four heroes
  'hero-holy-q': p('M4 34C6 14 24 2 45 8 33 11 26 17 22 24c-4 6-9 9-18 10z', '#ffcf4a') + s('M9 30C13 17 25 9 37 9 28 13 22 18 18 24c-2 3-5 5-9 6z', '#fff6d0') + p('M42 22l3 4-15 14-5-5zM24 33l8 8-3 2-3-2-5 5-3-3 5-5-2-3z', '#eef3fa'),
  'hero-holy-w': p(SHIELD, '#f2b83a') + s('M24 10v28c-8-5-12-13-11-24 4 0 7-1 11-4z', '#ffe9a0') + p('M21 12h6v8h7v6h-7v11h-6V26h-7v-6h7z', '#fff'),
  'hero-holy-e': l('M3 14h13M2 24h10M3 34h13', '#ffd84a', 3) + p('M17 9l28 15-28 15 6-15z', '#f0b93a') + p('M23 17l17 7-17 7 3-7z', '#fff6d0'),
  'hero-holy-p': o(24, 24, 20, '#24508f') + p('M24 6l4 13 13 5-13 5-4 13-4-13-13-5 13-5z', '#ffd84a') + o(24, 24, 5, '#fff'),
  'hero-ivory-q': l('M4 40 18 28M6 28l8-6M18 43l6-8', '#7fb4ff', 3) + o(29, 19, 14, '#5a6cf0') + s('M29 8a11 11 0 0 1 11 11c-4-6-9-8-16-7 1-2 3-4 5-4z', '#d6e2ff') + p('M29 12l3 5 5 2-5 2-3 5-3-5-5-2 5-2z', '#fff'),
  'hero-ivory-w': p('M6 43 10 16l6 10 5-22 7 20 6-13 8 32z', '#8fdcff') + s('M11 38l1-12 4 8 4-20 2 24z', '#fff') + p('M4 38h40v6H4z', '#4a8fd0'),
  'hero-ivory-e': p('M14 6c8 0 11 8 11 18S22 43 14 43 4 34 4 24 7 6 14 6z', '#6a5af0') + p('M14 13c4 0 6 5 6 11s-2 12-6 12-5-5-5-12 1-11 5-11z', '#1d1a4a') + p('M37 5 25 25h7l-4 18 16-24h-8z', '#ffe45a'),
  'hero-ivory-p': o(24, 24, 20, '#2b2a6e') + p('M24 7l8 9-8 17-8-17z', '#b9a6ff') + s('M24 11l-5 6 5 11z', '#fff') + o(11, 31, 4, '#7fdcff') + o(37, 31, 4, '#7fdcff') + o(24, 39, 4, '#7fdcff'),
  'hero-fury-q': l('M40 40A20 20 0 1 1 42 18', '#ff9a3a', 3) + p('M46 12l-2 12-9-7z', '#ff9a3a') + l('M15 35 31 17', '#8a5a34', 4) + p('M22 10c6-3 14 1 16 9l-6 5-4-3-4-4z', '#d9dfe8') + p('M13 24l9 9-3 5c-6-1-10-6-10-11z', '#d9dfe8'),
  'hero-fury-w': p('M8 23C8 11 16 5 24 5s16 6 16 18l-5 6 1 12H12l1-12z', '#6fae4a') + p('M12 27h24l-3 15H15z', '#7a1828') + s('M14.500 28.500h6l-3 7zM27.500 28.500h6l-3 7zM18 40.500l2.500-5 2.500 5zM25 40.500l2.500-5 2.500 5z', '#fff3da') + p('M12 16l9 4-1 4-7-2zM36 16l-9 4 1 4 7-2z', '#ffd84a'),
  'hero-fury-e': l('M5 23C9 7 25 3 34 14', '#ff9a3a', 4) + p('M41 9l1 17-15-7z', '#ff9a3a') + p('M3 38l10-3 6 3 5-10 6 10 6-3 9 3-5 6H8z', '#c98a4a') + s('M20 39l4-7 4 7z', '#ffe08a'),
  'hero-fury-p': o(24, 24, 20, '#6e1420') + p(FLAME, '#ff4a2a') + p('M15 26l7 3-1 4-6-2zM33 26l-7 3 1 4 6-2z', '#ffe45a'),
  'hero-wild-q': l('M4 44 32 16', '#c99a5a', 4) + p('M45 3 41 25l-7-7-8-8z', '#d8ff7a') + s('M42 6l-3 14-5-5z', '#fff') + p('M4 34l9 1 1 9-9 2-3-3z', '#5fae48') + l('M15 15l6 6M27 27l6 6', '#a8f07a', 3),
  'hero-wild-w': p('M4 32c0-7 9-11 20-11s20 4 20 11-9 11-20 11S4 39 4 32z', '#7a4a2a') + p('M9 34 11 12l7 20zM19 36 24 5l6 31zM31 33l7-21 2 22z', '#a8d85a') + s('M22 32l2-17 1 17z', '#efffc4'),
  'hero-wild-e': l('M41 30A18 18 0 1 1 36 11', '#8fe8c4', 4) + p('M44 3v16L30 14z', '#8fe8c4') + p('M14 32c0-10 7-17 20-17 0 12-7 19-20 17z', '#5fc048') + l('M13 34c4-6 9-10 15-14', '#e0ffc4', 0),
  'hero-wild-p': o(24, 24, 20, '#1f5a34') + p('M5 23c9-12 29-12 38 0-9 12-29 12-38 0z', '#fff3c4') + o(24, 23, 8, '#ffb02a') + s('M24 17c3 4 3 9 0 12-3-3-3-8 0-12z', '#1d1226') + p('M4 13l17 3-4 3z', '#e8c86a') + p('M44 13l-17 3 4 3z', '#e8c86a'),
  // --- Sigils
  'sigil-double': p('M24 4l9 10-9 13-9-13z', '#ffd84a') + p('M24 21l9 10-9 13-9-13z', '#ff9a3a'),
  'sigil-wide': l('M24 6a18 18 0 1 0 .1 0M24 15a9 9 0 1 0 .1 0', '#7fd0ff', 4) + o(24, 24, 3, '#fff'),
  'sigil-focus': p('M24 5l19 19-19 19L5 24z', '#ff5a4a') + p('M24 14l10 10-10 10-10-10z', '#ffe08a'),
  'sigil-quick': p('M6 9l15 15L6 39zM24 9l17 15-17 15z', '#7dff9a'),
  'sigil-trail': l('M5 14c6-6 12 6 19 0s12 6 19 0M5 25c6-6 12 6 19 0s12 6 19 0M5 36c6-6 12 6 19 0s12 6 19 0', '#ff9a3a', 4),
  'sigil-echo': o(13, 24, 6, '#ffd84a') + l('M23 13c6 6 6 16 0 22M32 8c9 9 9 23 0 32', '#c9a6ff', 4),
  'sigil-chain': l('M20 15l-6 6a7 7 0 0 0 10 10l3-3M28 33l6-6a7 7 0 0 0-10-10l-3 3', '#d9e0ea', 5),
  'sigil-resonance': p('M17 9l22-5v28a6 6 0 1 1-4-6V14l-14 3v19a6 6 0 1 1-4-6z', '#8fb4ff'),
  'sigil-drain': p(DROP, '#e23a4a') + s('M18 27c0 5 3 8 7 9-6 1-10-4-7-9z', '#ff9aa4'),
  'sigil-heavy': p('M12 17h24l7 26H5z', '#8a90a4') + p('M24 5a7 7 0 0 1 6 11H18a7 7 0 0 1 6-11z', '#c2c8d6') + s('M15 21h8l-3 18H11z', '#c2c8d6'),
  'sigil-own': p(STAR, '#ffd84a') + s('M24 11l3 9-3 13-9 5 3-11-7-7 9-1z', '#fff0b0'),
  // --- Cards, resources and orders
  gold: o(18, 29, 13, '#e09a1c') + o(29, 20, 14, '#ffcf3a') + p('M29 11l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z', '#fff0a8'),
  tech: p('M24 8C18 4 10 5 5 8v31c6-3 13-3 19 1 6-4 13-4 19-1V8c-5-3-13-4-19 0z', '#fff3da') + l('M24 9v30', '#6a4fd0', 1) + p('M33 13l2 5 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1z', '#7f9cff') + s('M10 14h9v2h-9zM10 20h9v2h-9zM10 26h9v2h-9z', '#b9a68a'),
  sun: p('M24 2l4 7 8-3 0 8 8 2-5 7 5 7-8 2 0 8-8-3-4 7-4-7-8 3 0-8-8-2 5-7-5-7 8-2 0-8 8 3z', '#ff9a2a') + o(24, 23, 10, '#ffe45a'),
  moon: p('M30 5A20 20 0 1 0 43 32 17 17 0 0 1 30 5z', '#cfd9ff') + p('M36 8l1.500 4 4 .5-3 3 1 4-3.500-2-3.500 2 1-4-3-3 4-.5z', '#ffe45a'),
  sortie: `<g transform="matrix(-1 0 0 1 48 0)">${p(SWORD, '#c3ccda')}</g>` + p(SWORD, '#eef3fa'),
  recall: p(SHIELD, '#4f7fe0') + p('M24 13v8h9v7h-9v8L12 24.500z', '#fff'),
  lock: l('M15 22v-6a9 9 0 0 1 18 0v6', '#c2c8d6', 4) + p('M9 21h30v22H9z', '#e0a63a') + p('M24 27a4 4 0 0 1 2 7l1 5h-6l1-5a4 4 0 0 1 2-7z', '#1d1226'),
  card: p('M8 12l20-6 9 30-20 6z', '#6a4fd0') + p('M17 8h23v33H17z', '#fff3da') + p('M28.500 14l3 6 6.500 1-5 4 1.500 7-6-3.500-6 3.500L24 25l-5-4 6.500-1z', '#ffc93a'),
  chest: p('M5 20c0-9 5-12 11-12h16c6 0 11 3 11 12v4H5z', '#a8622e') + p('M5 23h38v18H5z', '#8a4c22') + p('M5 21h38v5H5z', '#f0b93a') + p('M19 19h10v11H19z', '#ffe08a') + s('M23 22h2.500v5H23z', '#1d1226'),
  wall: p('M4 12h8v6h6v-6h12v6h6v-6h8v30H4z', '#c9c0b2') + l('M4 27h40M4 35h40M16 27v8M31 27v8M24 19v8M10 35v7M24 35v7M38 35v7', '#a39a8c', 0),
  keep: p('M9 22h30v21H9z', '#efe6d2') + p('M24 4l11 14H13zM11 11l6 11H5zM37 11l6 11H31z', '#3f74dc') + p('M19 43V34a5 5 0 0 1 10 0v9z', '#8a4c22') + p('M22 22h4v6h-4z', '#ffd84a'),
  move: p('M24 3l7 8h-4v10h10v-4l8 7-8 7v-4H27v10h4l-7 8-7-8h4V27H11v4l-8-7 8-7v4h10V11h-4z', '#8fd0ff'),
  upgrade: p('M24 4l16 17h-9v9H17v-9H8z', '#ffd84a') + p('M17 34h14v8H17z', '#ff9a3a'),
  sell: p('M17 5h14l-3 8c10 5 14 14 13 22-1 7-7 9-17 9S8 42 7 35c-1-8 3-17 13-22z', '#c98a4a') + p('M16 12h16v4H16z', '#7a4a24') + o(24, 29, 7, '#ffcf3a'),
  auto: p('M22 4h5l1 6 5 2 5-4 4 5-4 4 2 5 5 1v5l-6 1-2 5 4 5-4 4-5-4-5 2-1 5h-5l-1-6-5-2-5 4-4-5 4-4-2-5-5-1v-5l6-1 2-5-4-5 4-4 5 4 5-2z', '#b9c2d0') + p('M20 17l12 7-12 8z', '#5fe08a'),
  hero: p('M5 14l10 9 9-16 9 16 10-9-4 25H9z', '#ffcf3a') + p('M9 36h30v6H9z', '#e09a1c') + o(24, 30, 4, '#e23a4a') + o(5, 13, 3, '#fff0a8') + o(43, 13, 3, '#fff0a8') + o(24, 6, 3, '#fff0a8'),
  skull: p(SKULL, '#efe6d2') + skullFace,
  reroll: l('M40 20A17 17 0 0 0 10 15M8 28a17 17 0 0 0 30 5', '#8fd0ff', 5) + p('M4 8l13 2-8 11zM44 40l-13-2 8-11z', '#8fd0ff'),
  sound: p('M5 18h9L26 7v34L14 30H5z', '#d9e0ea') + l('M32 17c4 4 4 10 0 14M37 11c8 8 8 18 0 26', '#8fd0ff', 3),
  book: p('M8 6h27c3 0 5 2 5 5v31H13c-3 0-5-2-5-5z', '#b0392e') + p('M13 36h27v6H13a3 3 0 0 1 0-6z', '#fff3da') + p('M24 13l3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z', '#ffcf3a'),
  egg: p('M24 5c9 5 14 15 14 24a14 14 0 0 1-28 0C10 20 15 10 24 5z', '#f0dcb8') + p('M10 27l6-4 5 5 6-6 5 5 6-3v5a14 14 0 0 1-28 0z', '#e5533d') + s('M20 11c-3 3-5 7-5 11l3-2c0-4 1-6 4-9z', '#fff'),
  swords: p(SWORD, '#eef3fa'),
  bow: l('M14 5c18 6 22 24 14 38', '#a8622e', 4) + l('M14 5l14 38', '#efe6d2', 0.6) + l('M5 33l34-16', '#d9b27a', 2.5) + p('M34 12l12 1-7 10z', '#e6ecf4'),
  staff: l('M10 44 28 18', '#8a5a34', 4) + p('M33 3l9 9-9 11-9-11z', '#b78bff') + s('M33 6l4 6-4 6z', '#f0e0ff'),
};

/** Inline SVG for one icon; an unknown name falls back to a star so nothing is ever left blank. */
export function icon(name: string, cls = ''): string {
  return `<svg class="ico ${cls}" viewBox="0 0 48 48" aria-hidden="true"><g stroke="#1d1226" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${DRAWINGS[name] ?? DRAWINGS['sigil-own']}</g></svg>`;
}
export const ICON_NAMES = Object.keys(DRAWINGS);
