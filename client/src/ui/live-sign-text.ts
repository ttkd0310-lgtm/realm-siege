// The words and the picture for a sign in battle that a choice is at work (server/sim/live-signs.ts).
import { findActor } from '../../../shared/actor-catalog.ts';
import { formationDef, type FormationId } from '../../../shared/formations.ts';
import { elementDef } from '../../../shared/hero-elements.ts';
import { fusionById } from '../../../shared/job-fusions.ts';
import { schoolOf } from '../../../shared/squad-build.ts';
import type { BuildingView, FxEvent, PlayerView, SignUnit } from '../../../shared/protocol.ts';
import { strikeDef, type StrikeId } from '../../../shared/strikes.ts';
import { techNode, type TechStat } from '../../../shared/tech-catalog.ts';
import { pickFace } from './card-text.ts';
import { icon } from './icon-set.ts';

export type SignEvent = Extract<FxEvent, ['q', ...unknown[]]>;
const short = (n: number): string => (n >= 10000 ? `${Math.round(n / 1000)} nghìn` : String(n));
const WORTH: Record<SignUnit, (n: string) => string> = {
  damage: n => `+${n} sát thương`, blocked: n => `đỡ ${n} sát thương`, healed: n => `hồi ${n} máu`, kills: n => `hạ ${n} quái`, stopped: n => `cản ${n} quái`,
  seconds: n => `bớt ${n} giây hồi chiêu`, gold: n => `giữ ${n} vàng`, times: n => `${n} lần`,
};
const has = (mods: ReadonlyArray<{ stat: TechStat }> | undefined, stat: string): boolean => !!mods?.some(m => m.stat === stat);

/** Where a trait comes from: the squad's job, its own card, or the tech tree. */
function perkName(stat: string, me: PlayerView, house: BuildingView | undefined): string {
  const element = house ? undefined : me.heroElements.map(elementDef).find(e => has(e.mods, stat));
  if (element) return `Nguyên tố ${element.name}`;
  const build = house?.build, fusion = build?.fusion ? fusionById(build.fusion) : undefined;
  for (const id of fusion ? fusion.schools : [house?.unit ?? '']) {
    const school = schoolOf(id);
    if (has(school?.mechanic.mods, stat)) return school!.mechanic.name;
  }
  const own = schoolOf(house?.unit)?.own;
  if (build?.sigils.includes('own') && has(own?.mods, stat)) return own!.name;
  return me.tech.map(techNode).find(n => has(n?.mods, stat))?.name ?? '';
}

/** `good` is false for a squad that fights the wrong foe. An empty name means there is nothing to say. */
export function signText(ev: SignEvent, me: PlayerView, buildings: ReadonlyArray<BuildingView>): { pic: string; name: string; worth: string; good: boolean } {
  const [, , squad, what, ref, unit, amount] = ev, good = amount >= 0, worth = WORTH[unit](short(Math.abs(amount)));
  const house = buildings.find(b => b.id === squad);
  switch (what) {
    case 'match': {
      const foe = strikeDef(ref as StrikeId).name;
      return { pic: icon(`prep-${ref}`), name: good ? `Khắc ${foe}` : `Không hợp đánh ${foe}`, worth: good ? worth : 'chỉ còn 35% sức', good };
    }
    case 'place':
      return { pic: icon('keep'), name: ref === 'front' ? 'Đúng mặt nhà' : ref === 'hill' ? 'Đứng trên đồi' : `Thế ${formationDef(ref as FormationId).name}`, worth, good };
    case 'perk':
      return { pic: icon(findActor(house?.unit ?? '')?.skill?.fx ?? 'upgrade'), name: perkName(ref, me, house), worth, good };
    default:
      return { ...pickFace({ what, ref, squad, amount, unit: unit as Exclude<SignUnit, 'blocked'>, fresh: false }, me, buildings), worth, good };
  }
}
