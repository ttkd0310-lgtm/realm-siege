// Speech balloons over fighters and monsters. They are rare on purpose: one at a time in a fight,
// never twice the same line until its group has run out, and never over the panels. No sound.
import { Vector3, type PerspectiveCamera } from 'three';
import { ACTORS, standsOnWall } from '../../../shared/actor-catalog.ts';
import type { ActorDef } from '../../../shared/actor-types.ts';
import { sidePoint, STRUCTURE_SPOTS } from '../../../shared/castle-layout.ts';
import { CASTLE_HALF, SIDE_NAMES } from '../../../shared/game-constants.ts';
import type { FxEvent } from '../../../shared/protocol.ts';
import { FLAG_ATTACKING } from '../../../shared/snapshot-codec.ts';
import type { EntityTrack, GameState } from '../game-state.ts';
import { LINES, type Mood } from './banter-lines.ts';
import { h } from './dom-helpers.ts';

const KEY = 'realm-siege-banter';
const LIFE = 2.7, BALLOONS = 3;
/** Seconds between two lines nobody has caused, in a fight and by day. */
const NIGHT_GAP = [6, 10], DAY_GAP = [16, 28];
/** Kills of one hero in a row that are worth a boast. */
const STREAK = 6, STREAK_SECONDS = 2.5;

const SHIELDS = new Set(['holy_guard', 'holy_paladin', 'fury_bonewall', 'ivory_golem']);
const OWN: Record<string, Mood> = {
  m_skeleton: 'skeleton', m_boneknight: 'skeleton', m_archer: 'skeleton', m_ghoul: 'zombie', m_zombie: 'zombie', m_bomber: 'bomber', m_bloater: 'bloater', m_thief: 'thief',
  m_ladder: 'ladder', m_ram: 'ram', m_shield: 'foeShield', m_headless: 'headless', m_banshee: 'banshee', m_silencer: 'silencer', m_leaper: 'climber', m_spider: 'climber',
  m_burrower: 'burrower', m_pallbearer: 'pallbearer', m_crab: 'crab', m_mimic: 'mimic', m_drake: 'drake', m_drake2: 'drake', m_spitter: 'spitter', m_gargoyle: 'flyer', m_firebat: 'flyer', m_moth: 'flyer',
};
/** Things without a mouth. */
const MUTE = new Set(['m_ladderprop', 'm_phylactery', 'm_egg', 'm_stonethrower', 'fury_totem']);

/** What a fighter could talk about right now, most telling first. */
export function moodsOf(def: ActorDef, attacking: boolean, share: number, night: boolean, mine: boolean): Mood[] {
  if (MUTE.has(def.id)) return [];
  if (def.team === 1) {
    if (def.hp >= 10000) return ['boss'];
    const own = OWN[def.id];
    return share < 0.5 ? ['foeHurt', own ?? 'foe'] : own ? [own, own, 'foe'] : ['foe'];
  }
  if (!night) return def.cls === 'giant' || def.cls === 'summon' ? [] : ['quiet'];
  if (share < 0.18 && def.cls !== 'summon' && (def.cls !== 'hero' || mine)) return ['dying'];
  if (def.cls === 'hero') return !mine ? [] : share < 0.35 ? ['heroHurt'] : ['hero'];
  if (def.cls === 'giant') return ['beast'];
  if (def.cls === 'summon') return [];
  if (SHIELDS.has(def.id) && (attacking || share < 1)) return ['shield'];
  if (share < 0.45) return ['hurt'];
  if (!attacking) return standsOnWall(def) ? ['wall'] : [];
  if (def.cls === 'ranged') return ['bow', 'wall'];
  if (def.cls === 'mage') return ['magic'];
  return [def.id.startsWith('fury_') ? 'axe' : 'sword'];
}

interface Balloon { el: HTMLElement; id: number; x: number; y: number; z: number; tall: number; age: number }

export class Banter {
  readonly root = h('div', { id: 'banter' });
  on = localStorage.getItem(KEY) !== 'off';
  private state: GameState;
  private balloons: Balloon[] = [];
  private wait = 6;
  private decks = new Map<Mood, string[]>();
  private streak = 0;
  private streakAge = 99;
  private heroUp = true;
  private night = false;
  private at = new Vector3();
  private eye: PerspectiveCamera | null = null;

  constructor(state: GameState) {
    this.state = state;
    for (let i = 0; i < BALLOONS; i++) {
      const el = h('div', { class: 'balloon', hidden: true });
      this.root.append(el);
      this.balloons.push({ el, id: -1, x: 0, y: 0, z: 0, tall: 0, age: LIFE });
    }
  }

  setOn(on: boolean): void {
    this.on = on;
    localStorage.setItem(KEY, on ? 'on' : 'off');
    if (!on) for (const b of this.balloons) { b.age = LIFE; b.el.hidden = true; }
  }

  /** The next line of a group. The first ones come in the order they were written, later rounds shuffled. */
  private line(mood: Mood): string {
    let deck = this.decks.get(mood);
    if (!deck || deck.length === 0) {
      const again = !!deck;
      deck = [...LINES[mood]].reverse();
      if (again) for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      this.decks.set(mood, deck);
    }
    return deck.pop()!;
  }

  /** Whether a balloon at this point would stand free on the screen, clear of panels and other balloons. */
  private room(x: number, y: number, z: number): boolean {
    if (!this.eye) return false;
    const p = this.at.set(x, y, z).project(this.eye), sx = (p.x * 0.5 + 0.5) * innerWidth, sy = (0.5 - p.y * 0.5) * innerHeight;
    if (p.z > 1 || sx < 330 || sx > innerWidth - 130 || sy < 170 || sy > innerHeight - 180) return false;
    if (this.balloons.some(b => b.age < LIFE && Math.hypot(b.x - x, b.z - z) < 14)) return false;
    return document.elementFromPoint(sx, sy - 30)?.id === 'scene';
  }

  private put(mood: Mood, x: number, y: number, z: number, tall: number, id = -1): boolean {
    if (!this.on || !this.room(x, y + tall, z)) return false;
    const b = this.balloons.reduce((a, o) => (o.age > a.age ? o : a));
    if (b.age < LIFE) return false;
    Object.assign(b, { id, x, y, z, tall, age: 0 });
    b.el.textContent = this.line(mood);
    b.el.className = `balloon ${mood.startsWith('foe') || (id >= 0 && ACTORS[this.state.tracks.get(id)?.cur.def ?? -1]?.team === 1) ? 'foe' : ''}`;
    b.el.hidden = false;
    this.wait = Math.max(this.wait, NIGHT_GAP[0]);
    return true;
  }

  private by(t: EntityTrack | undefined, mood: Mood): boolean {
    const def = t && ACTORS[t.cur.def];
    return !!t && !!def && this.put(mood, t.x, t.y, t.z, 2.4 * def.scale, t.cur.id);
  }

  /** Someone close to a point, of one side. */
  private near(x: number, z: number, team: number, within: number): EntityTrack | undefined {
    let best: EntityTrack | undefined, d = within;
    for (const t of this.state.tracks.values()) {
      const def = ACTORS[t.cur.def], r = Math.hypot(t.x - x, t.z - z);
      if (def && (def.team === 1 ? 1 : 0) === team && !MUTE.has(def.id) && def.cls !== 'summon' && r < d) { d = r; best = t; }
    }
    return best;
  }

  /** The damage report is always visible. Off camera the guard's line goes with it. */
  misfire(ev: Extract<FxEvent, ['misfire', ...unknown[]]>): string {
    const [, owner, skill, speaker, wounded, wall, loss] = ev;
    const s = STRUCTURE_SPOTS[wall], who = this.state.view?.players[owner]?.name ?? 'Đồng đội';
    const harm = [];
    if (wounded) harm.push(`${wounded} quân ta bị thương`);
    if (s) harm.push(`${s.isGate ? 'cổng' : 'tường'} ${SIDE_NAMES[s.side]} mất ${loss} máu`);
    const report = `${who} dùng ${skill} trượt! ${harm.join(', ')}.`;
    if (!this.on) return report;
    const mood = s ? wounded ? 'bothHit' : 'wallHit' : 'friendlyHit';
    const t = this.state.tracks.get(speaker);
    if (t && ACTORS[t.cur.def]?.team === 0 && this.by(t, mood)) return report;
    return `${report} “${this.line(mood)}”`;
  }

  /** Moments that deserve a word at once, whoever was silent before. */
  hear(events: ReadonlyArray<FxEvent>): void {
    if (!this.on) return;
    for (const ev of events) {
      if (ev[0] === 'arrival') {
        const [x, z] = sidePoint(ev[1], 0);
        if (!this.by(this.near(x, z, 0, 38), 'arrival')) this.by(this.state.tracks.get(this.state.me?.heroId ?? -1), 'arrival');
      } else if (ev[0] === 'quip' && this.wait <= 3) {
        const t = this.state.tracks.get(ev[2]);
        if (t && (ev[1] === 'miss' || SHIELDS.has(ACTORS[t.cur.def]?.id))) this.by(t, ev[1]);
      } else if (ev[0] === 'h' && ev[1] === this.state.myId && ev[6] === 2) {
        this.streak = this.streakAge < STREAK_SECONDS ? this.streak + 1 : 1;
        this.streakAge = 0;
        if (this.streak === STREAK) this.by(this.state.tracks.get(this.state.me?.heroId ?? -1), 'streak');
      } else if (ev[0] === 'w') {
        const s = STRUCTURE_SPOTS[ev[1]], foe = Math.random() < 0.5;
        if (s) this.by(this.near(s.x, s.z, foe ? 1 : 0, 26), foe ? 'foeBroke' : 'broke');
      }
    }
  }

  /** A spell of wrath has begun; someone on that side has seen it coming. */
  gasp(x: number, z: number): void { this.by(this.near(x, z, 0, 40), 'wrath'); }

  /** A body that left the field in a silly way (see farewells.ts) may have a last word. */
  lastWord(mood: Mood, x: number, y: number, z: number): void {
    if (this.wait <= NIGHT_GAP[0] * 0.5) this.put(mood, x, y, z, 3);
  }

  private chatter(night: boolean): void {
    const free: Array<[EntityTrack, Mood[]]> = [], { me } = this.state;
    for (const t of this.state.tracks.values()) {
      const def = ACTORS[t.cur.def];
      if (!def || (def.team === 1 && Math.max(Math.abs(t.x), Math.abs(t.z)) > CASTLE_HALF + 40)) continue;
      const moods = moodsOf(def, (t.cur.flags & FLAG_ATTACKING) !== 0, t.cur.hp / 255, night, t.cur.id === me?.heroId);
      if (moods.length > 0) free.push([t, moods]);
    }
    // Both sides get their turn, however many more monsters there are.
    const foes = free.filter(([t]) => ACTORS[t.cur.def].team === 1), ours = free.filter(([t]) => ACTORS[t.cur.def].team !== 1);
    // A whole side may be outside the camera. Try the other one before giving up.
    for (const pool of Math.random() < 0.45 ? [foes, ours] : [ours, foes]) {
      const start = Math.floor(Math.random() * pool.length);
      for (let k = 0; k < Math.min(6, pool.length); k++) {
        const [t, moods] = pool[(start + k) % pool.length];
        if (this.by(t, moods[Math.floor(Math.random() * moods.length)])) return;
      }
    }
  }

  update(dt: number, camera: PerspectiveCamera): void {
    this.eye = camera;
    const { view, me } = this.state, night = view?.phase === 'night';
    this.streakAge += dt;
    if (!view || (view.phase !== 'day' && !night)) { for (const b of this.balloons) { b.age = LIFE; b.el.hidden = true; } this.night = false; return; }
    if (this.on) {
      const hero = this.state.tracks.get(me?.heroId ?? -1);
      if (this.night && !night) { this.wait = 0; if (hero) this.by(hero, 'dawn'); }
      if (this.heroUp && me && !me.heroAlive && night && this.last) this.put('heroDown', this.last[0], this.last[1], this.last[2], 1.5);
      if (hero) this.last = [hero.x, hero.y, hero.z];
      this.wait -= dt;
      if (this.wait <= 0) {
        const [a, b] = night ? NIGHT_GAP : DAY_GAP;
        this.chatter(night);
        this.wait = a + Math.random() * (b - a);
      }
    }
    this.heroUp = me?.heroAlive ?? true;
    this.night = night;
    for (const b of this.balloons) {
      if (b.age >= LIFE) continue;
      b.age += dt;
      const t = b.id >= 0 ? this.state.tracks.get(b.id) : undefined;
      if (t) { b.x = t.x; b.y = t.y; b.z = t.z; }
      const p = this.at.set(b.x, b.y + b.tall, b.z).project(camera);
      if (b.age >= LIFE || p.z > 1) { b.age = LIFE; b.el.hidden = true; continue; }
      const pop = Math.min(1, b.age / 0.14), size = pop < 1 ? 0.4 + pop * 0.7 : Math.max(1, 1.1 - (b.age - 0.14));
      b.el.style.transform = `translate(${((p.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((0.5 - p.y * 0.5) * innerHeight).toFixed(1)}px) translate(-50%, -100%) scale(${size.toFixed(2)})`;
      b.el.style.opacity = String(Math.min(1, (LIFE - b.age) * 4).toFixed(2));
    }
  }
  private last: [number, number, number] | null = null;
}
