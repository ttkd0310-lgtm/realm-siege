// What waits outside the castle by day: a lair whose lord guards an artifact, and the
// singing stones that wake an old tree to fight for the castle.
import { findActor } from '../../shared/actor-catalog.ts';
import { isInsideCastle, sidePoint } from '../../shared/castle-layout.ts';
import type { Side } from '../../shared/game-constants.ts';
import { ALLY_ID, LAIR_LORDS, LAIR_NIGHTS, LAIR_SPOTS, STONE_COUNT, STONE_DISTANCE, STONE_NIGHT, STONE_REACH } from '../../shared/wilds.ts';
import { attackEntity, attackReady, canTarget, distance } from './combat.ts';
import { applyStatus, dealDamage, round1 } from './damage.ts';
import { offerRelics } from './hero-relics.ts';
import { separate, stepToward } from './movement.ts';
import { ST, type Entity } from './sim-types.ts';
import type { World } from './world.ts';

export interface Lair { x: number; z: number; unit: string; lord: Entity; cleared: boolean }

/** Farther than any hero can shoot, so nobody picks the lord off from out of its sight. */
const LAIR_LEASH = 42;
/** Each lair's lord is tougher than the last, to keep up with a hero that has found its ultimate. */
const LORD_HP = [2.4, 7, 16];
const LORD_DMG = [1.1, 1.8, 2.6];
const BLOW_EVERY = 4.2;
const BLOW_WARNING = 1.1;
const BLOW_HIT = 3;
const MAX_BROOD = 4;
const ALLY_POST = 7;

/** A creature of the lair: it never joins the horde and does not count as part of the night. */
function denizen(world: World, id: string, x: number, z: number, hpScale: number): Entity {
  const e = world.spawn(findActor(id)!, -1, x, z, 1, null, hpScale);
  e.lair = true;
  e.dmg *= world.monsterDmg;
  world.monstersAlive--;
  return e;
}

export function openWilds(world: World, night: number): void {
  const turn = LAIR_NIGHTS.indexOf(night);
  if (turn >= 0) {
    const [x, z] = LAIR_SPOTS[Math.floor(world.rng() * LAIR_SPOTS.length)];
    const unit = LAIR_LORDS[turn % LAIR_LORDS.length];
    // Its strength follows the night but not the size of the horde, for a lone hero must be able to win.
    const lord = denizen(world, unit, x, z, world.monsterHp * LORD_HP[turn]);
    lord.dmg *= LORD_DMG[turn];
    lord.skillTimers = [BLOW_EVERY];
    world.lair = { x, z, unit, lord, cleared: false };
    world.emit(['a', `Hang ${lord.def.name} đã mở. Hạ nó trước khi trời tối để lấy cổ vật!`]);
  }
  if (night === STONE_NIGHT && world.ally === null && world.stones.length === 0) {
    const start = world.rng() * Math.PI * 2;
    for (let i = 0; i < STONE_COUNT; i++) {
      const a = start + (i / STONE_COUNT) * Math.PI * 2;
      world.stones.push([round1(Math.cos(a) * STONE_DISTANCE), round1(Math.sin(a) * STONE_DISTANCE)]);
    }
    world.emit(['a', `${STONE_COUNT} viên đá hát hiện quanh thành. Nhặt đủ để đánh thức Cổ Thụ!`]);
  }
  if (world.ally && !world.ally.alive) wakeAlly(world, 0, 0);
  else if (world.ally) growAlly(world, world.ally);
}

/** At dusk the lair closes, taken or not. */
export function closeLair(world: World): void {
  for (const e of world.entities) if (e.lair) e.alive = false;
  if (world.lair && !world.lair.cleared) world.emit(['a', 'Trời tối, hang đã đóng.']);
  world.lair = null;
}

export function onLairDeath(world: World, e: Entity): void {
  const lair = world.lair;
  if (!lair || lair.lord !== e || lair.cleared) return;
  lair.cleared = true;
  for (const o of world.entities) if (o.lair) o.alive = false;
  world.emit(['d', round1(e.x), round1(e.z), e.def.scale]);
  world.emit(['a', `Đã hạ ${e.def.name}! Mở bảng tướng (H) để chọn cổ vật.`]);
  offerRelics(world);
}

export function actDenizen(world: World, e: Entity, dt: number): void {
  const lair = world.lair;
  if (!lair || e.statusTime[ST.stun] > 0) return;
  const t = world.hash.nearest(lair.x, lair.z, LAIR_LEASH, o => !o.onWall && !isInsideCastle(o.x, o.z) && canTarget(e, o));
  e.target = t;
  if (!t) {
    // Nobody here: back to the den, where it licks its wounds.
    stepToward(e, lair.x, lair.z, dt, 0.5);
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.1 * dt);
    return;
  }
  if (e === lair.lord && e.skillTimers[0] <= 0) {
    e.skillTimers[0] = BLOW_EVERY;
    e.attackFlash = 0.5;
    blow(world, e, t);
  }
  const reach = e.range + t.radius + e.radius * 0.5;
  if (distance(e, t) > reach) stepToward(e, t.x, t.z, dt, reach * 0.9);
  else if (attackReady(e)) attackEntity(world, e, t);
  separate(world, e);
}

/** Every heavy blow is shown on the ground first, so a hero on the move can dodge it. */
function blow(world: World, e: Entity, t: Entity): void {
  const mark = (x: number, z: number, radius: number, fx: string, wait: number, after?: (o: Entity) => void): void => {
    x = round1(x);
    z = round1(z);
    world.emit(['g', x, z, radius, wait]);
    world.later(wait, () => {
      if (!e.alive) return;
      world.emit(['s', fx, x, z, radius]);
      world.hash.forEachNear(x, z, radius, o => {
        if (o.team === e.team) return;
        if (dealDamage(world, o, e.dmg * BLOW_HIT, e.def.dtype, e) > 0) after?.(o);
      });
    });
  };
  switch (e.def.id) {
    case 'm_lair_spider':
      for (let i = 0; i < 4; i++) {
        const a = world.rng() * Math.PI * 2, d = i === 0 ? 0 : 3 + world.rng() * 3;
        mark(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, 2.6, 'poisonCloud', BLOW_WARNING + i * 0.25, o => applyStatus(o, 'slow', 2, 0.5, e));
      }
      return;
    case 'm_lair_wraith': {
      mark(t.x, t.z, 4, 'curse', BLOW_WARNING, o => applyStatus(o, 'weak', 3, 0.3, e));
      const brood = world.entities.filter(o => o.alive && o.lair).length - 1;
      for (let i = brood; i < Math.min(MAX_BROOD, brood + 2); i++) denizen(world, 'm_skeleton', e.x + world.rng() * 4 - 2, e.z + world.rng() * 4 - 2, world.monsterHp);
      return;
    }
    default: mark(t.x, t.z, 5, 'groundSlam', BLOW_WARNING, o => applyStatus(o, 'stun', 0.6, 1, e));
  }
}

/** A hero touching a stone picks it up; the last one brings the tree. */
export function tickStones(world: World): void {
  for (const p of world.players) {
    const hero = p.hero;
    if (!hero || world.stones.length === 0) continue;
    const i = world.stones.findIndex(([x, z]) => Math.hypot(x - hero.x, z - hero.z) <= STONE_REACH);
    if (i < 0) continue;
    const [x, z] = world.stones.splice(i, 1)[0];
    world.emit(['s', 'healRain', x, z, 4]);
    if (world.stones.length > 0) { world.emit(['a', `Đá hát: ${STONE_COUNT - world.stones.length}/${STONE_COUNT}`]); continue; }
    wakeAlly(world, p.id, 0, x, z);
    world.emit(['a', 'Cổ Thụ đã thức giấc và về giữ thành!']);
  }
}

function wakeAlly(world: World, owner: number, side: Side, x?: number, z?: number): void {
  const [px, pz] = sidePoint(side, 0, ALLY_POST);
  const e = world.spawn(findActor(ALLY_ID)!, world.ally?.owner ?? owner, x ?? px, z ?? pz);
  world.ally = e;
  growAlly(world, e);
  postAlly(world, side);
}

/** The tree grows with the nights, so that it still matters at the end. */
function growAlly(world: World, e: Entity): void {
  e.maxHp = Math.round(e.def.hp * world.monsterHp);
  e.hp = e.maxHp;
  e.dmg = e.def.dmg * world.monsterHp;
}

/** Stands in front of the gate that is about to be attacked. */
export function postAlly(world: World, side: Side): void {
  if (world.ally) [world.ally.postX, world.ally.postZ] = sidePoint(side, 5, ALLY_POST);
}
