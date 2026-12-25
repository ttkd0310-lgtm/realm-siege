// Applies a validated player command to the match. Returns an error message for
// the player, or null when the command was accepted.
import { standsOnWall } from '../../shared/actor-catalog.ts';
import { TOTAL_NIGHTS } from '../../shared/game-constants.ts';
import type { Command } from '../../shared/protocol.ts';
import { techBarred, techNode, techPrerequisiteMet } from '../../shared/tech-catalog.ts';
import { learnTech, moveBuilding, placeBuilding, placeTower, sellBuilding, upgradeBuilding, upgradeWall } from './buildings.ts';
import { canAfford, evolveSkill, learnSkill, takePath } from './hero-kit.ts';
import { canTarget } from './combat.ts';
import { takeRelic } from './hero-relics.ts';
import { dashHero, engraveHero, raiseTrait, steerHero, takeElement } from './hero-control.ts';
import { HANDS_ON_SECONDS, OWN_SKILLS_SECONDS } from '../../shared/hero-growth.ts';
import { buyPrep } from './strike-forces.ts';
import { layTrap, pullTrap, setAmbush } from './plots.ts';
import { scout } from './scouting.ts';
import { castWrath } from './wrath.ts';
import { castManual } from './skill-casting.ts';
import { chooseSchool, moveSigil, openChest, rerollCards, takeCard } from './squad-growth.ts';
import type { Building, PlayerState } from './sim-types.ts';
import { assignSquad, callSquad, march, postSquad } from './squad-orders.ts';
import { modOf } from './stat-modifiers.ts';
import { updatePosts } from './squad-posts.ts';
import type { World } from './world.ts';

export function handleCommand(world: World, p: PlayerState, cmd: Command): string | null {
  if (world.phase !== 'day' && world.phase !== 'night') return 'Trận chưa bắt đầu.';
  switch (cmd.t) {
    case 'build': return placeBuilding(world, p, cmd.kind, cmd.unit, cmd);
    case 'move': return moveBuilding(world, p, cmd.id, cmd);
    case 'tower': return placeTower(world, p, cmd.slot);
    case 'upgrade': return upgradeBuilding(world, p, cmd.id);
    case 'sell': return sellBuilding(world, p, cmd.id);
    case 'prep': return buyPrep(world, p, cmd.id);
    case 'scout': return scout(world, p, cmd.what);
    case 'plot': return cmd.how === 'trap' ? layTrap(world, p, cmd.side) : cmd.how === 'pull' ? pullTrap(world, p, cmd.side) : setAmbush(world, p, cmd.side, cmd.id);
    case 'wrath': return castWrath(world, p, cmd.side);
    case 'wall': return upgradeWall(world, p, cmd.side);
    case 'assign': return assignSquad(world, p, cmd.id, cmd.side);
    case 'post': return postSquad(world, p, cmd.id, cmd.x, cmd.z);
    case 'call': return callSquad(world, p, cmd.side);
    case 'stance': {
      if (cmd.stance === 'sortie' && modOf(p.mods, 'bulwark', 'melee') > 0) return 'Đang theo Tử thủ, quân không xông ra được.';
      let any = false;
      const ordered: Building[] = [];
      for (const b of world.buildings) {
        if (!b.alive || b.owner !== p.id || !b.unit) continue;
        if (cmd.id !== -1 && b.id !== cmd.id) continue;
        b.stance = cmd.stance;
        // Out through the gate or back behind it: a point chosen before no longer counts.
        if (!standsOnWall(b.unit)) b.rally = null;
        ordered.push(b);
        any = true;
      }
      if (!any) return 'Không có đội quân nào để ra lệnh.';
      updatePosts(world);
      if (cmd.stance === 'hold') for (const b of ordered) if (!standsOnWall(b.unit!)) march(world, b);
      return null;
    }
    case 'hero':
      if (!p.hero) return 'Anh hùng đang hồi sinh.';
      p.hero.hasOrder = true;
      p.hero.orderX = cmd.x;
      p.hero.orderZ = cmd.z;
      p.growth.focus = null;
      p.growth.hunting = cmd.attack === true;
      p.growth.steerX = p.growth.steerZ = 0;
      return null;
    case 'focus': {
      const foe = world.entities.find(e => e.id === cmd.id && e.alive);
      if (!p.hero || !foe || !canTarget(p.hero, foe)) return null;
      p.growth.focus = p.hero.target = foe;
      p.hero.hasOrder = false;
      p.growth.handsOnUntil = world.time + HANDS_ON_SECONDS;
      p.growth.ownSkillsUntil = world.time + OWN_SKILLS_SECONDS;
      return null;
    }
    case 'halt':
      p.growth.focus = null;
      steerHero(world, p, 0, 0);
      return null;
    case 'learn': return learnSkill(world, p, cmd.slot);
    case 'evolve': return evolveSkill(world, p, cmd.slot, cmd.index);
    case 'gather': {
      const rs = p.hero?.skills[cmd.slot];
      if (!p.hero || !rs?.def.gather || rs.closed || (p.hero.skillTimers[cmd.slot] ?? 0) > 0) return null;
      p.growth.gatherSlot = cmd.slot;
      p.growth.gatherAt = world.time;
      p.growth.ownSkillsUntil = world.time + OWN_SKILLS_SECONDS;
      return null;
    }
    case 'steer': steerHero(world, p, cmd.x, cmd.z); return null;
    case 'dash': return dashHero(world, p, cmd.x, cmd.z);
    case 'trait': return raiseTrait(world, p, cmd.trait);
    case 'engrave': return engraveHero(world, p, cmd.slot, cmd.sigil);
    case 'element': return takeElement(world, p, cmd.element);
    case 'relic': return takeRelic(world, p, cmd.index);
    case 'cast': {
      const caster = cmd.id === -1
        ? p.hero
        : world.buildings.find(x => x.alive && x.id === cmd.id && x.owner === p.id)?.members[0] ?? null;
      if (cmd.id === -1) p.growth.ownSkillsUntil = world.time + OWN_SKILLS_SECONDS;
      if (!caster) return 'Không tìm thấy quân để dùng chiêu.';
      if (caster.skills[cmd.slot]?.closed) return 'Chưa học chiêu này. Tướng lên cấp thì có điểm để học.';
      if (caster.skills[cmd.slot]?.def.trigger !== 'manual') return 'Quân này tự dùng kỹ năng.';
      if (!canAfford(world, caster, caster.skills[cmd.slot].def)) { p.growth.gatherSlot = -1; return 'Chưa đủ năng lượng. Đánh thường để hồi nhanh hơn.'; }
      return castManual(world, caster, cmd.slot, cmd.x, cmd.z) ? null : 'Chiêu chưa hồi xong.';
    }
    case 'card': return takeCard(world, p, cmd.index);
    case 'reroll': return rerollCards(world, p);
    case 'pin':
      p.pinned = p.pinned === cmd.id ? -1 : cmd.id;
      return null;
    case 'school': return chooseSchool(world, p, cmd.id, cmd.unit);
    case 'chest': return openChest(world, p, cmd.id, cmd.use, cmd.partner);
    case 'sigil': return moveSigil(world, p, cmd);
    case 'path': return takePath(world, p, cmd.index);
    case 'pause':
      // Only someone playing alone may stop the clock.
      world.paused = cmd.on && world.players.filter(x => x.connected).length === 1;
      return null;
    case 'autocast':
      p.autocast = cmd.on;
      return null;
    case 'tech': {
      const node = techNode(cmd.node);
      if (!node || node.faction !== p.faction) return 'Không có công nghệ này.';
      if (p.tech.has(node.id)) return 'Đã học rồi.';
      const barred = techBarred(node, p.tech);
      if (barred) return `Không học được: ${barred}.`;
      if (!techPrerequisiteMet(node, p.tech)) return 'Cần học bậc trước đó trong nhánh.';
      if (p.techPoints < node.cost) return 'Không đủ điểm công nghệ.';
      return learnTech(world, p, node);
    }
    case 'skipDay':
      if (world.phase !== 'day') return null;
      p.ready = true;
      return null;
    default:
      return world.night > TOTAL_NIGHTS ? 'Trận đã kết thúc.' : null;
  }
}
