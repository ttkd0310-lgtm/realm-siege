// Development page: every icon and portrait side by side, at the sizes the game uses.
import { ACTORS } from '../../../shared/actor-catalog.ts';
import { SUPPORT_BUILDINGS } from '../../../shared/building-catalog.ts';
import { portrait } from '../portraits.ts';
import { icon, ICON_NAMES } from '../ui/icon-set.ts';

const which = new URLSearchParams(location.search).get('show') ?? 'icons';
const cell = (art: string, name: string) => `<div class="c">${art}<small>${name}</small></div>`;
const css = `body{margin:10px;background:#2a2433;color:#eee;font:10px sans-serif}.g{display:flex;flex-wrap:wrap;gap:6px}
.c{width:88px;text-align:center}.ico{width:60px;height:60px}.ico.s{width:24px;height:24px}
.pic{display:inline-block;width:72px;height:72px;background:#4b4260 center/contain no-repeat;border-radius:8px}small{display:block;overflow:hidden}`;
const html = which === 'icons'
  ? ICON_NAMES.map(n => cell(icon(n) + icon(n, 's'), n)).join('')
  : which === 'houses'
    ? SUPPORT_BUILDINGS.map(b => cell(portrait(`house:${b.kind}:${b.faction ?? 'ivory'}:1`), b.kind)).join('')
    : Object.values(ACTORS).filter(d => !!d && (which === 'enemies') === d.id.startsWith('m_')).map(d => cell(portrait(`unit:${d!.id}`), d!.id)).join('');
document.body.innerHTML = `<style>${css}</style><div class="g">${html}</div>`;
