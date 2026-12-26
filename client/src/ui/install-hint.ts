// Offers to put the game on the home screen of a phone, where it opens without the browser's bars.
import { isTouch, onTouchChange } from '../touch.ts';
import { h } from './dom-helpers.ts';

/** Chrome on Android hands this over when the page can be installed; TypeScript does not know it. */
interface InstallOffer extends Event { prompt(): Promise<unknown> }

/** Already opened from the home screen. */
const installed = (): boolean => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;

export class InstallHint {
  private button = h('button', { text: 'Cài ra màn hình chính' });
  private how = h('p', { hidden: true });
  readonly root = h('div', { id: 'install' }, this.button, this.how);
  private offer: InstallOffer | null = null;

  constructor() {
    addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); this.offer = ev as InstallOffer; });
    addEventListener('appinstalled', () => { this.root.hidden = true; });
    onTouchChange(() => { this.root.hidden = !isTouch() || installed(); });
    this.button.addEventListener('click', () => {
      // The offer works once; after that the browser's own menu still does.
      if (this.offer) { void this.offer.prompt(); this.offer = null; return; }
      this.how.hidden = !this.how.hidden;
      this.how.textContent = /Android/.test(navigator.userAgent)
        ? 'Mở trình đơn ⋮ của trình duyệt, chọn "Thêm vào màn hình chính" hoặc "Cài đặt ứng dụng".'
        : 'Mở trang này bằng Safari, bấm nút Chia sẻ, kéo xuống chọn "Thêm vào MH chính".';
    });
  }
}
