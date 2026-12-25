// One match from first morning to the tenth night: phase flow, the per-tick
// order of systems, and the views sent to clients.
import type { FactionId } from '../../shared/actor-types.ts';
import { CARDS_PER_NIGHT, DAY_SECONDS, daySeconds, START_GOLD, TICK_SECONDS, TOTAL_NIGHTS } from '../../shared/game-constants.ts';
import type { BuildingView, Command, FxEvent, MatchView } from '../../shared/protocol.ts';
import {
  encodeSnapshot, FLAG_AIRBORNE, FLAG_ATTACKING, FLAG_BUFFED, FLAG_ON_WALL, FLAG_STUNNED, OWNER_NONE, STATUS_LOOT, type SnapshotEntity,
} from '../../shared/snapshot-codec.ts';
import { liftHero, newHeroGrowth } from './hero-control.ts';
import { restHero } from './hero-kit.ts';
import { tickBolts } from './bolts.ts';
import { canShift, HOUSE_MOVES, pruneBuildings, refreshHeroSkills, refreshPlayer, spawnHero, tickBuildings } from './buildings.ts';
import { handleCommand } from './command-handler.ts';
import { isAirborne, kill, tickStatuses } from './damage.ts';
import { awardNightSurvived } from './gold-rewards.ts';
import { actMonster, thinkMonster } from './monster-ai.ts';
import { actPlayerUnit, thinkPlayerUnit } from './player-unit-ai.ts';
import { ST, type Entity, type PlayerState } from './sim-types.ts';
import { TECH_POINTS_PER_MORNING, TECH_START_POINTS } from '../../shared/tech-catalog.ts';
import { emptyMods, modOf, squadSize } from './stat-modifiers.ts';
import { slotCooldown } from './skill-casting.ts';
import { AGES, ageOf, beastStage } from '../../shared/ages.ts';
import { isBossKind } from '../../shared/actor-catalog.ts';
import { GOLD_PER_NIGHT, RETRY_EASE, retriesFor, teamGold } from '../../shared/wave-table.ts';
import { dropChest, morningRerolls, refreshOffer } from './squad-growth.ts';
import { closeLog, openLog, keepBreakers } from './night-report.ts';
import { tickMoat } from './tech-rules.ts';
import { closeLair, openWilds, postAlly, tickStones } from './wilds.ts';
import { LAIR_DAY_SECONDS, LAIR_NIGHTS } from '../../shared/wilds.ts';
import { tickPreps } from './strike-forces.ts';
import { hideNight, shownForecast } from './scouting.ts';
import { newVisit } from '../../shared/expeditions.ts';
import { resetVisits, startPatrols, tickVisits } from './expeditions.ts';
import { tickWrath, wrathHouse } from './wrath.ts';
import { WRATH_MAX } from '../../shared/wrath.ts';
import { crewToCome, gangAtWork, layPlots, shownPlot, startPlots, tickPlots } from './plots.ts';
import { resetTerrain, tickTerrain } from './terrain.ts';
import { tickZones } from './zones.ts';
import { doingOf, endNightOrders } from './squad-orders.ts';
import { followAttacks, updatePosts } from './squad-posts.ts';
import { tickWall } from './wall-watch.ts';
import { drawHordes, WaveDirector } from './wave-director.ts';
import { World } from './world.ts';

const THINK_SECONDS = 0.4;
/** A night that drags on this long ends in a rush on the keep, so it cannot stall. */
const FRENZY_SECONDS = 300;
/** So few left, for so long, with nobody coming after them: they lose heart and the night is over. */
const STRAGGLERS = 3;
const ROUT_SECONDS = 25;
/** The keep is patched up a little each morning, but never fully. */
const KEEP_MORNING_REPAIR = 1000;
/** Most gold the interest perk can pay in one morning. */
const INTEREST_CAP = 200;

/** What the client shows as size and glow: job tier, beast stage or number of elite traits. */
function rankOfEntity(e: Entity): number {
  if (e.team === 1) return isBossKind(e.def) ? 0 : e.traits.length;
  if (!e.home) return 0;
  return e.def.cls === 'giant' ? beastStage(e.home.nights) : e.home.build?.tier ?? 0;
}

export class Match {
  readonly world: World;
  readonly director = new WaveDirector();
  private dayTimer = 0;
  private nightSeconds = 0;
  private stragglerSeconds = 0;
  tick = 0;

  constructor(seed = Date.now()) {
    this.world = new World(seed);
  }

  addPlayer(name: string, faction: FactionId): PlayerState {
    const p: PlayerState = {
      id: this.world.players.length, name, faction, ready: false, connected: true, gold: START_GOLD, techPoints: TECH_START_POINTS,
      tech: new Set(), kills: 0, stars: 0, autocast: true, mods: emptyMods(), hero: null, heroRespawn: 0, heroPath: -1, growth: newHeroGrowth(),
      xp: 0, cardLevel: 0, pendingCards: 0, offer: [], rerolls: 0, pinned: -1, chests: 0, sigilMoves: 0, houseMoves: HOUSE_MOVES, wrath: 0, visit: newVisit(), visitTicks: 0, visitX: 0, visitZ: 0, ghosts: [],
    };
    this.world.players.push(p);
    return p;
  }

  start(): void {
    const w = this.world;
    w.hordes = drawHordes(w);
    for (const p of w.players) {
      refreshPlayer(w, p);
      spawnHero(w, p);
    }
    this.beginDay(1);
  }

  /** Goes back to the morning of the night that was lost: houses, gold and levels stay as they are. */
  retry(): boolean {
    const w = this.world;
    if (w.phase !== 'lost' || this.retriesLeft <= 0) return false;
    this.retriesUsed++;
    for (const e of w.entities) if (e.team === 1) e.alive = false;
    w.compact();
    w.monstersAlive = 0;
    w.keepHp = w.keepMax;
    for (const p of w.players) if (!p.hero) { p.heroRespawn = 0; spawnHero(w, p); }
    this.beginDay(w.night, true);
    updatePosts(w);
    return true;
  }

  private retriesUsed = 0;
  get retriesLeft(): number {
    return Math.max(0, retriesFor(this.world.difficulty) - this.retriesUsed);
  }

  private beginDay(night: number, again = false): void {
    const w = this.world, keepAtDawn = w.keepHp;
    w.phase = 'day';
    resetVisits(w, again);
    w.night = night;
    w.retryEase = again ? w.retryEase * RETRY_EASE : 1;
    this.dayTimer = daySeconds(w.difficulty, night) + (LAIR_NIGHTS.includes(night) ? LAIR_DAY_SECONDS : 0);
    if (night > 1 || again) {
      // Nobody goes without: a night whose elite was never slain still leaves its chest.
      if (!w.chestDropped && !again) { w.night = night - 1; dropChest(w); w.night = night; }
      if (!again) awardNightSurvived(w);
      if (!again) for (const p of w.players) {
        let academy = 0;
        for (const b of w.buildings) if (b.alive && b.owner === p.id && b.kind === 'academy') academy += b.level;
        p.techPoints += TECH_POINTS_PER_MORNING + academy;
        p.gold += Math.min(INTEREST_CAP, Math.round(p.gold * modOf(p.mods, 'interest', 'melee')));
      }
      // Morning: walls are rebuilt and every squad is back to full strength.
      w.refreshStructures(true);
      if (w.difficulty < 4) w.keepHp = Math.min(w.keepMax, w.keepHp + KEEP_MORNING_REPAIR);
      for (const b of w.buildings) {
        b.hp = b.maxHp;
        if (!again) b.nights++;
        if (b.unit) b.reviveNow = true;
      }
      // Dawn ends the fog, grows the beasts and may bring the heroes their ultimate.
      for (const p of w.players) { refreshPlayer(w, p); refreshHeroSkills(w, p); }
      for (const e of w.entities) if (e.team === 0) e.hp = e.maxHp;
    }
    for (const p of w.players) { p.ready = false; p.houseMoves = HOUSE_MOVES; morningRerolls(w, p); }
    if (again) { w.nightLog = null; w.report = null; } else closeLog(w, keepAtDawn);
    w.chestDropped = false;
    w.zones = [];
    w.bolts = [];
    w.climbs = [];
    resetTerrain(w);
    w.wraths = [];
    w.preps.clear();
    this.director.plan(w, night, again);
    hideNight(w, again);
    w.plannedSides = this.director.attackSides;
    w.attackSides = w.intel.horde ? w.plannedSides : [];
    layPlots(w, again);
    endNightOrders(w);
    followAttacks(w);
    closeLair(w);
    openWilds(w, night);
    w.goldPerValue = (GOLD_PER_NIGHT[night - 1] * teamGold(w.players.length)) / Math.max(1, this.director.goldValue);
    w.nightValue = Math.max(1, this.director.goldValue);
    w.xpPerValue = CARDS_PER_NIGHT[night - 1] / Math.max(1, this.director.goldValue);
    if (!again && night > 1 && ageOf(night) > ageOf(night - 1)) w.emit(['a', `Thời đại mới: ${AGES[ageOf(night)].name}!`]);
    w.emit(['a', again ? `Đánh lại đêm ${night}. Lần này quái yếu hơn, hãy dùng hết vàng và thẻ!` : night === 1 ? 'Bình minh. Dựng quân trước khi đêm xuống!' : `Đã qua đêm ${night - 1}. Chuẩn bị cho đêm ${night}!`]);
  }

  private beginNight(): void {
    closeLair(this.world);
    postAlly(this.world, this.director.attackSides[0]);
    this.world.phase = 'night';
    // Whoever did not pay for scouts sees now where they come from, and the squads set out.
    this.world.attackSides = this.director.attackSides;
    followAttacks(this.world);
    startPatrols(this.world);
    startPlots(this.world);
    this.world.nightLog = openLog(this.world);
    this.nightSeconds = 0;
    this.stragglerSeconds = 0;
    this.world.frenzy = false;
    if (this.world.event === 'fog') for (const p of this.world.players) refreshPlayer(this.world, p);
    this.world.emit(['a', `Đêm ${this.world.night} bắt đầu!`]);
  }

  /** Test aid: grants gold and, when night > 0, clears the field and jumps to that day. */
  cheat(playerId: number, gold: number, night: number): void {
    const w = this.world;
    const p = w.players[playerId];
    if (p) { p.gold += gold; p.techPoints += night > 0 ? 30 : 0; }
    if (night <= 0 || (w.phase !== 'day' && w.phase !== 'night')) return;
    for (const e of w.entities) if (e.team === 1) e.alive = false;
    w.compact();
    w.monstersAlive = 0;
    w.night = night - 1;
    this.beginDay(night);
    if (p) liftHero(w, p, 1 + Math.round((night - 1) * 1.9));
    updatePosts(w);
  }

  /** Ends a night that is won already but for a few monsters nobody can reach. */
  private routStragglers(dt: number): void {
    const w = this.world;
    if (!this.director.finished || w.monstersAlive <= 0 || w.monstersAlive > STRAGGLERS || crewToCome(w) > 0 || gangAtWork(w)) { this.stragglerSeconds = 0; return; }
    this.stragglerSeconds += dt;
    if (this.stragglerSeconds < ROUT_SECONDS) return;
    const left = w.entities.filter(e => e.alive && e.team === 1);
    if (left.some(e => isBossKind(e.def))) return;
    this.stragglerSeconds = 0;
    for (const e of left) kill(w, e, null);
    w.emit(['a', 'Tàn quân tháo chạy!']);
  }

  command(playerId: number, cmd: Command): string | null {
    const p = this.world.players[playerId];
    return p ? handleCommand(this.world, p, cmd) : 'Không tìm thấy người chơi.';
  }

  step(): void {
    const w = this.world;
    if (w.phase !== 'day' && w.phase !== 'night') return;
    // The clock only stops for a lone player; anyone joining sets it going again.
    if (w.paused && w.players.filter(p => p.connected).length !== 1) w.paused = false;
    if (w.paused) { this.tick++; return; }
    const dt = TICK_SECONDS;
    this.tick++;
    w.time += dt;

    if (w.phase === 'day') {
      this.dayTimer -= dt;
      const active = w.players.filter(p => p.connected);
      const allReady = active.length > 0 && active.every(p => p.ready);
      // Without a clock, the first player who is ready gives the others a normal day's length to finish.
      if (this.dayTimer === Infinity && active.some(p => p.ready)) this.dayTimer = DAY_SECONDS;
      if (this.dayTimer <= 0 || allReady) this.beginNight();
    } else {
      this.director.tick(w, dt);
      this.nightSeconds += dt;
      if (!w.frenzy && this.nightSeconds > FRENZY_SECONDS) {
        w.frenzy = true;
        w.emit(['a', 'Bầy quái nổi điên, lao thẳng vào chính điện!']);
      }
      this.routStragglers(dt);
    }

    w.hash.rebuild(w.entities);
    w.runDelayed();
    tickZones(w, dt);
    tickBolts(w, dt);
    for (const p of w.players) restHero(p, dt);
    tickStones(w);
    tickVisits(w);
    tickWrath(w);
    tickWall(w);
    tickTerrain(w);
    tickPlots(w, this.director.finished);
    if (w.phase === 'night' && this.tick % 20 === 0) { tickMoat(w); tickPreps(w); }
    const count = w.entities.length;
    for (let i = 0; i < count; i++) {
      const e = w.entities[i];
      if (!e.alive) continue;
      tickStatuses(w, e, dt);
      if (!e.alive) continue;
      if (e.lifetime >= 0) {
        e.lifetime -= dt;
        if (e.lifetime <= 0) { kill(w, e, null); continue; }
      }
      if (e.attackTimer > 0) e.attackTimer -= dt;
      for (let k = 0; k < e.skillTimers.length; k++) if (e.skillTimers[k] > 0) e.skillTimers[k] -= dt;
      if (e.attackFlash > 0) e.attackFlash -= dt;
      e.thinkTimer -= dt;
      const think = e.thinkTimer <= 0;
      if (think) e.thinkTimer = THINK_SECONDS;
      if (e.team === 1) {
        if (think) thinkMonster(w, e);
        actMonster(w, e, dt);
      } else {
        if (think) thinkPlayerUnit(w, e);
        actPlayerUnit(w, e, dt);
      }
    }

    tickBuildings(w, dt);
    w.tellHeroHits();
    for (const p of w.players) refreshOffer(w, p);
    for (const p of w.players) {
      if (!p.hero && p.heroRespawn > 0) {
        p.heroRespawn -= dt;
        if (p.heroRespawn <= 0) spawnHero(w, p);
      }
    }
    w.compact();
    pruneBuildings(w);

    if (w.keepHp <= 0) {
      w.phase = 'lost';
      w.emit(['a', 'Chính điện đã sụp đổ. Thành thất thủ!']);
    } else if (w.phase === 'night' && this.director.finished && crewToCome(w) === 0 && w.monstersAlive <= 0) {
      if (w.night >= TOTAL_NIGHTS) {
        w.phase = 'won';
        closeLog(w, w.keepHp);
        w.emit(['a', 'Bình minh thứ mười. Các bạn đã giữ được thành!']);
      } else {
        this.beginDay(w.night + 1);
        updatePosts(w);
      }
    }
  }

  drainFx(): FxEvent[] {
    return this.world.fx.splice(0);
  }

  snapshot(): Uint8Array {
    const list: SnapshotEntity[] = [];
    for (const e of this.world.entities) {
      if (!e.alive) continue;
      const t = e.statusTime;
      let flags = 0;
      if (e.attackFlash > 0) flags |= FLAG_ATTACKING;
      if (e.onWall) flags |= FLAG_ON_WALL;
      if (isAirborne(e)) flags |= FLAG_AIRBORNE;
      if (t[ST.stun] > 0) flags |= FLAG_STUNNED;
      if (t[ST.haste] > 0 || t[ST.guard] > 0) flags |= FLAG_BUFFED;
      const status = (t[ST.slow] > 0 ? 1 : 0) | (t[ST.root] > 0 ? 2 : 0) | (t[ST.dot] > 0 ? 4 : 0) | (t[ST.vuln] > 0 ? 8 : 0)
        | (t[ST.weak] > 0 ? 16 : 0) | (t[ST.invuln] > 0 ? 32 : 0) | (t[ST.taunt] > 0 ? 64 : 0) | (e.loot > 0 ? STATUS_LOOT : 0);
      list.push({
        id: e.id, def: e.def.index, owner: e.team === 1 ? OWNER_NONE : e.owner, flags, x: e.x, z: e.z,
        hp: Math.ceil((e.hp / e.maxHp) * 255), facing: e.facing, status, level: e.level, rank: rankOfEntity(e),
      });
    }
    return encodeSnapshot(this.tick, list);
  }

  view(hostId: number): MatchView {
    const w = this.world;
    const buildings: BuildingView[] = w.buildings.filter(b => b.alive).map(b => {
      const p = w.players[b.owner];
      const lead = b.members[0];
      return {
        id: b.id, owner: b.owner, kind: b.kind, unit: b.unit?.id, x: b.x, z: b.z, w: b.w, d: b.d, rot: b.rot, slot: b.slot, level: b.level,
        hp: Math.round(b.hp), maxHp: b.maxHp, side: b.side, pinned: b.pinned, stance: b.stance, alive: b.members.length,
        rally: b.rally, doing: doingOf(w, b), members: b.members.map(m => m.id),
        size: b.unit && p ? squadSize(b.unit, b.mods) : 0, build: b.build ?? undefined,
        cooldowns: b.skills.map((s, i) => (s.def.trigger !== 'manual' ? -1 : lead ? Math.ceil(slotCooldown(w, lead, i)) : 99)), spent: b.spent, formations: b.formations, loose: b.settledOn === w.night,
      };
    });
    return {
      phase: w.phase, night: w.night, timer: w.phase !== 'day' ? 0 : this.dayTimer === Infinity ? -1 : Math.max(0, Math.ceil(this.dayTimer)),
      enemiesLeft: w.monstersAlive + this.director.remaining + crewToCome(w), keepHp: Math.round(w.keepHp), keepMax: w.keepMax,
      structureHp: w.structures.map(s => Math.round(s.hp)), structureMax: w.structures.map(s => s.maxHp),
      wallLevel: [...w.wallLevel], attackSides: [...w.attackSides],
      hordes: w.hordes, forecast: shownForecast(w, this.director.forecast), preps: [...w.preps],
      players: w.players.map(p => {
        const house = wrathHouse(w, p);
        return {
          id: p.id, name: p.name, faction: p.faction, ready: p.ready, connected: p.connected, gold: Math.floor(p.gold),
          techPoints: p.techPoints, tech: [...p.tech], kills: p.kills, stars: p.stars, autocast: p.autocast, heroAlive: !!p.hero,
          heroPath: p.heroPath, heroId: p.hero?.id ?? -1, heroHp: Math.ceil(p.hero?.hp ?? 0), heroMaxHp: p.hero?.maxHp ?? 0,
          heroLevel: p.growth.level, heroXp: Math.round(p.growth.xp * 100) / 100, heroPoints: p.growth.points, heroMastery: p.growth.mastery,
          heroSkills: p.growth.skills, heroEvolutions: p.growth.evolutions, heroEnergy: Math.floor(p.growth.energy), heroRanks: p.growth.ranks,
          heroSigils: p.growth.sigils, dashIn: Math.max(0, Math.ceil(p.growth.dashReadyAt - w.time)),
          heroElements: p.growth.elements, relics: p.growth.relics, relicOffer: p.growth.relicOffer,
          heroCooldowns: p.hero ? p.hero.skills.map((_, i) => Math.max(0, Math.ceil(p.hero!.skillTimers[i] ?? 0))) : [Math.max(0, Math.ceil(p.heroRespawn))],
          xp: Math.round(p.xp * 100) / 100, cardLevel: p.cardLevel, pendingCards: p.pendingCards, offer: p.offer, rerolls: p.rerolls,
          pinned: p.pinned, chests: p.chests, sigilMoves: p.sigilMoves, houseMoves: canShift(p) ? 99 : p.houseMoves, wrath: Math.floor(p.wrath), wrathMax: house ? WRATH_MAX : 0,
          wrathBlocked: house?.razedOn === w.night, visit: { ...p.visit },
        };
      }),
      buildings, lair: w.lair && { x: w.lair.x, z: w.lair.z, unit: w.lair.unit, cleared: w.lair.cleared }, stones: w.stones, terrain: w.terrain.map(t => ({ ...t })), plots: w.plots.map(shownPlot), hostId, difficulty: w.difficulty, retries: this.retriesLeft, report: w.report, breakers: w.phase === 'lost' ? keepBreakers(w) : [], paused: w.paused,
    };
  }
}
