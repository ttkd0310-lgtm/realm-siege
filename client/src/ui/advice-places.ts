// Where a line of "Nên làm" leads: it opens the panel or moves the camera, and lights up the whole area.
// It never buys, places, learns or picks anything: that choice is the player's.
import type { AdvicePlace } from '../../../shared/advice.ts';
import type { CameraController } from '../camera-controller.ts';
import { plotStage } from '../comic/land-plots.ts';
import type { CardPanel } from './card-panel.ts';
import type { ConstructionBar } from './construction-bar.ts';
import type { ForecastPanel } from './forecast-panel.ts';
import type { HeroPanel } from './hero-panel.ts';
import type { TechPanel } from './tech-panel.ts';
import type { UiContext } from './ui-context.ts';

export interface PlacePanels { camera: CameraController; bar: ConstructionBar; tech: TechPanel; hero: HeroPanel; cards: CardPanel; forecast: ForecastPanel }

const GLOW_MS = 2600;
let lit: HTMLElement | null = null, timer = 0;
/** Lights up a whole area for a moment, never a single choice in it. */
export function glow(selector: string): void {
  lit?.classList.remove('look-here');
  lit = document.querySelector<HTMLElement>(selector);
  if (!lit) return;
  void lit.offsetWidth;
  lit.classList.add('look-here');
  clearTimeout(timer);
  timer = window.setTimeout(() => lit?.classList.remove('look-here'), GLOW_MS);
}

export function openPlace(ctx: UiContext, panels: PlacePanels, place: AdvicePlace): void {
  const { state } = ctx;
  // Whatever was in hand belongs to an earlier decision.
  if (state.place.type !== 'none') state.setPlace({ type: 'none' });
  switch (place.panel) {
    case 'build': panels.bar.show(place.tab); glow('#buildbar .cards'); break;
    case 'tech': if (panels.tech.root.hidden) panels.tech.toggle(); break;
    case 'hero': panels.hero.open(); glow('#hero-sheet'); break;
    case 'cards': case 'chest': if (!panels.cards.isOpen) panels.cards.toggle(place.panel); break;
    case 'forecast': panels.forecast.show(place.card); glow('#forecast'); break;
    case 'wrath': glow('#wrath-bar'); break;
    case 'plots': glow('#plot-bar'); break;
    case 'houses': showHouses(ctx, panels.camera, place.ids); break;
  }
}

/** One house opens its own panel; of several, each gets a ring and the player picks. */
function showHouses(ctx: UiContext, camera: CameraController, ids: number[]): void {
  const { state } = ctx, houses = (state.view?.buildings ?? []).filter(b => ids.includes(b.id));
  if (houses.length === 0) return;
  const mid = (of: (b: { x: number; z: number }) => number): number => houses.reduce((sum, b) => sum + of(b), 0) / houses.length;
  state.followHero = false;
  camera.follow = null;
  camera.focus(mid(b => b.x), mid(b => b.z));
  if (houses.length === 1) { state.selectedBuilding = houses[0].id; state.notify(); glow('#selection'); return; }
  state.selectedBuilding = -1;
  state.notify();
  plotStage.land?.point(houses);
}
