// Bosses change how they fight at 70% and at 35% health.
import { findActor } from '../../shared/actor-catalog.ts';
import { isInsideCastle, outwardOf, sideFacing, sidePoint, structureAt, tangentOf } from '../../shared/castle-layout.ts';
import { HORDES } from '../../shared/wave-table.ts';
import { applyStatus, damageBuilding, damageStructure, heal, isAirborne, round1 } from './damage.ts';
import { addClimb, spawnAround } from './monster-tricks.ts';
import { nearestHouse } from './strike-forces.ts';
import type { Entity } from './sim-types.ts';
import type { World } from './world.ts';

const PHASE_AT = [0.7, 0.35];
const PHYLACTERIES = 3;
/** The lich is mortal again after this long even if nobody reaches the jars. */
const PHYLACTERY_SECONDS = 40;
const KNEEL_SECONDS = 14;
/** The abyss king feeds on this many of the horde around him; the grove heals its king per toadstool. */
const COURT = 3, COURT_REACH = 14, COURT_GUARD = 0.7, GROVE_HEAL = 0.0015, GROVE_MOST = 6;
/** The wyrm on the wing breathes on one house after another, with a warning first. */
const BREATH_EVERY = 8, BREATH_WARNING = 2.5, BREATH_SHARE = 0.6;

export function tickBoss(world: World, e: Entity): void {
  if (e.phase < 2 && e.hp <= e.maxHp * PHASE_AT[e.phase]) {
    e.phase++;
    const text = enterPhase(world, e, e.phase);
    world.emit(['s', 'warCry', round1(e.x), round1(e.z), 7]);
    if (text) world.emit(['a', `${e.def.name} ${text}`]);
  }
  if (e.def.id === 'm_lichking' && e.phase === 2 && world.entities.some(o => o.alive && o.def.id === 'm_phylactery')) {
    applyStatus(e, 'invuln', 0.6, 1, e);
  }
  if (e.def.id === 'm_giantking' && e.phase === 2 && !e.trickUsed) kneel(world, e);
  if (e.def.id === 'm_abyssking' && e.phase === 1) {
    let court = 0;
    world.hash.forEachNear(e.x, e.z, COURT_REACH, o => { if (o !== e && o.team === e.team) court++; });
    if (court >= COURT) applyStatus(e, 'guard', 0.6, COURT_GUARD, e);
  }
  if (e.def.id === 'm_sporeking' && e.phase >= 1) {
    const grove = world.entities.reduce((n, o) => n + Number(o.alive && o.def.id === 'm_spore'), 0);
    heal(e, e.maxHp * GROVE_HEAL * Math.min(GROVE_MOST, grove));
  }
  if (e.def.id === 'm_hellwyrm' && e.phase === 2 && isAirborne(e) && world.time >= e.trickAt) breathe(world, e);
}

function enterPhase(world: World, e: Entity, phase: number): string {
  const second = phase === 1;
  switch (e.def.id) {
    case 'm_bonedragon':
      if (second) {
        // Too heavy to fly on: it lands where it is and fights from the ground.
        e.flying = false;
        spawnAround(world, e, 'm_skeleton', 8, 6);
        return 'đáp xuống và gọi bầy xương!';
      }
      e.speed *= 0.75;
      e.siege = 4;
      e.dmg *= 1.25;
      return 'gãy cánh, bò tới phá thành!';
    case 'm_lichking': {
      if (second) {
        const fallen = HORDES[world.hordes[0]].kinds;
        for (let i = 0; i < 14; i++) spawnAround(world, e, fallen[Math.floor(world.rng() * Math.min(4, fallen.length))].id, 1, 8);
        return 'gọi những kẻ đã chết trong đêm đứng dậy!';
      }
      const jar = findActor('m_phylactery')!;
      const inside = isInsideCastle(e.x, e.z);
      const side = sideFacing(e.x, e.z), t = tangentOf(side, e.x, e.z);
      for (let i = 0; i < PHYLACTERIES && world.canSpawn(); i++) {
        const along = Math.max(-24, Math.min(24, t + (i - 1) * 11));
        const [x, z] = sidePoint(side, along, inside ? -6 : 9);
        const s = world.spawn(jar, -1, x, z, 1, null, 0.6 + 0.4 * world.players.length);
        s.lifetime = PHYLACTERY_SECONDS;
      }
      return 'giấu hồn vào ba chiếc lọ. Phá lọ thì nó mới bị thương!';
    }
    case 'm_pitlord':
      if (second) {
        for (let i = 0; i < 5; i++) world.later(i * 4, () => { if (e.alive) spawnAround(world, e, 'm_imp', 4, 5); });
        return 'mở khe nứt, quỷ tràn ra!';
      }
      applyStatus(e, 'haste', 999, 0.4, e);
      e.speed *= 1.35;
      e.traits = ['blazing'];
      return 'bốc cháy, đi thẳng tới chính điện!';
    case 'm_broodqueen':
      if (second) {
        e.trickAt = 0;
        if (e.boss) e.boss.nextAt = 0;
        return 'chui xuống đất. Coi chừng trong sân!';
      }
      e.flying = true;
      e.speed *= 1.3;
      spawnAround(world, e, 'm_ghoul', 10, 6);
      return 'mọc cánh bay lên và thả sâu con!';
    case 'm_giantking': {
      if (second) {
        e.dmg *= 1.35;
        e.range += 1.2;
        const side = sideFacing(e.x, e.z);
        if (outwardOf(side, e.x, e.z) < 12) {
          const id = structureAt(side, tangentOf(side, e.x, e.z)).id;
          damageStructure(world, id, world.structures[id].maxHp * 0.6, null, e.def.id);
        }
        return 'nhổ đá tường làm vũ khí!';
      }
      return 'sắp quỵ xuống. Đừng để bầy quái trèo qua lưng nó!';
    }
    case 'm_abyssking':
      if (second) {
        spawnAround(world, e, 'm_imp', 10, 7);
        return 'hút sức từ bầy quái quanh mình. Dọn bầy trước rồi hãy đánh nó!';
      }
      e.speed *= 1.35;
      e.traits = ['leeching'];
      return 'vứt bỏ lá chắn, đánh trúng ai thì hồi máu!';
    case 'm_sporeking':
      spawnAround(world, e, 'm_spore', second ? 4 : 5, 9);
      if (!second) e.dmg *= 1.3;
      return second ? 'trồng nấm. Còn nấm thì nó còn hồi máu!' : 'trồng thêm một vòng nấm!';
    case 'm_hellwyrm':
      if (second) {
        applyStatus(e, 'haste', 999, 0.35, e);
        e.siege *= 1.4;
        return 'nổi giận, lao vào tường!';
      }
      e.flying = true;
      e.speed *= 1.3;
      e.trickAt = world.time + BREATH_EVERY;
      return 'tung cánh, sắp đốt từng nhà. Kéo nó xuống đất!';
    default: return '';
  }
}

/** Marks the nearest house, then burns it unless the wyrm is brought down in time. */
function breathe(world: World, e: Entity): void {
  e.trickAt = world.time + BREATH_EVERY;
  const house = nearestHouse(world, e);
  if (!house) return;
  world.emit(['g', round1(house.x), round1(house.z), 4, BREATH_WARNING]);
  world.later(BREATH_WARNING, () => {
    if (!e.alive || !isAirborne(e)) return;
    world.emit(['s', 'fireExplosion', round1(house.x), round1(house.z), 5]);
    damageBuilding(world, house, house.maxHp * BREATH_SHARE);
  });
}

/** Down on its knees at the wall, the giant king is a ramp for the horde. */
function kneel(world: World, e: Entity): void {
  const side = sideFacing(e.x, e.z);
  const out = outwardOf(side, e.x, e.z);
  if (isInsideCastle(e.x, e.z) || out > 5) return;
  e.trickUsed = true;
  e.kneeling = world.time + KNEEL_SECONDS;
  applyStatus(e, 'guard', KNEEL_SECONDS, 0.3, e);
  addClimb(world, e, KNEEL_SECONDS);
}
