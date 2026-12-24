// Builds client/third-party/eteru-vfx.mjs: one shared Eteru runtime plus the preset
// settings this game uses, so every effect shares a single copy of the renderer.
// Usage: node tools/build-eteru-vfx-bundle.mjs <path-to-Eteru-ThreeJS-VFX-clone>
// Source: https://github.com/SunneV/Eteru-ThreeJS-VFX (Apache-2.0).
import {writeFileSync, copyFileSync} from 'node:fs'
import {resolve, dirname} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repo = resolve(process.argv[2] ?? '')
if (!process.argv[2]) throw new Error('Pass the path of an Eteru-ThreeJS-VFX clone (after npm install).')

/** Game effect name -> published Eteru preset id. */
const PRESETS = {
  fireExplosion: 377, fireImpact: 327, frostNova: 454, chainLightning: 503,
  lightningStrike: 501, heal: 703, healRain: 609, holySmite: 701, resurrect: 711,
  poisonCloud: 626, shield: 801, meteor: 411, boulder: 372, groundSlam: 259,
  roots: 568, tornado: 75, arrowRain: 368, curse: 924, summon: 859, implosion: 578,
  warCry: 780, slash: 269, frostBreath: 499, wallCrater: 325, boneDust: 304,
}

const api = await import(pathToFileURL(resolve(repo, 'src/api/index.js')).href)
const {makeTemplate} = await import(pathToFileURL(resolve(repo, 'scripts/assets.mjs')).href)
const TOKEN = '__ETERU_THREEJS_VFX_USER_PRESET_853AE3__'

// Each export is run against a stub template so we capture the resolved
// settings and the renderer kinds without generating a full module per preset.
const kinds = new Set()
const settings = {}
for (const [name, id] of Object.entries(PRESETS)) {
  const doc = await api.get(id)
  const result = await api.exportDoc(doc, 'threejs-module', {
    loadTemplate: async used => { for (const k of used ?? []) kinds.add(k); return JSON.stringify(TOKEN) },
  })
  settings[name] = JSON.parse(JSON.parse(result.files[0].data))
}

const template = await makeTemplate([...kinds])
const token = JSON.stringify(TOKEN)
if (!template.includes(token)) throw new Error('Eteru template layout changed: preset placeholder not found.')
const body = template.replace(token, JSON.stringify('null')) + `
/** Preset settings by game effect name. */
export const presets = ${JSON.stringify(settings)};
/** Creates one effect instance from a named preset: {group, update(seconds), duration, setLOD, dispose}. */
export function createNamedEffect(name, options = {}) {
  const p = presets[name];
  if (!p) throw new Error('Unknown Eteru preset ' + name);
  if (p.level === "composition" || p.level === "effect" && p.render) return createComposition(p, options);
  return createVFX({ ...p, ...options });
}
`
const out = resolve(here, '../client/third-party/eteru-vfx.mjs')
writeFileSync(out, body)
copyFileSync(resolve(repo, 'LICENSE'), resolve(here, '../client/third-party/ETERU-LICENSE.txt'))
copyFileSync(resolve(repo, 'NOTICE'), resolve(here, '../client/third-party/ETERU-NOTICE.txt'))
console.log(`Wrote ${out}: ${(body.length / 1024).toFixed(0)} KiB, ${Object.keys(settings).length} presets, kinds: ${[...kinds].join(', ')}`)
