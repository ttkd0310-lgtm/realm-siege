// Cooldown skills: when a unit decides to cast, and what each skill op does.
// Sigils arrive already folded into a ReadySkill; the few that act at cast time are handled here.
import { BUFF_STATUSES, type DamageType, type SkillDef } from '../../shared/actor-types.ts';
import { findActor, isBossKind } from '../../shared/actor-catalog.ts';
import { isInsideCastle, sidePoint } from '../../shared/castle-layout.ts';
import { SIDE_NORMAL } from '../../shared/game-constants.ts';
import {
  CHAIN_RADIUS, CHAIN_SHARE, DOUBLE_DELAY, DRAIN_SECONDS, DRAIN_WAIT, ECHO_DELAY, ECHO_POWER, FOCUS_POWER, FOCUS_RADIUS, TRAIL_SECONDS, WIDE_RADIUS, TRAIL_SHARE, type ReadySkill,
} from '../../shared/sigil-catalog.ts';
import { canTarget, isRanged, distance } from './combat.ts';
import { applyStatus, dealDamage, heal, kill, round1 } from './damage.ts';
import { blockAtWalls } from './movement.ts';
import { ST, type Entity } from './sim-types.ts';
import { perkOf } from './stat-modifiers.ts';
import { onHeroCast } from './hero-relics.ts';
import { during, ifFar, NO_DEED, noteHeal, noteSigil, noteSkill, within, type Deed } from './deeds.ts';
import { HERO_SQUAD } from '../../shared/squad-build.ts';
import { ULTIMATE } from '../../shared/hero-kits.ts';
import { canAfford, heroOwner, payForCast } from './hero-kit.ts';
import { addBolt } from './bolts.ts';
import { FriendlyFire } from './friendly-fire.ts';
import { risksFriendlyFire } from '../../shared/friendly-fire.ts';
import { tryReaction } from './tech-rules.ts';
import type { World } from './world.ts';
import { addZone } from './zones.ts';

const BIG_TARGET_HP = 600;
/** Skills that come back this fast are not saved up for a crowd. */
const QUICK_SKILL = 8;
const CLUSTER_SIZE = 4;
/** A hero left to itself keeps the ultimate for a crowd, for something this tough, or for a keep under attack. */
const ULTIMATE_CROWD = 8, ULTIMATE_HP = 4000, KEEP_ALARM = 3;
/** Seconds until a skill is ready again when the echo perk triggers. */
const ECHO_COOLDOWN = 2;
const STRIKE_RADIUS = 2.5;
const BOSS_WINDUP = 1.2;
const PUSH_REST = 9;
const EVO_TWICE_DELAY = 0.8;
const DEBUFFS = [ST.stun, ST.slow, ST.root, ST.vuln, ST.dot, ST.weak];

function skillRange(e: Entity, sk: SkillDef): number {
  return sk.range > 0 ? sk.range : Math.max(e.range, sk.radius);
}

/** Seconds until a slot is ready. Skills cast by the leader belong to the house, so they survive the leader's death. */
export function slotCooldown(world: World, e: Entity, slot: number): number {
  if (e.skills[slot]?.leaderOnly && e.home) return Math.max(0, (e.home.slotReadyAt[slot] ?? 0) - world.time);
  return Math.max(0, e.skillTimers[slot] ?? 0);
}

function setCooldown(world: World, e: Entity, slot: number, seconds: number): void {
  if (e.skills[slot]?.leaderOnly && e.home) e.home.slotReadyAt[slot] = world.time + seconds;
  else e.skillTimers[slot] = seconds;
}

/** Casts at most one ready skill whose trigger holds. Called from the AI think step. */
export function tryAutoSkill(world: World, e: Entity): void {
  if (e.statusTime[ST.stun] > 0 || e.statusTime[ST.silence] > 0) return;
  for (let i = 0; i < e.skills.length; i++) {
    const rs = e.skills[i];
    if (rs.closed || rs.def.careful || (rs.leaderOnly && e.home && e.home.members[0] !== e)) continue;
    if (slotCooldown(world, e, i) > 0 || !canAfford(world, e, rs.def)) continue;
    if (tryTrigger(world, e, i, rs)) return;
  }
}

function tryTrigger(world: World, e: Entity, slot: number, rs: ReadySkill): boolean {
  const sk = rs.def;
  const manual = sk.trigger === 'manual';
  const player = e.team === 0 ? world.players[e.owner] : undefined;
  // A hero in the player's hands leaves its skills to the player as well.
  if (manual && (!player?.autocast || (e === player.hero && player.connected && world.time < player.growth.ownSkillsUntil))) return false;
  const range = skillRange(e, sk);
  // Curses and screams still find those on the wall, even when they cannot wound them.
  const reaches = (o: Entity): boolean => canTarget(e, o) || (o.alive && o.team !== e.team && o.onWall && isRanged(e));
  const enemyInRange = (): Entity | null => {
    if (e.target && e.target.alive && distance(e, e.target) <= range) return e.target;
    return world.hash.nearest(e.x, e.z, range, o => o.team !== e.team && reaches(o));
  };
  const cast = (t: Entity | null): boolean => {
    if (!t) return false;
    castSkill(world, e, slot, t.x, t.z, t);
    return true;
  };

  switch (manual ? 'enemyCluster' : sk.trigger) {
    case 'enemyNear': {
      // Units with a dash prefer a ranged enemy: that is what the charge is for.
      const dash = sk.ops.some(op => op.op === 'dash');
      return cast((dash && world.hash.nearest(e.x, e.z, range, o => o.team !== e.team && o.range > 6 && canTarget(e, o))) || enemyInRange());
    }
    case 'enemyCluster': {
      const t = enemyInRange();
      if (!t) return false;
      const crowd = world.hash.countNear(t.x, t.z, Math.max(3, sk.radius), o => o.team !== e.team);
      if (manual && slot === ULTIMATE && e === player?.hero) {
        return crowd >= ULTIMATE_CROWD || t.maxHp >= ULTIMATE_HP || world.time - world.keepHitAt < KEEP_ALARM ? cast(t) : false;
      }
      return crowd >= (manual ? sk.cooldown < QUICK_SKILL ? 1 : 3 : CLUSTER_SIZE) || t.maxHp >= BIG_TARGET_HP * 2 ? cast(t) : false;
    }
    case 'bigTarget':
      return cast(e.target && e.target.alive && e.target.maxHp >= BIG_TARGET_HP && distance(e, e.target) <= range
        ? e.target
        : world.hash.nearest(e.x, e.z, range, o => o.team !== e.team && o.maxHp >= BIG_TARGET_HP && canTarget(e, o)));
    case 'allyHurt':
      return cast(world.hash.nearest(e.x, e.z, range, o => o.team === e.team && o.hp < o.maxHp * 0.7 && canMend(e, o)));
    case 'selfHurt':
      if (e.hp >= e.maxHp * 0.6) return false;
      castSkill(world, e, slot, e.x, e.z, e.target);
      return true;
    case 'enemyBuffed':
      return cast(world.hash.nearest(e.x, e.z, range, o => o.team !== e.team && (o.statusTime[ST.haste] > 0 || o.statusTime[ST.guard] > 0)));
    default: return false;
  }
}

/** Player-ordered cast at a ground point; false when it is not ready. */
export function castManual(world: World, e: Entity, slot: number, x: number, z: number): boolean {
  const rs = e.skills[slot];
  if (!rs || rs.closed || !canAfford(world, e, rs.def) || !e.alive || slotCooldown(world, e, slot) > 0 || e.statusTime[ST.stun] > 0 || e.statusTime[ST.silence] > 0) return false;
  const range = skillRange(e, rs.def);
  const dx = x - e.x, dz = z - e.z;
  const d = Math.hypot(dx, dz);
  if (d > range && d > 0) {
    x = e.x + (dx / d) * range;
    z = e.z + (dz / d) * range;
  }
  const risk = world.phase === 'night' && e.team === 0 && risksFriendlyFire(rs.def) ? new FriendlyFire(e, rs.def) : undefined;
  castSkill(world, e, slot, x, z, null, drawnPower(world, e, slot), risk);
  risk?.finish(world);
  return true;
}

/** How much stronger a held skill has become; letting go ends the draw. */
function drawnPower(world: World, e: Entity, slot: number): number {
  const g = heroOwner(world, e)?.growth, gather = e.skills[slot].def.gather;
  if (!g) return 1;
  const held = gather && g.gatherSlot === slot ? Math.min(1, (world.time - g.gatherAt) / gather.seconds) : 0;
  g.gatherSlot = -1;
  return 1 + held * ((gather?.power ?? 1) - 1);
}

/** Which choices of the player are behind a skill; null for monsters. */
function deedOf(world: World, e: Entity, slot: number): Deed | null {
  if (e.team !== 0 || e.owner < 0) return null;
  const build = e.home?.build, s = build?.slots[slot];
  if (build) return { ...NO_DEED, owner: e.owner, squad: e.home!.id, sigils: build.sigils, card: !s ? null : s.evo !== undefined ? 'rise' : slot > 0 ? s.source : null };
  return e.home ? null : { ...NO_DEED, owner: e.owner, squad: HERO_SQUAD, sigils: heroOwner(world, e)?.growth.sigils ?? [] };
}

export function castSkill(world: World, e: Entity, slot: number, tx: number, tz: number, target: Entity | null, drawn = 1, risk?: FriendlyFire): void {
  during(world, deedOf(world, e, slot), () => cast(world, e, slot, tx, tz, target, drawn, risk));
}

function cast(world: World, e: Entity, slot: number, tx: number, tz: number, target: Entity | null, drawn: number, risk?: FriendlyFire): void {
  const rs = e.skills[slot];
  world.signBook.x = e.x;
  world.signBook.z = e.z;
  if (world.deed) noteSkill(world, world.deed, 1, 'times');
  if (rs.drain) noteSigil(world, 'drain', -rs.def.cooldown * e.cooldownMult * (1 - 1 / (1 + DRAIN_WAIT)));
  payForCast(world, e, rs.def);
  let cooldown = rs.def.cooldown * e.cooldownMult;
  const refund = perkOf(world.players, e, 'skillEcho');
  if (refund > 0 && world.rng() < refund) cooldown = Math.min(cooldown, ECHO_COOLDOWN);
  if (e.onWall) cooldown /= 1 + perkOf(world.players, e, 'bulwark');
  setCooldown(world, e, slot, cooldown);
  const tempo = slot > 0 ? perkOf(world.players, e, 'tempo') : 0;
  if (tempo > 0 && e.home) setCooldown(world, e, 0, Math.max(0, slotCooldown(world, e, 0) - tempo));
  e.attackFlash = 0.5;
  e.casts++;
  onHeroCast(world, e);
  const self = rs.def.center === 'self';
  world.emit(['c', e.id, rs.def.name, round1(self ? e.x : tx), round1(self ? e.z : tz), round1(rs.def.radius)]);
  if (isBossKind(e.def)) {
    // Heavy blows of a boss land on the marked spot, so there is time to see them coming.
    world.emit(['g', round1(self ? e.x : tx), round1(self ? e.z : tz), rs.def.radius, BOSS_WINDUP]);
    world.later(BOSS_WINDUP, () => { if (e.alive) release(world, e, slot, rs, tx, tz, target?.alive ? target : null, 1); });
    return;
  }
  const { flight, rush } = rs.def;
  if (rush) startRush(world, e, slot, rs, tx, tz);
  else if (flight) launch(world, e, slot, rs, tx, tz, drawn, risk);
  else release(world, e, slot, rs, tx, tz, target, drawn, risk);
  /** Later repeats: a shot flies again, a charge only goes off again where the hero is. */
  const repeat = (x: number, z: number, power: number): void => {
    if (flight) launch(world, e, slot, rs, x, z, power * drawn, risk);
    else if (rush) release(world, e, slot, rs, e.x, e.z, null, power);
    else release(world, e, slot, rs, x, z, again(), power * drawn, risk);
    risk?.finish(world);
  };
  const again = (): Entity | null => (target?.alive ? target : null);
  const reaction = perkOf(world.players, e, 'reaction');
  if (reaction > 0) during(world, null, () => tryReaction(world, e, tx, tz, rs.hit * reaction * damageScale(e)));
  if (rs.leaderOnly && perkOf(world.players, e, 'evoTwice') > 0) {
    risk?.wait();
    world.later(EVO_TWICE_DELAY, () => repeat(tx, tz, 1));
  }
  if (rs.double) {
    risk?.wait();
    const off = (): number => (world.rng() - 0.5) * rs.def.radius;
    within(world, { extra: 'double' }, () => world.later(DOUBLE_DELAY, () => repeat(tx + off(), tz + off(), 1)));
  }
  if (rs.echo) {
    risk?.wait();
    // The mirror gives every hero skill an echo it does not need a sigil for.
    const source: Partial<Deed> = world.deed?.sigils.includes('echo') ? { extra: 'echo' } : { relic: 'mirror' };
    within(world, source, () => world.later(ECHO_DELAY, () => repeat(tx, tz, ECHO_POWER)));
  }
}

/** Sends the skill's shots along the aimed line. */
function launch(world: World, e: Entity, slot: number, rs: ReadySkill, tx: number, tz: number, power: number, risk?: FriendlyFire): void {
  if (!e.alive) return;
  const f = rs.def.flight!, count = f.count ?? 1, scale = damageScale(e) * power, width = f.width * (1 + perkOf(world.players, e, 'skillRadius')), x0 = e.x, z0 = e.z;
  const strike = striker(world, e, slot, rs, scale);
  const aim = Math.hypot(tx - e.x, tz - e.z) > 0.1 ? Math.atan2(tx - e.x, tz - e.z) : e.facing;
  e.facing = aim;
  for (let i = 0; i < count; i++) {
    const a = aim + (count > 1 ? (i / (count - 1) - 0.5) * (f.fan ?? 0) * Math.PI / 180 : 0);
    risk?.wait();
    addBolt(world, rs.def.fx, {
      risk,
      x: e.x, z: e.z, dx: Math.sin(a), dz: Math.cos(a), speed: f.speed, length: f.length, pierce: !!f.pierce, back: !!f.back, source: e,
      width, strike: o => strike(o, f.amount * scale, f.dtype, Math.abs((o.x - x0) * Math.cos(a) - (o.z - z0) * Math.sin(a)) - o.radius > width / WIDE_RADIUS),
      land: (x, z) => release(world, e, slot, rs, x, z, null, power, risk),
    });
  }
}

/** Sends the hero itself along the aimed line, no further than the aimed point. */
function startRush(world: World, e: Entity, slot: number, rs: ReadySkill, tx: number, tz: number): void {
  const r = rs.def.rush!, g = heroOwner(world, e)?.growth;
  if (!g) return;
  const d = Math.hypot(tx - e.x, tz - e.z), seconds = Math.max(2, Math.min(r.length, d)) / r.speed, scale = damageScale(e);
  const strike = striker(world, e, slot, rs, scale);
  g.dashX = d > 0.1 ? (tx - e.x) / d : Math.sin(e.facing);
  g.dashZ = d > 0.1 ? (tz - e.z) / d : Math.cos(e.facing);
  g.dashSpeed = r.speed;
  g.dashUntil = world.time + seconds;
  const deed = world.deed;
  g.rush = {
    width: r.width, seen: new Set(), strike: o => during(world, deed, () => strike(o, r.amount * scale, r.dtype)),
    land: () => during(world, deed, () => release(world, e, slot, rs, e.x, e.z, null, 1)),
  };
  e.hasOrder = false;
  if (r.safe) applyStatus(e, 'invuln', seconds + 0.1, 1, e);
}

/** `far`: only the wider reach of its sigil has found this body. */
type Strike = (o: Entity, amount: number, dtype: DamageType, far?: boolean) => void;
/** One hit of a skill, with everything its sigils and combo add to it. */
function striker(world: World, e: Entity, slot: number, rs: ReadySkill, scale: number): Strike {
  return (o, amount, dtype, far = false) => {
    if (!o.alive) return;
    const had = o.hp, tuned = rs.resonance ? DEBUFFS.some(s => o.statusTime[s] > 0) ? 1.5 : 0.8 : 1;
    amount *= tuned;
    const combo = rs.def.combo;
    if (combo?.on.some(s => o.statusTime[ST[s]] > 0)) {
      amount *= combo.mult;
      world.emit(['s', 'shatter', round1(o.x), round1(o.z), 1.5]);
    }
    const dealt = ifFar(world, far, () => dealDamage(world, o, amount, dtype, e));
    if (rs.resonance) noteSigil(world, 'resonance', Math.min(had, dealt) - Math.min(had, dealt / tuned));
    if (o.alive) return;
    if (rs.drain) {
      const wait = slotCooldown(world, e, slot);
      noteSigil(world, 'drain', Math.min(wait, DRAIN_SECONDS));
      setCooldown(world, e, slot, Math.max(0, wait - DRAIN_SECONDS));
    }
    if (rs.chain) {
      world.emit(['s', 'fireImpact', round1(o.x), round1(o.z), CHAIN_RADIUS]);
      within(world, { extra: 'chain' }, () => world.hash.forEachNear(o.x, o.z, CHAIN_RADIUS, q => {
        if (q.team !== e.team && !isBossKind(q.def)) dealDamage(world, q, rs.hit * CHAIN_SHARE * scale, dtype, e);
      }));
    }
  };
}

/** Carries out one casting of a skill at a share of its power. */
function release(world: World, e: Entity, slot: number, rs: ReadySkill, tx: number, tz: number, target: Entity | null, power: number, risk?: FriendlyFire): void {
  const sk = rs.def;
  const radius = sk.radius * (1 + perkOf(world.players, e, 'skillRadius'));
  const cx = sk.center === 'self' ? e.x : tx;
  const cz = sk.center === 'self' ? e.z : tz;
  const scale = damageScale(e) * power;
  const healScale = scale * (1 + perkOf(world.players, e, 'healPower'));
  // A sweep covers only what lies before the caster.
  const aim = Math.atan2(tx - e.x, tz - e.z), half = (sk.arc ?? 360) * Math.PI / 360, open = half >= Math.PI;
  const inArc = (x: number, z: number): boolean => {
    if (open) return true;
    const turn = Math.atan2(x - e.x, z - e.z) - aim;
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= half;
  };
  const before = (o: Entity): boolean => inArc(o.x, o.z) || Math.hypot(o.x - e.x, o.z - e.z) < o.radius + e.radius;
  if (open) world.emit(['s', sk.fx, round1(cx), round1(cz), round1(radius)]);
  else {
    world.emit(['s', sk.fx, round1(cx + Math.sin(aim) * radius * 0.5), round1(cz + Math.cos(aim) * radius * 0.5), round1(radius * 0.7)]);
    e.facing = aim;
  }
  for (const fx of sk.accents ?? []) world.emit(['s', fx, round1(cx), round1(cz), round1(radius)]);
  const enemies = (visit: (o: Entity) => void) => world.hash.forEachNear(cx, cz, radius, o => { if (o.team !== e.team && before(o)) visit(o); });
  const allies = (visit: (o: Entity) => void) => world.hash.forEachNear(cx, cz, radius, o => { if (o.team === e.team) visit(o); });

  const strike = striker(world, e, slot, rs, scale);
  /** What the squeezed reach has left out counts against its sigil. */
  const missed = (x: number, z: number, r: number, amount: number, dtype: DamageType, sweep: boolean): void => {
    if (!world.nightLog || !world.deed?.sigils.includes('focus')) return;
    world.hash.forEachNear(x, z, r / FOCUS_RADIUS, o => {
      if (o.team === e.team || Math.hypot(o.x - x, o.z - z) <= r + 0.01 || (sweep && !before(o))) return;
      noteSigil(world, 'focus', -Math.min(o.hp, Math.max(0, (amount * scale) / FOCUS_POWER - o.block) * (1 - (dtype === 'phys' ? o.physRes : o.magRes))));
    });
  };

  const impact = (x: number, z: number, r: number, amount: number, dtype: DamageType, sweep: boolean): void => {
    if (r === radius) missed(x, z, r, amount, dtype, sweep);
    world.hash.forEachNear(x, z, r, o => {
      if (sweep && !before(o)) return;
      if (o.team !== e.team) {
        if (risk) risk.hit = true;
        strike(o, amount * scale, dtype, r === radius && Math.hypot(o.x - x, o.z - z) > r / WIDE_RADIUS);
      } else risk?.touch(o);
    });
    risk?.masonry(world, x, z, r, sweep ? inArc : undefined);
  };

  for (const op of sk.ops) {
    switch (op.op) {
      case 'damage':
        if (op.area === 'target') {
          const t = target ?? world.hash.nearest(cx, cz, 3, o => o.team !== e.team);
          if (t) strike(t, op.amount * scale, op.dtype);
        } else if (op.area === 'radius') {
          impact(cx, cz, radius, op.amount, op.dtype, true);
        } else {
          chain(world, e, target, cx, cz, op.jumps ?? 4, o => strike(o, op.amount * scale, op.dtype));
        }
        break;
      case 'strikes': {
        // A single delayed strike lands after its gap; a volley starts at once.
        const wait = op.count === 1 ? op.gap : 0;
        const r = op.spread > 0 ? STRIKE_RADIUS : radius;
        for (let i = 0; i < op.count; i++) {
          risk?.wait();
          world.later(wait + i * op.gap, () => {
            const a = world.rng() * Math.PI * 2, d = Math.sqrt(world.rng()) * op.spread;
            let x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
            const near = op.spread > 0 ? world.hash.nearest(x, z, 6, o => o.team !== e.team) : null;
            if (near) { x = near.x; z = near.z; }
            world.emit(['s', sk.fx, round1(x), round1(z), r]);
            impact(x, z, r, op.amount, op.dtype, false);
            risk?.finish(world);
          });
        }
        break;
      }
      case 'zone':
        addZone(world, e, sk.fx, cx, cz, radius, op, scale, healScale);
        break;
      case 'status': {
        const afflict = (o: Entity, strength: number | undefined): void => {
          applyStatus(o, op.status, op.seconds, strength, e);
          if (op.status === 'dot') o.dotDeed = world.deed;
        };
        if (op.to === 'self') applyStatus(e, op.status, op.seconds, op.power, e);
        else if (op.to === 'target') { if (target) afflict(target, op.power); }
        else if (op.to === 'enemies') enemies(o => afflict(o, op.status === 'dot' ? (op.power ?? 1) * scale : op.power));
        else allies(o => applyStatus(o, op.status, op.seconds, op.power, e));
        break;
      }
      case 'heal':
        allies(o => { if (canMend(e, o)) noteHeal(world, heal(o, op.amount * healScale)); });
        break;
      case 'summon':
        summon(world, e, op.unit, op.count, op.seconds);
        break;
      case 'push':
        enemies(o => push(world, o, op.distance));
        break;
      case 'pull':
        enemies(o => displace(world, o, cx + (world.rng() - 0.5) * 3, cz + (world.rng() - 0.5) * 3));
        break;
      case 'dash': {
        // A ground unit only charges to a point on its own side of the walls, and never off the wall top.
        const sameRegion = isInsideCastle(e.x, e.z) === isInsideCastle(tx, tz);
        if (!e.onWall && (e.flying || sameRegion)) {
          const d = Math.hypot(tx - e.x, tz - e.z) || 1;
          e.x = tx - ((tx - e.x) / d) * 1.5;
          e.z = tz - ((tz - e.z) / d) * 1.5;
        }
        break;
      }
      case 'execute':
        if (target && target.alive && !isBossKind(target.def) && target.def.cls !== 'giant' && target.hp < target.maxHp * op.threshold) kill(world, target, e);
        break;
      case 'dispel':
        enemies(o => { for (const s of BUFF_STATUSES) o.statusTime[ST[s]] = 0; });
        break;
      case 'delay':
        // The bell drowns out the wailing.
        if (e.team === 1 && world.preps.has('hushers')) break;
        enemies(o => shiftCooldowns(world, o, op.seconds));
        break;
      case 'refresh':
        // Never the caster's own skills, or it could cast forever.
        allies(o => { if (o !== e) shiftCooldowns(world, o, -op.seconds); });
        break;
      case 'revive':
        for (const b of world.buildings) {
          if (!b.alive || !b.unit) continue;
          const [gx, gz] = b.members[0] ? [b.members[0].x, b.members[0].z] : sidePoint(b.side, 0, 0);
          if (Math.hypot(gx - cx, gz - cz) <= radius + 12) b.reviveNow = true;
        }
        break;
      default:
    }
  }
  if (rs.trail) within(world, { extra: 'trail' }, () => addZone(world, e, sk.fx, cx, cz, radius, { op: 'zone', seconds: TRAIL_SECONDS, dps: rs.hit * TRAIL_SHARE }, scale, healScale));
  if (rs.heavy) enemies(o => { push(world, o, 2.5); applyStatus(o, 'stun', 0.5, 1, e); noteSigil(world, 'heavy', 1); });
}

/** Skills grow with the caster's tier the same way basic attacks do. */
function damageScale(e: Entity): number {
  return e.def.dmg > 0 ? e.dmg / e.def.dmg : 1;
}

/** Moves every skill of a unit; a skill kept by the house moves only with its leader. */
function shiftCooldowns(world: World, o: Entity, seconds: number): void {
  o.skills.forEach((s, i) => {
    if (!s.leaderOnly || o.home?.members[0] === o) setCooldown(world, o, i, Math.max(0, slotCooldown(world, o, i) + seconds));
  });
}

/** Horde healers mend the others, never themselves or each other: a few of them left alone must not outlast the night. */
const canMend = (e: Entity, o: Entity): boolean => e.team === 0 || !o.def.skill?.ops.some(op => op.op === 'heal');

/** Knocks back, but not again until the target has had time to walk: nothing can be juggled forever. */
function push(world: World, o: Entity, metres: number): void {
  if (world.time < o.steadyUntil || world.frenzy) return;
  o.steadyUntil = world.time + PUSH_REST;
  const side = Math.abs(o.x) > Math.abs(o.z) ? (o.x > 0 ? 1 : 3) : (o.z > 0 ? 2 : 0);
  displace(world, o, o.x + SIDE_NORMAL[side][0] * metres, o.z + SIDE_NORMAL[side][1] * metres);
}

function displace(world: World, o: Entity, x: number, z: number): void {
  if (isBossKind(o.def) || o.def.cls === 'giant' || o.def.behavior === 'prop' || !o.alive || o.onWall) return;
  const px = o.x, pz = o.z;
  o.x = x;
  o.z = z;
  if (!o.flying) blockAtWalls(world, o, px, pz);
}

function chain(world: World, e: Entity, first: Entity | null, x: number, z: number, jumps: number, strike: (o: Entity) => void): void {
  const hit = new Set<Entity>();
  let current = first ?? world.hash.nearest(x, z, 6, o => o.team !== e.team);
  for (let i = 0; i < jumps && current; i++) {
    hit.add(current);
    const from: Entity = current;
    strike(from);
    const next: Entity | null = world.hash.nearest(from.x, from.z, 9, o => o.team !== e.team && !hit.has(o));
    if (next) world.emit(['t', round1(from.x), round1(from.z), round1(next.x), round1(next.z), 3]);
    current = next;
  }
}

function summon(world: World, e: Entity, unitId: string, count: number, seconds: number): void {
  const def = findActor(unitId);
  if (!def) return;
  for (let i = 0; i < count && world.canSpawn(); i++) {
    let x: number, z: number;
    if (e.team === 0) {
      [x, z] = sidePoint(e.home?.side ?? 0, (world.rng() - 0.5) * 10, 7 + world.rng() * 3);
    } else {
      x = e.x + (world.rng() - 0.5) * 5;
      z = e.z + (world.rng() - 0.5) * 5;
      if (isInsideCastle(x, z) !== isInsideCastle(e.x, e.z)) { x = e.x; z = e.z; }
    }
    const s = world.spawn(def, e.owner, x, z, e.level, e.mods, e.team === 1 ? world.monsterHp : 1);
    s.lifetime = seconds;
    s.deed = world.deed;
    s.calledBy = e.home ?? e.calledBy;
    s.postX = x;
    s.postZ = z;
  }
}
