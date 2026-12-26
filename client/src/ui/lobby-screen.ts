// Join screen and lobby: name, faction choice, who is in the room, start.
import { FACTIONS, heroOf, squadKindsOf } from '../../../shared/actor-catalog.ts';
import { FACTION_IDS, type FactionId } from '../../../shared/actor-types.ts';
import { DIFFICULTIES } from '../../../shared/wave-table.ts';
import { wonDifficulty } from '../progress-store.ts';
import { unitPic } from './art.ts';
import { icon } from './icon-set.ts';
import { esc, h, hex, onAction, setHtml } from './dom-helpers.ts';
import { isTouch } from '../touch.ts';
import { InstallHint } from './install-hint.ts';
import type { UiContext } from './ui-context.ts';

const KEY_HELP = `
<p><b>Mục tiêu:</b> cùng nhau giữ Chính điện ở giữa thành qua 10 đêm.</p>
<p><b>Ban ngày:</b> chọn quân ở thanh dưới rồi đặt nhà ở bất kỳ chỗ nào còn trống trong sân (R để xoay). Chỗ đặt nhà rất quan trọng: đội giữ đúng mặt của nhà mình thì đánh mạnh hơn 50% và bù lính nhanh gấp đôi (nhà ở góc được cả hai mặt, mỗi mặt một nửa), mỗi loại quân có một thế nhà riêng, còn nhà đứng sát nhau thì cháy lây. Mỗi ngày chỉ dời được 1 nhà cũ. Mỗi công trình nuôi một đội quân và tự bổ sung lính chết.</p>
<p><b>Ban đêm:</b> quân tự đánh. Xạ thủ và pháp sư đứng dàn trên tường và tự chạy tới mặt có quái, trừ đội bạn đã chọn mặt. Đoạn tường dưới chân còn thì hầu hết quái không làm họ bị thương, chỉ loài leo, nhảy, bay và thợ săn lưới đánh tới được; tường sập thì họ rơi xuống sân. Quân cận chiến chờ sau cổng.</p>
<p><b>Điều quân:</b> giữ chuột trái vào lính hoặc cờ tròn của một đội, kéo tới chỗ muốn rồi thả. Quân bắn xa chạy trên tường tới đoạn gần nhất. Phím <b>Space</b> thổi kèn: mọi đội cận chiến và đội bay lao tới chỗ con trỏ, bấm lần nữa thì về giữ thành. Chuột phải luôn là của tướng. Không ra lệnh thì quân tự lo; lệnh kéo quân ban đêm hết khi trời sáng.</p>
<p><b>Vàng</b> chỉ đến từ việc hạ quái. Dùng vàng để dựng thêm đội, nâng cấp (cần Lò rèn), xây tháp và nâng tường.</p>
<p><b>Thưởng</b> (phím C): mỗi đêm khoảng 2 lượt, hạ trùm thêm 1 lượt. Mỗi lượt chọn 1 trong 4 thẻ: đổi chiêu, chiêu mới, hoặc lên nghề khi đội đã có nghề và đã nhận 3 thẻ. Hạ chúa hang thì được chọn 1 trong 3 cổ vật cho tướng. Sáng ra có bảng cho biết từng thứ đã chọn làm được gì.</p>
<p><b>Tướng:</b> chuột phải để đi, chuột phải vào quái để đánh con đó, A để vừa đi vừa đánh, S để dừng, Shift để lướt. Q, W, E, R dùng chiêu theo hướng con trỏ. Mỗi cấp được 1 điểm: bấm dấu + trên chiêu hoặc Alt và phím chiêu. Chiêu bậc 3 thì tiến hóa, cấp 6 học chiêu cuối. H mở bảng tướng. Thích chạy bằng WASD thì đổi trong bảng cài đặt. Phím 1 đến 6 dùng chiêu của đội quân và thánh thú.</p>
<p><b>Góc nhìn:</b> camera bám theo tướng, G để thả camera tự do, lăn chuột để thu phóng, F để hạ thấp góc nhìn như phim. T mở cây công nghệ, N mở sổ tay, Esc huỷ.</p>
<p><b>Cây công nghệ</b> (phím T) mở khóa nghề mới, công trình mới và thánh thú, và đổi luật chơi theo hướng bạn chọn.</p>`;

/** The same for fingers: only the parts that differ. */
const TOUCH_HELP: Record<string, string> = {
  'Điều quân:': 'giữ cờ tròn trên đầu một đội, kéo tới chỗ muốn rồi thả. Quân bắn xa chạy trên tường tới đoạn gần nhất. Nút kèn: bấm rồi chạm một chỗ, mọi đội cận chiến và đội bay lao tới đó, bấm lần nữa thì về giữ thành. Không ra lệnh thì quân tự lo; lệnh kéo quân ban đêm hết khi trời sáng.',
  'Tướng:': 'chạm đất để đi, chạm quái để đánh con đó, giữ và kéo trên đất để dẫn tướng theo ngón tay. Chạm ô chiêu để tung vào quái gần nhất; giữ ô chiêu, kéo ra để ngắm rồi thả, kéo về ô để hủy. Mỗi cấp được 1 điểm: bấm dấu + trên chiêu. Chiêu bậc 3 thì tiến hóa, cấp 6 học chiêu cuối. Bấm vào ảnh tướng để mở bảng tướng.',
  'Góc nhìn:': 'hai ngón kéo để dời màn hình, chụm hoặc mở để thu phóng. Nút Về tướng cho camera bám lại tướng. Giữ lâu trên một nút hay thẻ để xem chú thích.',
};
const help = (): string => !isTouch() ? KEY_HELP : KEY_HELP.split('\n').map(line => {
  const name = /<b>(.*?)<\/b>/.exec(line)?.[1] ?? '', own = TOUCH_HELP[name];
  return own ? `<p><b>${name}</b> ${own}</p>` : line.replace(/ \(phím [A-Z]\)| \(R để xoay\)/g, '');
}).join('\n');

/** In measured matches these two forgive a slow player the most. */
const EASY_FACTIONS: ReadonlyArray<string> = ['holy', 'fury'];

export class LobbyScreen {
  readonly root = h('div', { id: 'lobby' });
  private ctx: UiContext;
  private joined = false;

  constructor(ctx: UiContext, join: (name: string) => void) {
    this.ctx = ctx;
    const saved = localStorage.getItem('realm-siege-name') ?? '';
    const input = h('input', { maxlength: '16', placeholder: 'Tên của bạn', value: saved });
    const go = h('button', { class: 'primary', text: 'Vào thành' });
    const submit = () => {
      const name = input.value.trim() || 'Khách';
      localStorage.setItem('realm-siege-name', name);
      this.joined = true;
      join(name);
    };
    go.addEventListener('click', submit);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    const box = h('div', { class: 'box' },
      h('h1', {}, h('span', { text: 'REALM' }), h('span', { text: 'SIEGE' })),
      h('div', { class: 'sub', text: 'Thủ thành cùng anh em · 1 đến 4 người · mỗi người một phe' }),
      h('div', { class: 'lobby-row', id: 'join-row' }, input, go),
      new InstallHint().root,
      h('div', { id: 'lobby-body' }),
      h('details', { class: 'help panel' }, h('summary', { text: 'Cách chơi' }), h('div', {})),
    );
    box.querySelector('.help div')!.innerHTML = help();
    this.root.append(box);
    onAction(this.root, (act, arg) => {
      if (act === 'faction') ctx.send({ t: 'faction', faction: arg as FactionId });
      else if (act === 'difficulty') ctx.send({ t: 'difficulty', level: Number(arg) });
      else if (act === 'start') ctx.send({ t: 'start' });
    });
  }

  update(): void {
    const { view, myId } = this.ctx.state;
    const inLobby = !view || view.phase === 'lobby';
    this.root.hidden = !inLobby;
    if (!inLobby) return;
    (this.root.querySelector('#join-row') as HTMLElement).hidden = this.joined && myId >= 0;
    this.root.classList.toggle('inside', this.joined && myId >= 0);
    const body = this.root.querySelector('#lobby-body') as HTMLElement;
    if (!view || myId < 0) { setHtml(body, this.joined ? '<p class="dim">Đang kết nối...</p>' : ''); return; }
    const me = view.players[myId];
    const cards = FACTION_IDS.map(id => {
      const f = FACTIONS[id];
      const who = view.players.filter(p => p.faction === id).map(p => esc(p.name)).join(', ');
      const beasts = squadKindsOf(id).filter(k => k.cls === 'giant').slice(0, 3).map(k => unitPic(k.id)).join('');
      const easy = EASY_FACTIONS.includes(id) ? '<div class="easy" title="Tướng và quân trụ vững hơn khi bạn còn lúng túng">Dễ chơi</div>' : '';
      return `<div class="faction ${me?.faction === id ? 'mine' : ''}" data-act="faction" data-arg="${id}" style="--accent:${hex(f.color)}">
        ${unitPic(heroOf(id).id, 'hero')}<h3>${f.name}</h3><div class="tag">${f.tagline}</div><div class="beasts">${beasts}</div>
        <div class="bonus">${icon('gold')}<span>${f.goldBonus}</span></div>${easy}${who ? `<div class="who">${who}</div>` : ''}</div>`;
    }).join('');
    const host = myId === view.hostId;
    const open = Math.min(DIFFICULTIES.length - 1, wonDifficulty() + 1);
    const steps = DIFFICULTIES.map((d, i) => `<button class="step ${view.difficulty === i ? 'on' : ''}" data-act="difficulty" data-arg="${i}" title="${esc(d.desc)}"
      ${host && i <= open ? '' : 'disabled'}>${i > open ? icon('lock') : ''}${esc(d.name)}</button>`).join('');
    const rules = DIFFICULTIES.slice(1, view.difficulty + 1).map(d => esc(d.desc)).join(' ') || esc(DIFFICULTIES[0].desc);
    setHtml(body, `<div class="factions">${cards}</div>
      <div class="panel launch"><div class="grow"><div class="lobby-row steps"><b>Độ khó</b>${steps}</div><div class="dim step-rules">${rules}</div>
        <div class="dim">Trong phòng: <b>${view.players.map(p => esc(p.name)).join(', ')}</b>. Bạn bè vào cùng địa chỉ này trên mạng LAN, mỗi người nên chọn một phe. Càng đông thì quái đánh càng nhiều mặt cùng lúc, thêm tinh anh, và đánh đau hơn: hãy chia nhau giữ.</div></div>
      <button class="primary start" data-act="start">${icon('sortie')}Vào trận</button></div>`);
  }
}
