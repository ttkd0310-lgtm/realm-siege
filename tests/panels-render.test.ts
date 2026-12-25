// Draws the panels of a real match without a browser. Playing by commands alone never touches them,
// which is how a panel that threw on every selected house went unnoticed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { baseJobsOf } from '../shared/squad-build.ts';
import { FACTIONS } from '../shared/actor-catalog.ts';
import type { FactionId } from '../shared/actor-types.ts';
import { Match } from '../server/sim/match.ts';

class FakeElement {
  hidden = false; innerHTML = ''; textContent = ''; className = ''; id = '';
  style: Record<string, string> = {}; dataset: Record<string, string> = {};
  classList = { add() {}, remove() {}, toggle() { return false; }, contains: () => false };
  children: unknown[] = [];
  append(...c: unknown[]): void { this.children.push(...c); }
  prepend(...c: unknown[]): void { this.children.unshift(...c); }
  replaceChildren(...c: unknown[]): void { this.children = c; }
  setAttribute(): void {}
  addEventListener(): void {}
  querySelector(): null { return null; }
}
Object.assign(globalThis, {
  window: globalThis,
  document: { createElement: () => new FakeElement(), addEventListener() {} },
  localStorage: { getItem: () => null, setItem() {} },
  addEventListener() {}, innerWidth: 1280, innerHeight: 800,
});

const { OrdersSelection } = await import('../client/src/ui/orders-selection.ts');
const { SkillBar } = await import('../client/src/ui/skill-bar.ts');
const { HeroPanel } = await import('../client/src/ui/hero-panel.ts');
const { CardPanel } = await import('../client/src/ui/card-panel.ts');
const { WrathBar } = await import('../client/src/ui/wrath-bar.ts');
const { Banter } = await import('../client/src/ui/banter.ts');
const { gateIdOf } = await import('../shared/castle-layout.ts');

test('offscreen allies complain in the report, disabling banter keeps the facts', () => {
  const banter = new Banter({ view: { players: [{ name: 'An' }] }, tracks: new Map() } as never);
  const report = () => banter.misfire(['misfire', 0, 'Trảm thánh', 2, 1, gateIdOf(1), 60]);
  assert.match(report(), /An.*Trảm thánh.*1 quân ta.*cổng Đông mất 60.*trượt mỗi quái/);
  assert.match(report(), /công thành hay thủ thành/);
  banter.setOn(false);
  assert.equal(report(), 'An dùng Trảm thánh trượt! 1 quân ta bị thương, cổng Đông mất 60 máu.');
});
const { WRATHS } = await import('../shared/wrath.ts');
const { ForecastPanel } = await import('../client/src/ui/forecast-panel.ts');

const { PlotBar } = await import('../client/src/ui/plot-bar.ts');
const { PLOTS } = await import('../shared/plots.ts');

test('the plots of the horde draw by day and by night, known and unknown', () => {
  const match = new Match();
  match.addPlayer('a', 'holy');
  match.start();
  match.cheat(0, 5000, 4);
  assert.equal(match.command(0, { t: 'build', kind: 'squad', unit: 'holy_militia', x: 12, z: 0, rot: 0 }), null);
  const view = JSON.parse(JSON.stringify(match.view(0)));
  const ctx = { state: { view, me: view.players[0], myId: 0, place: { type: 'none' }, setPlace() {} }, send() {}, toast() {}, tooltip() {} } as never;
  const forecast = new ForecastPanel(ctx), bar = new PlotBar(ctx);
  for (const { id, side } of PLOTS) for (const known of [true, false]) {
    const plot = { id: known ? id : null, side, stage: 'trace', progress: 0, trap: false, ambush: -1, hero: 0, there: 0, left: 0 };
    view.phase = 'day';
    view.plots = [plot];
    forecast.update();
    forecast.show(`plot:${side}`);
    assert.match(forecast.root.innerHTML, /data-act="plot-hero"/);
    assert.equal(/data-act="trap"/.test(forecast.root.innerHTML), known);
    assert.equal(/data-act="ambush"/.test(forecast.root.innerHTML), known);
    assert.equal(/data-arg="plot"/.test(forecast.root.innerHTML), !known);
    view.phase = 'night';
    for (const stage of ['trace', 'work', 'foiled', 'done', 'broken']) {
      Object.assign(plot, { id, stage, trap: stage === 'work', there: 3, left: 5, progress: 0.5 });
      bar.update();
      assert.equal(/data-act="pull"/.test(bar.root.innerHTML), stage === 'work', stage);
    }
  }
});

for (const faction of Object.keys(FACTIONS) as FactionId[]) {
  test(`every panel draws for every selected building of ${faction}`, () => {
    const match = new Match();
    match.addPlayer('a', faction);
    match.start();
    match.cheat(0, 5000, 4);
    baseJobsOf(faction).slice(0, 3).forEach((job, i) => {
      assert.equal(match.command(0, { t: 'build', kind: 'squad', unit: job.id, x: -8 + i * 6, z: 12, rot: 0 }), null);
    });
    assert.equal(match.command(0, { t: 'build', kind: 'forge', x: 12, z: 2, rot: 0 }), null);
    assert.equal(match.command(0, { t: 'build', kind: WRATHS[faction].kind, x: -14, z: -14, rot: 0 }), null);
    const view = JSON.parse(JSON.stringify(match.view(0)));
    const state = { view, me: view.players[0], myId: 0, selected: undefined as unknown, place: { type: 'none' }, rot: 0, select() {}, setPlace() {} };
    const ctx = { state, send() {}, toast() {}, tooltip() {} } as never;
    const wrath = new WrathBar(ctx);
    wrath.update();
    assert.equal(wrath.root.hidden, false);
    assert.match(wrath.root.innerHTML, /class="key">B</);
    const forecast = new ForecastPanel(ctx);
    forecast.update();
    assert.match(forecast.root.innerHTML, /data-arg="horde"/);
    assert.match(forecast.root.innerHTML, /data-arg="strike"/);
    const orders = new OrdersSelection(ctx), others = [new SkillBar(ctx), new HeroPanel(ctx), new CardPanel(ctx), new ForecastPanel(ctx)];
    assert.ok(view.buildings.length >= 3);
    for (const b of view.buildings) {
      for (const pinned of [false, true]) {
        state.selected = { ...b, pinned };
        orders.update();
        const panel = orders.root as unknown as { children: FakeElement[] };
        assert.match(panel.children[0].innerHTML, /data-act="upgrade"/);
      }
    }
    others[1] instanceof HeroPanel && others[1].toggle();
    for (const p of others) p.update();
  });
}
