// The single room: lobby, the running match, and fan-out of state to sockets.
import { describePlayers, keepBreakers } from './sim/night-report.ts';
import type { WebSocket } from 'ws';
import { FACTION_IDS, type FactionId } from '../shared/actor-types.ts';
import { MAX_PLAYERS, SNAPSHOT_EVERY_TICKS, TICK_SECONDS, VIEW_EVERY_TICKS } from '../shared/game-constants.ts';
import { parseCommand, PROTOCOL_VERSION, type Command, type MatchView, type ServerMessage } from '../shared/protocol.ts';
import { noRanks } from '../shared/hero-growth.ts';
import { freshTerrain } from '../shared/terrain-sides.ts';
import { log } from './log.ts';
import { newVisit } from '../shared/expeditions.ts';
import { Match } from './sim/match.ts';

const CHEATS = process.env.REALM_SIEGE_CHEATS === '1';

/** A match whose players have all dropped waits this long, standing still, for one of them to return. */
const EMPTY_SECONDS = Number(process.env.REALM_SIEGE_EMPTY_SECONDS ?? 180);

interface Seat {
  id: number;
  name: string;
  faction: FactionId;
  ready: boolean;
  /** The browser that holds the seat; empty for clients that do not say. */
  key: string;
  socket: WebSocket | null;
}

export class GameRoom {
  private seats: Seat[] = [];
  private match: Match | null = null;
  private difficulty = 0;
  private timer: NodeJS.Timeout | null = null;
  private emptyTimer: NodeJS.Timeout | null = null;

  connect(socket: WebSocket): void {
    let seat: Seat | null = null;
    socket.on('message', (data, isBinary) => {
      if (isBinary) return;
      let raw: unknown;
      try { raw = JSON.parse(String(data)); } catch { return; }
      const cmd = parseCommand(raw);
      if (!cmd) return;
      try {
        if (cmd.t === 'join') {
          if (!seat) seat = this.join(socket, cmd.name, cmd.key ?? '');
          return;
        }
        // A tab that lost its seat to a newer one has nothing more to say.
        if (seat && seat.socket === socket) this.handle(seat, cmd);
      } catch (err) {
        log('room.command_failed', { cmd: cmd.t, error: String(err) });
      }
    });
    socket.on('close', () => {
      if (!seat || seat.socket !== socket) return;
      seat.socket = null;
      log('room.left', { seat: seat.id });
      if (this.match) {
        const p = this.match.world.players[seat.id];
        if (p) p.connected = false;
        if (this.seats.every(s => !s.socket)) {
          const over = this.match.world.phase === 'won' || this.match.world.phase === 'lost';
          if (over) this.reset('everyone left');
          else {
            if (this.emptyTimer) clearTimeout(this.emptyTimer);
            this.emptyTimer = setTimeout(() => this.reset('everyone left'), EMPTY_SECONDS * 1000).unref();
          }
        }
      } else {
        this.seats = this.seats.filter(s => s !== seat);
        this.seats.forEach((s, i) => { s.id = i; });
        for (const s of this.seats) this.send(s, { t: 'welcome', id: s.id, version: PROTOCOL_VERSION });
      }
      this.broadcastView();
    });
    socket.on('error', err => log('room.socket_error', { error: String(err) }));
  }

  /** Whoever is here and sat down first; never someone who has left. */
  private get hostId(): number {
    return this.seats.find(s => s.socket)?.id ?? 0;
  }

  private join(socket: WebSocket, name: string, key: string): Seat | null {
    const own = key ? this.seats.find(s => s.key === key) : undefined;
    // Someone who dropped mid-match gets their seat back by rejoining under the same name.
    const empty = own ?? this.seats.find(s => !s.socket && s.name === name) ?? (this.match ? this.seats.find(s => !s.socket) : undefined);
    let seat = empty;
    if (!seat) {
      if (this.match) { this.sendTo(socket, { t: 'error', msg: 'Trận đang diễn ra, hãy chờ ván sau.' }); return null; }
      if (this.seats.length >= MAX_PLAYERS) { this.sendTo(socket, { t: 'error', msg: 'Phòng đã đủ 4 người.' }); return null; }
      const taken = new Set(this.seats.map(s => s.faction));
      seat = { id: this.seats.length, name, faction: FACTION_IDS.find(f => !taken.has(f)) ?? 'holy', ready: false, key, socket: null };
      this.seats.push(seat);
    }
    const older = seat.socket;
    seat.socket = socket;
    seat.name = name;
    seat.key = key;
    if (older) { this.sendTo(older, { t: 'replaced' }); older.close(); }
    if (this.emptyTimer) clearTimeout(this.emptyTimer);
    this.emptyTimer = null;
    const p = this.match?.world.players[seat.id];
    if (p) p.connected = true;
    log('room.joined', { seat: seat.id, rejoin: !!empty });
    this.send(seat, { t: 'welcome', id: seat.id, version: PROTOCOL_VERSION });
    this.broadcastView();
    return seat;
  }

  private handle(seat: Seat, cmd: Command): void {
    if (cmd.t === 'restart') {
      if (this.match && (seat.id === this.hostId || this.match.world.phase === 'won' || this.match.world.phase === 'lost')) this.reset('restart');
      return;
    }
    if (!this.match) {
      if (cmd.t === 'faction') seat.faction = cmd.faction;
      else if (cmd.t === 'ready') seat.ready = cmd.ready;
      else if (cmd.t === 'difficulty' && seat.id === this.hostId) this.difficulty = cmd.level;
      // Anyone may start: waiting for a host who walked off helps nobody.
      else if (cmd.t === 'start') this.start();
      this.broadcastView();
      return;
    }
    if (cmd.t === 'retry') {
      if (this.match.retry()) { log('match.retry', { night: this.match.world.night }); this.sendView(); }
      return;
    }
    if (cmd.t === 'cheat') {
      if (CHEATS) { this.match.cheat(seat.id, cmd.gold, cmd.night); this.sendView(); }
      return;
    }
    const error = this.match.command(seat.id, cmd);
    if (error) {
      const w = this.match.world;
      log('match.command_refused', { cmd: cmd.t, night: w.night, phase: w.phase, reason: error });
      this.send(seat, { t: 'error', msg: error });
    } else this.sendView();
  }

  private start(): void {
    const match = new Match();
    for (const s of this.seats) match.addPlayer(s.name, s.faction);
    match.world.difficulty = this.difficulty;
    match.start();
    this.match = match;
    log('match.started', { players: this.seats.length, factions: this.seats.map(s => s.faction) });
    let last = performance.now(), acc = 0, slow = 0;
    this.timer = setInterval(() => {
      const now = performance.now();
      if (this.emptyTimer) { last = now; return; }
      acc = Math.min(acc + (now - last) / 1000, 0.25);
      last = now;
      while (acc >= TICK_SECONDS) {
        acc -= TICK_SECONDS;
        const t0 = performance.now();
        try {
          this.stepOnce(match);
        } catch (err) {
          log('match.tick_failed', { tick: match.tick, error: err instanceof Error ? err.stack : String(err) });
        }
        if (performance.now() - t0 > 40 && ++slow % 20 === 1) log('match.slow_tick', { ms: Math.round(performance.now() - t0), entities: match.world.entities.length });
      }
    }, 25);
  }

  private stepOnce(match: Match): void {
    const before = match.world.phase;
    match.step();
    const fx = match.drainFx();
    if (fx.length > 0) this.broadcast({ t: 'fx', e: fx });
    if (match.tick % SNAPSHOT_EVERY_TICKS === 0) {
      const snap = match.snapshot();
      for (const s of this.seats) if (s.socket?.readyState === 1 && s.socket.bufferedAmount < 262144) s.socket.send(snap);
    }
    if (match.tick % VIEW_EVERY_TICKS === 0 || match.world.phase !== before) this.sendView();
    if (match.world.phase !== before) {
      const w = match.world;
      log('match.phase', { phase: w.phase, night: w.night, difficulty: w.difficulty, keep: Math.round(w.keepHp), retries: match.retriesLeft, players: describePlayers(w), ...(w.phase === 'lost' ? { breakers: keepBreakers(w) } : {}) });
    }
  }

  private reset(reason: string): void {
    if (this.timer) clearInterval(this.timer);
    if (this.emptyTimer) clearTimeout(this.emptyTimer);
    this.emptyTimer = null;
    this.timer = null;
    this.match = null;
    this.seats = this.seats.filter(s => s.socket);
    this.seats.forEach((s, i) => { s.id = i; s.ready = false; });
    log('room.reset', { reason });
    for (const s of this.seats) this.send(s, { t: 'welcome', id: s.id, version: PROTOCOL_VERSION });
    this.broadcastView();
  }

  private lobbyView(): MatchView {
    return {
      phase: 'lobby', night: 0, timer: 0, enemiesLeft: 0, keepHp: 0, keepMax: 1, structureHp: [], structureMax: [],
      wallLevel: [1, 1, 1, 1], attackSides: [], buildings: [], hostId: this.hostId, difficulty: this.difficulty, report: null, breakers: [], retries: 0, paused: false, lair: null, stones: [], terrain: freshTerrain(), plots: [],
      hordes: ['undead', 'abyss'], forecast: { event: null, kinds: [], bosses: [], elites: 0, strikes: [], scouted: false, hidden: 0 }, preps: [],
      players: this.seats.map(s => ({
        id: s.id, name: s.name, faction: s.faction, ready: s.ready, connected: !!s.socket, gold: 0, techPoints: 0, tech: [],
        kills: 0, stars: 0, autocast: true, heroAlive: false, heroCooldowns: [], heroPath: -1, heroId: -1, heroHp: 0, heroMaxHp: 0,
        heroLevel: 1, heroXp: 0, heroPoints: 0, heroMastery: 0, heroSkills: [], heroEvolutions: [], heroEnergy: 0, heroRanks: noRanks(), heroSigils: [], dashIn: 0, heroElements: [], relics: [], relicOffer: [],
        xp: 0, cardLevel: 0, pendingCards: 0, offer: [], rerolls: 0, pinned: -1, chests: 0, sigilMoves: 0, houseMoves: 0, wrath: 0, wrathMax: 0, wrathBlocked: false, visit: newVisit(),
      })),
    };
  }

  private sendView(): void {
    if (this.match) this.broadcast({ t: 'view', v: this.match.view(this.hostId) });
  }

  private broadcastView(): void {
    this.broadcast({ t: 'view', v: this.match ? this.match.view(this.hostId) : this.lobbyView() });
  }

  private broadcast(msg: ServerMessage): void {
    const text = JSON.stringify(msg);
    for (const s of this.seats) if (s.socket?.readyState === 1) s.socket.send(text);
  }

  private send(seat: Seat, msg: ServerMessage): void {
    if (seat.socket) this.sendTo(seat.socket, msg);
  }

  private sendTo(socket: WebSocket, msg: ServerMessage): void {
    if (socket.readyState === 1) socket.send(JSON.stringify(msg));
  }
}
