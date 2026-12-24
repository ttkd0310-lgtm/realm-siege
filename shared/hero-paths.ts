// Three ways for each hero to grow. A path is chosen once, at hero level 6; it brings a lasting
// strength and the ultimate skill.
import type { FactionId, SkillDef } from './actor-types.ts';
import { ally, big, call, hit, mend, on, strikes, zone } from './job-schools.ts';
import { m, type TechMod } from './tech-types.ts';

export interface HeroPath { name: string; desc: string; mods: TechMod[]; ultimate: SkillDef }

const p = (name: string, desc: string, mods: TechMod[], ultimate: SkillDef): HeroPath => ({ name, desc, mods, ultimate });

export const HERO_PATHS: Record<FactionId, [HeroPath, HeroPath, HeroPath]> = {
  holy: [
    p('Kiếm thánh', 'Chém ra sóng sáng, sát thương anh hùng +40%', [m('dmg', 0.4, 'hero'), m('cleave', 0.6, 'hero')],
      big('Kiếm trời', 70, 'holySmite', 10, [strikes(14, 420, 10, 'magic', 0.2)], 'Mưa kiếm ánh sáng.')),
    p('Cờ hiệu', 'Quân quanh anh hùng đánh nhanh hơn 25%', [m('heroAura', 0.25, 'hero')],
      big('Thề không lùi', 80, 'resurrect', 18, [{ op: 'revive' }, ally('invuln', 5), mend(600)], 'Gọi lại lính ngã, cả vùng miễn thương 5 giây.')),
    p('Tử đạo', 'Máu anh hùng +60%, quái đánh gần chịu lại 40%', [m('hp', 0.6, 'hero'), m('thorns', 0.4, 'hero')],
      big('Hào quang tử đạo', 75, 'holySmite', 14, [hit(900), mend(900), on('stun', 2)], 'Nổ tung ánh sáng: thiêu quái, chữa quân ta.', true)),
  ],
  ivory: [
    p('Hủy diệt', 'Sát thương anh hùng +35%, đòn đánh để lại lửa', [m('dmg', 0.35, 'hero'), m('burn', 0.4, 'hero')],
      big('Tận thế nguyên tố', 75, 'meteor', 13, [strikes(12, 480, 13, 'magic', 0.3), zone(6, 90)], 'Thiên thạch rơi liên tiếp.')),
    p('Đạo sư', 'Quân quanh anh hùng đánh nhanh hơn 20%, chiêu của quân bạn hồi nhanh hơn 10%', [m('heroAura', 0.2, 'hero'), m('cooldown', -0.1)],
      big('Hội đồng phép', 85, 'lightningStrike', 14, [{ op: 'refresh', seconds: 30 }, strikes(8, 400, 12, 'magic', 0.25)], 'Mọi chiêu của quân trong vùng gần như sẵn sàng ngay.')),
    p('Thời gian', '25% cơ hội né, chiêu có 20% cơ hội hồi lại ngay', [m('dodge', 0.25, 'hero'), m('skillEcho', 0.2, 'hero')],
      big('Dừng thời gian', 80, 'implosion', 18, [on('stun', 6), on('vuln', 6, 0.4)], 'Cả một mặt thành đứng yên 6 giây.')),
  ],
  fury: [
    p('Song rìu', 'Sát thương +35%, hạ được quái thì đánh nhanh hơn 50%', [m('dmg', 0.35, 'hero'), m('bloodlust', 0.5, 'hero')],
      big('Cơn khát máu', 70, 'fireExplosion', 8, [{ op: 'dash' }, hit(1400, 'phys'), { op: 'status', to: 'self', status: 'haste', seconds: 12, power: 1 }, { op: 'status', to: 'self', status: 'guard', seconds: 12, power: 0.5 }], 'Nhảy bổ vào giữa bầy quái rồi điên cuồng 12 giây.')),
    p('Tiếng hú', 'Quân quanh anh hùng đánh nhanh hơn 30%', [m('heroAura', 0.3, 'hero')],
      big('Tổng tấn công', 80, 'warCry', 40, [ally('haste', 12, 0.8), ally('guard', 12, 0.4), on('weak', 8, 0.3)], 'Cả bộ lạc xông lên.', true)),
    p('Vật tổ', 'Máu +40%, hồi máu bằng 25% sát thương gây ra', [m('hp', 0.4, 'hero'), m('lifesteal', 0.25, 'hero')],
      big('Rừng vật tổ', 90, 'summon', 12, [call('fury_totem', 3, 30), call('fury_ancestor', 4, 30)], 'Ba vật tổ và bốn hồn tổ tiên.')),
  ],
  wild: [
    p('Cung thần', 'Sát thương +45%, tên xuyên con thứ hai', [m('dmg', 0.45, 'hero'), m('pierce', 0.6, 'hero')],
      big('Thần tiễn', 70, 'arrowRain', 7, [hit(2600, 'phys'), on('stun', 2)], 'Mũi tên hạ được cả trùm.')),
    p('Thợ săn', 'Quái trúng tên của anh hùng nhận thêm 25% sát thương', [m('mark', 0.25, 'hero'), m('attackSpeed', 0.2, 'hero')],
      big('Cuộc săn lớn', 80, 'arrowRain', 16, [on('vuln', 12, 0.5), on('slow', 8, 0.5), strikes(14, 300, 14, 'phys', 0.2)], 'Cả bầy thành con mồi.')),
    p('Bẫy', 'Chiêu rộng hơn 30%, đòn đánh làm chậm', [m('skillRadius', 0.3, 'hero'), m('chill', 0.35, 'hero')],
      big('Đồng bẫy', 85, 'roots', 15, [zone(30, 70, { dtype: 'phys', status: 'slow', power: 0.6 }), on('root', 4)], 'Cả khoảng đất trước tường thành bẫy.')),
  ],
};
