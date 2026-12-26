// Turns the server's visual event tuples into projectiles, effects, shake and messages.
import { surfaceY } from './comic/terrain.ts';
import { STRUCTURE_SPOTS } from '../../shared/castle-layout.ts';
import { CASTLE_HALF, SIDE_NAMES, WALL_HEIGHT } from '../../shared/game-constants.ts';
import { ACTORS } from '../../shared/actor-catalog.ts';
import type { FxEvent } from '../../shared/protocol.ts';
import { startCast } from './cast-poses.ts';
import type { GameSounds } from './audio/game-sounds.ts';
import type { CameraController } from './camera-controller.ts';
import type { GameState } from './game-state.ts';
import { bossFell, bossStage, startMove } from './boss-moves.ts';
import { LANE, type GroundWarnings } from './ground-warnings.ts';
import type { HitFeedback } from './hit-feedback.ts';
import type { LiveSigns } from './live-signs.ts';
import type { ProjectileView } from './projectile-view.ts';
import { attackStyle } from './comic/attack-styles.ts';
import { FLOOD_WIDTH, plotStage, SLAB_WIDTH } from './comic/land-plots.ts';
import type { VfxManager } from './vfx-manager.ts';

export interface FxTargets {
  state: GameState;
  vfx: VfxManager;
  projectiles: ProjectileView;
  warnings: GroundWarnings;
  camera: CameraController;
  sounds: GameSounds;
  hits: HitFeedback;
  signs: LiveSigns;
  toast(text: string): void;
  banner(text: string): void;
  /** A blow heavy enough to stop the picture for an instant. */
  impact(): void;
}

const ZONE_REPLAY_SECONDS = 2.4;
const HEAVY = new Set(['meteor', 'groundSlam', 'fireExplosion', 'boulder', 'lightningStrike', 'holySmite', 'tornado']);

/** Height of a point that sits on the wall line (towers, wall hits) versus the ground. */
function heightAt(x: number, z: number, onWall: number, onGround: number): number {
  return Math.abs(Math.max(Math.abs(x), Math.abs(z)) - CASTLE_HALF) < 2 ? onWall : surfaceY(x, z) + onGround;
}

export function playFxEvents(events: FxEvent[], t: FxTargets): void {
  t.vfx.onUltimateLand = (_x, _z, radius) => { t.camera.addShake(1.5); t.sounds.boom(radius); t.impact(); };
  bossStage.vfx = t.vfx;
  bossStage.shake = n => t.camera.addShake(n);
  for (const ev of events) {
    switch (ev[0]) {
      case 's': {
        const [, name, x, z, radius] = ev;
        t.vfx.play(name, x, z, radius);
        t.sounds.skill(name, radius);
        if (name === 'shield' && radius >= 3) t.vfx.ward(x, z, radius, 0xffcf5a, 2.4);
        if (HEAVY.has(name) || radius >= 7) t.camera.addShake(Math.min(1.2, 0.25 + radius * 0.07));
        break;
      }
      case 'c':
        startCast(ev[1]);
        t.vfx.cast(ev[2], ev[3], ev[4], ev[5]);
        break;
      case 'z': {
        const [, name, x, z, radius, seconds, vx, vz] = ev;
        // A looping effect lasts a couple of seconds, so a long zone replays it along its path.
        const plays = Math.min(8, Math.ceil(seconds / ZONE_REPLAY_SECONDS));
        for (let i = 1; i < plays; i++) {
          const at = i * ZONE_REPLAY_SECONDS;
          setTimeout(() => t.vfx.play(name, x + vx * at, z + vz * at, radius), at * 1000);
        }
        break;
      }
      case 'b':
        t.projectiles.fly(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8], ev[9], ev[10] === 1);
        t.sounds.shot(ev[2] === 'fireImpact' ? 1 : 0);
        break;
      case 'x': t.projectiles.stopFlight(ev[1]); break;
      case 'g':
        t.warnings.show(ev[1], ev[2], ev[3], ev[4]);
        break;
      case 'm': {
        const [, id, move, shape, x, z, x2, z2, size, wind, act] = ev;
        startMove(id, move, x, z, x2, z2, wind, act);
        if (move === 'broken') t.warnings.cancel(id);
        else t.warnings.mark(id, shape, x, z, x2, z2, size, wind);
        break;
      }
      case 'p': {
        const from = t.state.tracks.get(ev[1]), to = t.state.tracks.get(ev[2]);
        t.sounds.shot(ev[3]);
        if (!from || !to) break;
        const def = ACTORS[from.cur.def], ts = ACTORS[to.cur.def]?.scale ?? 1;
        if (def) t.projectiles.fire(attackStyle(def), def, from.x, from.y, from.z, to.x, to.y + 1.3 * ts, to.z);
        break;
      }
      case 't': {
        const [, x1, z1, x2, z2, kind] = ev;
        t.sounds.shot(kind);
        const by = kind < 2 ? t.projectiles.shooterAt(x1, z1) : null;
        if (kind === 3) t.projectiles.lightning(x1, surfaceY(x1, z1) + 1.6, z1, x2, surfaceY(x2, z2) + 1.6, z2);
        else if (by) t.projectiles.fire(attackStyle(by.def), by.def, x1, by.y, z1, x2, heightAt(x2, z2, WALL_HEIGHT * 0.6, 1), z2);
        else if (kind === 2) t.projectiles.shoot(x1, surfaceY(x1, z1) + 3, z1, x2, surfaceY(x2, z2) + 0.3, z2, 2);
        else t.projectiles.shoot(x1, heightAt(x1, z1, WALL_HEIGHT + 3, 1.5), z1, x2, heightAt(x2, z2, WALL_HEIGHT * 0.6, 1), z2, kind);
        break;
      }
      case 'h': t.hits.blow(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]); break;
      case 'q': t.signs.show(ev); break;
      case 'gain': t.signs.gain(ev[1], ev[2]); break;
      case 'd': {
        const [, x, z, scale] = ev;
        t.sounds.death(scale);
        if (scale >= 2.5 && bossFell(x, z)) break;
        t.vfx.burst(x, surfaceY(x, z), z, scale, 0xd9cdb4, scale >= 3 ? 26 : 5);
        if (scale >= 3) {
          t.vfx.play('fireExplosion', x, z, scale * 2.2);
          t.camera.addShake(1.3);
        }
        break;
      }
      case 'k': {
        // The gun of a plot fires, or its harm sets out (comic/land-plots.ts).
        const [, plot, side, x, z, x2, z2, seconds] = ev;
        plotStage.land?.strike(plot, side, x, z, x2, z2, seconds);
        if (plot === 'flood' || plot === 'rockfall') {
          t.warnings.mark(-9, LANE, x, z, x2, z2, plot === 'flood' ? FLOOD_WIDTH : SLAB_WIDTH, seconds);
          setTimeout(() => t.sounds.boom(8), seconds * 1000);
        }
        break;
      }
      case 'w': {
        const spot = STRUCTURE_SPOTS[ev[1]];
        if (!spot) break;
        t.vfx.play('wallCrater', spot.x, spot.z, 6);
        t.vfx.burst(spot.x, WALL_HEIGHT * 0.5, spot.z, 2.2, 0x8a8478, 30);
        t.camera.addShake(1);
        t.sounds.wallBreak();
        t.toast(`${spot.isGate ? 'Cổng' : 'Tường'} mặt ${SIDE_NAMES[spot.side]} đã vỡ!`);
        break;
      }
      case 'a': {
        const text = ev[1];
        if (/xuất hiện/.test(text)) t.sounds.roar();
        else if (/^Đợt cuối/.test(text)) t.sounds.horn(131, 123.5);
        else if (/nổi điên/.test(text)) t.sounds.horn(98, 92.5);
        else if (/^Đêm \d+ bắt đầu/.test(text)) t.sounds.horn();
        else if (/^Chính điện đang bị/.test(text)) t.sounds.horn(196, 185);
        if (/^Đêm \d+ bắt đầu|xuất hiện|nổi điên|^Chính điện đang bị/.test(text)) t.banner(text);
        else t.toast(text);
        break;
      }
      default:
    }
  }
}
