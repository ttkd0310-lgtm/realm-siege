// WebSocket link to the server: JSON for commands and views, binary for snapshots.
import { PROTOCOL_VERSION, type Command, type FxEvent, type MatchView, type ServerMessage } from '../../shared/protocol.ts';
import { decodeSnapshot, type SnapshotEntity } from '../../shared/snapshot-codec.ts';

export interface NetHandlers {
  welcome(id: number): void;
  view(v: MatchView): void;
  fx(events: FxEvent[]): void;
  snapshot(tick: number, entities: SnapshotEntity[]): void;
  error(msg: string): void;
  closed(): void;
  /** The game was opened in a newer tab of this browser, which has the seat now. */
  replaced(): void;
}

const KEY = 'realm-siege-browser', RELOADED = 'realm-siege-reloaded';
function browserKey(): string {
  let key = localStorage.getItem(KEY);
  if (!key) localStorage.setItem(KEY, key = Array.from({ length: 20 }, () => Math.floor(Math.random() * 36).toString(36)).join(''));
  return key;
}

/** A page left open over an update still runs the old game: load the new one, but never in a loop. */
function reloadIfOld(version: string): void {
  if (version === PROTOCOL_VERSION) { sessionStorage.removeItem(RELOADED); return; }
  if (sessionStorage.getItem(RELOADED) === version) return;
  sessionStorage.setItem(RELOADED, version);
  location.reload();
}

const RETRY_MS = 2000;

export class Net {
  private socket: WebSocket | null = null;
  private handlers: NetHandlers;
  /** The connection broke and is being tried again. */
  private lost = false;

  constructor(handlers: NetHandlers) {
    this.handlers = handlers;
  }

  connect(name: string): void {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${proto}://${location.host}`);
    socket.binaryType = 'arraybuffer';
    this.socket = socket;
    socket.onopen = () => { this.lost = false; this.send({ t: 'join', name, key: browserKey() }); };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      if (!this.lost) this.handlers.closed();
      this.lost = true;
      setTimeout(() => { if (!this.socket) this.connect(name); }, RETRY_MS);
    };
    socket.onmessage = ev => {
      if (ev.data instanceof ArrayBuffer) {
        const snap = decodeSnapshot(ev.data);
        if (snap) this.handlers.snapshot(snap.tick, snap.entities);
        return;
      }
      let msg: ServerMessage;
      try { msg = JSON.parse(ev.data as string) as ServerMessage; } catch { return; }
      if (msg.t === 'welcome') { reloadIfOld(msg.version); this.handlers.welcome(msg.id); }
      else if (msg.t === 'replaced') { this.socket = null; this.handlers.replaced(); }
      else if (msg.t === 'view') this.handlers.view(msg.v);
      else if (msg.t === 'fx') this.handlers.fx(msg.e);
      else if (msg.t === 'error') this.handlers.error(msg.msg);
    };
  }

  get connected(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  send(cmd: Command): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(cmd));
  }
}
