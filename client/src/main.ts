// Browser entry point: wires the network, the 3D layers and the UI together and runs the frame loop.
import { ACTORS } from '../../shared/actor-catalog.ts';
import { BattleMusic } from './audio/battle-music.ts';
import { GameSounds } from './audio/game-sounds.ts';
import { SoundSynth } from './audio/sound-synth.ts';
import { BuildingViewLayer } from './building-view.ts';
import { CameraController } from './camera-controller.ts';
import { CastleView } from './castle-view.ts';
import { playFxEvents } from './fx-events.ts';
import { GameState } from './game-state.ts';
import { GroundWarnings } from './ground-warnings.ts';
import { InputController } from './input-controller.ts';
import { controls, setControls, type ControlScheme } from './controls.ts';
import { shaderSamples } from './model-bake.ts';
import { Net } from './net.ts';
import { recordProgress } from './progress-store.ts';
import { ProjectileView } from './projectile-view.ts';
import { SceneSetup, type Quality } from './scene-setup.ts';
import { techSum } from '../../shared/tech-catalog.ts';
import { isBossNight } from '../../shared/wave-table.ts';
import { FLAG_ATTACKING } from '../../shared/snapshot-codec.ts';
import type { MatchView } from '../../shared/protocol.ts';
import { AdvicePanel } from './ui/advice-panel.ts';
import { openPlace } from './ui/advice-places.ts';
import { DawnReport } from './ui/dawn-report.ts';
import { CardPanel } from './ui/card-panel.ts';
import { HeroMarkers } from './comic/hero-marker.ts';
import { HitFeedback } from './hit-feedback.ts';
import { motion, setMotion } from './motion.ts';
import { ConstructionBar } from './ui/construction-bar.ts';
import { esc, h, onRefuse } from './ui/dom-helpers.ts';
import { ExpeditionPanel } from './ui/expedition-panel.ts';
import { ForecastPanel } from './ui/forecast-panel.ts';
import { HeroPanel } from './ui/hero-panel.ts';
import { HudTop } from './ui/hud-top.ts';
import { icon } from './ui/icon-set.ts';
import { LobbyScreen } from './ui/lobby-screen.ts';
import { NotebookPanel } from './ui/notebook-panel.ts';
import { OrdersSelection } from './ui/orders-selection.ts';
import { SquadFlags } from './squad-flags.ts';
import { LiveSigns } from './live-signs.ts';
import { TouchControls } from './touch-controls.ts';
import { isTouch, onTouchChange, startTouch } from './touch.ts';
import { TouchBar } from './ui/touch-bar.ts';
import { HornBanners } from './comic/horn-banner.ts';
import { HornButton } from './ui/horn-button.ts';
import { SquadMarks } from './comic/squad-marks.ts';
import { aimedSkills, SkillBar } from './ui/skill-bar.ts';
import { Banter } from './ui/banter.ts';
import { farewellWords } from './comic/farewells.ts';
import { TechPanel } from './ui/tech-panel.ts';
import { PlotBar } from './ui/plot-bar.ts';
import type { UiContext } from './ui/ui-context.ts';
import { UnitRenderer } from './unit-renderer.ts';
import { BossEntrance } from './boss-entrance.ts';
import { EndStage } from './end-stage.ts';
import { ThreatSigns } from './threat-signs.ts';
import { HeroCoach } from './ui/hero-coach.ts';
import { WildSites } from './wild-sites.ts';
import { VfxManager } from './vfx-manager.ts';
import { WrathShow } from './comic/wrath-show.ts';
import { WrathBar, WrathVeil } from './ui/wrath-bar.ts';

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;

const state = new GameState();
const setup = new SceneSetup(canvas);
const camera = new CameraController(canvas);
const entrance = new BossEntrance(state);
const endStage = new EndStage(state, setup.scene);
const castle = new CastleView();
const buildings = new BuildingViewLayer();
setup.scene.add(castle.root, buildings.root);
const units = new UnitRenderer(setup.scene);
const heroMarkers = new HeroMarkers(setup.scene);
const squadMarks = new SquadMarks(setup.scene);
const hornBanners = new HornBanners(setup.scene);
const wilds = new WildSites(setup.scene);
const projectiles = new ProjectileView(setup.scene);
const warnings = new GroundWarnings(setup.scene);
const vfx = new VfxManager(setup.scene, setup.renderer, camera.camera);
const synth = new SoundSynth();
const sounds = new GameSounds(synth);
const music = new BattleMusic(synth);
const banter = new Banter(state);
farewellWords.say = (mood, x, y, z) => banter.lastWord(mood, x, y, z);
const veil = new WrathVeil();
const wrath = new WrathShow(setup.scene, setup.renderer, camera.camera, {
  rise: (faction, side) => {
    banter.gasp([0, 28, 0, -28][side], [-28, 0, 28, 0][side]);
    sounds.horn(faction === 'fury' ? 82 : 110);
    camera.addShake(faction === 'fury' ? 0.9 : 0.4);
  },
  strike: (_x, _z, radius, strong) => { camera.addShake(strong ? 1.1 : 0.45); if (strong) { sounds.boom(radius); impact(); } },
  end: () => veil.end(),
});

// --- UI -------------------------------------------------------------------
const tooltip = h('div', { id: 'tooltip', class: 'panel' });
/** Where the tooltip's owner is, to notice when a panel covers it or it goes away. */
let tipOwner: { root: Element; x: number; y: number } | null = null;
const perf = h('div', { id: 'perf' });
const settings = h('div', { class: 'panel settings', hidden: true });
const perfText = h('span', {});
const qualitySelect = h('select', {},
  h('option', { value: 'low', text: 'Đồ hoạ: Thấp' }), h('option', { value: 'medium', text: 'Đồ hoạ: Vừa' }), h('option', { value: 'high', text: 'Đồ hoạ: Cao' }));
const controlSelect = h('select', {}, h('option', { value: 'moba', text: 'Tướng: chuột và Q W E R' }), h('option', { value: 'wasd', text: 'Tướng: WASD và Q E X R' }));
controlSelect.value = controls();
controlSelect.addEventListener('change', () => { setControls(controlSelect.value as ControlScheme); controlSelect.blur(); state.notify(); });
const volume = h('input', { type: 'range', min: '0', max: '100', value: String(Math.round(synth.volume * 100)), title: 'Âm lượng' });
volume.addEventListener('input', () => synth.setVolume(Number(volume.value) / 100));
const shakeBox = h('input', { type: 'checkbox' });
shakeBox.checked = motion.on;
shakeBox.addEventListener('change', () => setMotion(shakeBox.checked));
const hits = new HitFeedback(state, vfx, camera, sounds);
const numberBox = h('input', { type: 'checkbox' });
numberBox.checked = hits.numbers;
numberBox.addEventListener('change', () => hits.setNumbers(numberBox.checked));
/** Two presses, so that a match is never thrown away by accident. */
const leave = h('button', { text: 'Bỏ trận, về phòng chờ' });
leave.addEventListener('click', () => {
  if (!leave.classList.toggle('sure')) { ctx.send({ t: 'restart' }); settings.hidden = true; }
  leave.textContent = leave.classList.contains('sure') ? 'Bấm lần nữa để bỏ trận' : 'Bỏ trận, về phòng chờ';
});
const again = h('button', { text: 'Xem lại hướng dẫn' });
again.addEventListener('click', () => { coach.restart(); settings.hidden = true; });
settings.append(controlSelect, qualitySelect, h('label', { class: 'volume', text: 'Âm lượng ' }, volume), h('label', { class: 'volume', text: 'Rung và chớp màn hình ' }, shakeBox), h('label', { class: 'volume', text: 'Số sát thương của tướng ' }, numberBox), again, perfText, leave);

const banterBox = h('input', { type: 'checkbox' });
banterBox.checked = banter.on;
banterBox.addEventListener('change', () => banter.setOn(banterBox.checked));
settings.insertBefore(h('label', { class: 'volume', text: 'Bong bóng cà khịa ' }, banterBox), again);

const autocastBox = h('input', { type: 'checkbox' });
autocastBox.addEventListener('change', () => ctx.send({ t: 'autocast', on: autocastBox.checked }));
settings.insertBefore(h('label', { class: 'volume', text: 'Thánh thú và tướng tự dùng chiêu ' }, autocastBox), again);

const coach = new HeroCoach();
let hud: HudTop;
const ctx: UiContext = {
  state,
  send: cmd => {
    if (cmd.t === 'build' || cmd.t === 'move' || cmd.t === 'tower') sounds.place();
    // Sent all the time while the movement keys are held, so they stay silent.
    else if (!['steer', 'dash', 'hero', 'focus', 'halt', 'gather', 'cast'].includes(cmd.t)) sounds.click();
    // A skill that is not learned yet teaches nothing.
    if (cmd.t !== 'cast' || (state.me?.heroSkills[cmd.slot] ?? 0) > 0) coach.watch(cmd);
    net.send(cmd);
  },
  toast: (text, error) => {
    if (error) sounds.error();
    hud.toast(text, error);
  },
  tooltip: (html, anchor) => {
    if (!html || !anchor) { tooltip.style.display = 'none'; tipOwner = null; return; }
    tooltip.innerHTML = html;
    tooltip.style.display = 'block';
    const r = anchor.getBoundingClientRect();
    let root: Element = anchor;
    while (root.parentElement && root.parentElement !== uiRoot) root = root.parentElement;
    tipOwner = { root, x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const w = tooltip.offsetWidth, hgt = tooltip.offsetHeight;
    tooltip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    tooltip.style.top = `${Math.max(8, r.top - hgt - 10)}px`;
  },
};
const tech = new TechPanel(ctx);
const notebook = new NotebookPanel();
/** A square button with a picture, its key in the corner. */
function tool(art: string, title: string, key: string, press: () => void): HTMLButtonElement {
  const el = h('button', { class: 'tool', title });
  el.innerHTML = icon(art) + (key ? `<small>${key}</small>` : '');
  el.addEventListener('click', press);
  return el;
}
const techButton = tool('tech', 'Cây công nghệ', 'T', () => tech.toggle());
perf.append(techButton, tool('book', 'Sổ tay nghề', 'N', () => notebook.toggle(state.me?.faction)),
  tool('auto', 'Đồ hoạ và âm lượng', '', () => { settings.hidden = !settings.hidden; }), settings);
hud = new HudTop(ctx);
const bar = new ConstructionBar(ctx);
const orders = new OrdersSelection(ctx);
const cards = new CardPanel(ctx);
cards.reward.onShow = grand => sounds.reward(grand);
const skills = new SkillBar(ctx);
const squadFlags = new SquadFlags();
const signs = new LiveSigns(setup.scene, state);
signs.onSquad = (id, good) => squadFlags.beat(id, good);
signs.covered = () => cards.isOpen;
const horn = new HornButton(ctx);
const touchBar = new TouchBar(ctx);
const wrathBar = new WrathBar(ctx);
wrathBar.onAim = side => wrath.aim(side, state.me?.faction ?? 'holy');
wrathBar.onReady = () => sounds.ultimateReady();
const hero = new HeroPanel(ctx);
skills.openSheet = focus => hero.open(focus);
onRefuse(why => ctx.toast(why, true));
skills.onUltimate = () => sounds.ultimateReady();
const forecast = new ForecastPanel(ctx);
const plots = new PlotBar(ctx);
const expedition = new ExpeditionPanel(ctx);
forecast.onExpedition = () => expedition.toggle();
const lobby = new LobbyScreen(ctx, name => net.connect(name));
const advice = new AdvicePanel(ctx, place => openPlace(ctx, { camera, bar, tech, hero, cards, forecast }, place));
// Sent past ctx, which would click. With friends in the match the server ignores it.
// The key that ends the show may have opened the card table, which keeps the match waiting itself.
entrance.onShow = on => { if (on || !cards.isOpen) net.send({ t: 'pause', on }); };
const dawn = new DawnReport(ctx);
dawn.onRewards = () => { if (!cards.isOpen) cards.toggle(); };
const threats = new ThreatSigns();
const left = h('div', { id: 'left' }, hud.players, coach.root, plots.root, advice.root, forecast.root, hud.toasts);
const dock = h('div', { id: 'dock' }, hero.plate);
const deck = h('div', { id: 'deck' }, hud.errors, h('div', { class: 'command' }, skills.root, touchBar.dash, horn.root, wrathBar.root), bar.root);
uiRoot.append(veil.root, squadFlags.root, banter.root, signs.root, wilds.signs, threats.root, left, dock, deck, expedition.root, dawn.root, hud.root, perf, orders.root, hero.sheet, cards.root, tech.root, notebook.root, touchBar.hand, touchBar.back, tooltip, lobby.root, touchBar.turn);

function setQuality(q: Quality, save = true): void {
  setup.setQuality(q);
  vfx.setQuality(q);
  qualitySelect.value = q;
  if (save) localStorage.setItem('realm-siege-quality', q);
  resize();
}
qualitySelect.addEventListener('change', () => setQuality(qualitySelect.value as Quality));

function refreshUi(): void {
  if (tipOwner && !tipOwner.root.contains(document.elementFromPoint(tipOwner.x, tipOwner.y))) ctx.tooltip(null);
  // One panel that fails must not freeze all the others.
  for (const panel of [lobby, hud, bar, orders, skills, horn, touchBar, wrathBar, hero, forecast, plots, expedition, advice, dawn, cards, tech]) {
    try { panel.update(); } catch (err) { console.error('ui.panel_failed', panel.constructor.name, err); }
  }
  // In a fight only what helps to decide stays on screen; the style sheet puts the rest away.
  uiRoot.classList.toggle('fight', state.view?.phase === 'night');
  autocastBox.checked = state.me?.autocast ?? false;
  techButton.classList.toggle('ready', (state.me?.techPoints ?? 0) > 0);
  techButton.hidden = !state.view || state.view.phase === 'lobby';
  // Only the host may end a match for everyone.
  leave.hidden = techButton.hidden || state.myId !== state.view?.hostId;
  const place = state.place.type;
  castle.showPlacement(place === 'build' || place === 'move' ? 'yard' : place === 'tower' ? 'slots' : 'none', state.view);
  canvas.style.cursor = place === 'none' && !state.commanded ? 'default' : 'crosshair';
}
state.onChange(refreshUi);

// --- Impact ---------------------------------------------------------------
const HOLD_SECONDS = 0.08;
const flash = h('div', { id: 'flash' });
uiRoot.prepend(flash, hits.edge, hits.root);
let hold = 0, holdRest = 0;
/** Stops bodies and effects for a few frames and lights the screen; not more than once a second. */
function impact(): void {
  if (holdRest > 0 || !motion.on) return;
  hold = HOLD_SECONDS;
  holdRest = 1;
  camera.punch(6);
  flash.animate([{ opacity: 0.5 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
}

// --- Network --------------------------------------------------------------
let lastPhase = 'lobby';
const net: Net = new Net({
  welcome: id => { state.myId = id; state.notify(); },
  view: v => {
    state.view = v;
    // A squad whose house is gone hands the right button back to the hero.
    if (!state.commanded) state.commanding = -1;
    recordProgress(v, state.myId);
    hits.watchHero();
    if (v.phase !== lastPhase) {
      // Houses cannot be moved at night, so drop one that is still in hand.
      if (v.phase === 'night' && state.place.type === 'move' && techSum(state.me?.tech ?? [], 'nightMove') <= 0) state.place = { type: 'none' };
      // Under fingers the skills hide behind the house in hand, so a new night begins with empty hands.
      if (v.phase === 'night' && isTouch()) state.place = { type: 'none' };
      if (v.phase === 'lobby') {
        state.clearEntities();
        buildings.clear();
        vfx.clear();
        wrath.clear();
        state.selectedBuilding = -1;
        state.commanding = -1;
        state.place = { type: 'none' };
      }
      if (lastPhase === 'lobby' && v.phase === 'day') camera.focus(0, 6);
      if (v.phase === 'won') sounds.victory();
      else if (v.phase === 'lost') sounds.defeat();
      else if (v.phase === 'day' && lastPhase === 'night') sounds.dawn();
      console.info('match.phase', { phase: v.phase, night: v.night });
      lastPhase = v.phase;
    }
    state.notify();
  },
  fx: events => {
    banter.hear(events);
    for (const ev of events) if (ev[0] === 'misfire') {
      hud.toast(banter.misfire(ev), true);
    } else if (ev[0] === 'u') {
      veil.show(ev[1], state.view?.players[ev[3]]?.name ?? '');
      wrath.play(ev[1], ev[2], ev[3]);
    }
    playFxEvents(events, {
      state, vfx, projectiles, warnings, camera, sounds, hits, signs, toast: text => hud.toast(text), banner: text => hud.showBanner(text), impact,
    });
  },
  snapshot: (tick, entities) => state.applySnapshot(tick, entities),
  error: msg => ctx.toast(msg, true),
  replaced: () => {
    const here = h('button', { class: 'primary big', text: 'Chơi ở tab này' });
    here.addEventListener('click', () => location.reload());
    uiRoot.append(h('div', { id: 'end' }, h('div', { class: 'box panel' },
      h('h1', { text: 'Game đang mở ở tab khác' }), h('p', { text: 'Chỗ của bạn đã chuyển sang tab mới hơn.' }), here)));
  },
  closed: () => {
    hud.toast('Mất kết nối với máy chủ. Đang thử nối lại...', true);
    console.warn('net.closed');
  },
});

const input = new InputController(setup.scene, canvas, camera.camera, state, {
  send: cmd => ctx.send(cmd),
  toggleTech: () => tech.toggle(),
  toggleHero: () => hero.toggle(),
  toggleExpedition: () => expedition.toggle(),
  toggleNotebook: () => notebook.toggle(state.me?.faction),
  closeOverlay: () => expedition.close() || cards.close() || hero.close() || notebook.close() || tech.close() || dawn.close(),
  digit: i => { if (!cards.key(i)) skills.key(i); },
  toggleCards: () => cards.toggle(),
  learn: slot => skills.learn(slot),
});
uiRoot.append(input.preview.hint);
squadFlags.onGrab = id => input.grab(id);
input.flagNear = (x, y) => squadFlags.near(x, y);
horn.onBlow = () => input.horn();
touchBar.onPlace = () => input.putHouse();
touchBar.onTurn = () => input.turnHouse();
touchBar.onDash = () => input.dashAhead();
new TouchControls(canvas, input, camera, state, cmd => ctx.send(cmd), () => aimedSkills(ctx));
onTouchChange(() => state.notify());
// A long press asks what a mouse would learn by hovering: the panel's own note, or else the plain title.
startTouch(el => {
  if (!el) { ctx.tooltip(null); return; }
  if (state.drawing) return;
  if (el.dataset.tip) el.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
  else ctx.tooltip(`<div>${esc(el.title)}</div>`, el);
});

projectiles.watch(state);
vfx.marks = wrath.marks = projectiles.marks;
projectiles.onImpact = (x, z) => {
  vfx.play('boulder', x, z, 4.5);
  sounds.boom(5);
  camera.addShake(0.5);
};

function resize(): void {
  setup.resize(innerWidth, innerHeight);
  camera.resize(innerWidth / innerHeight);
}
addEventListener('resize', resize);
setQuality((localStorage.getItem('realm-siege-quality') as Quality | null) ?? (isTouch() ? 'low' : 'medium'), false);
refreshUi();

// Build every shader now, while the player is still in the lobby.
setup.renderer.compile(setup.scene, camera.camera);
setup.renderer.compile(shaderSamples(), camera.camera, setup.scene);

// --- Audio ---------------------------------------------------------------
let clashClock = 0;
function updateAudio(dt: number): void {
  const view = state.view;
  if (view?.phase === 'night') music.setScene('battle', view.enemiesLeft, isBossNight(view.night));
  else music.setScene(view?.phase === 'won' || view?.phase === 'lost' ? 'silent' : 'calm');
  music.update();
  // Steel on steel while a melee is going on: sample a few units instead of scanning them all.
  clashClock += dt;
  if (clashClock < 0.13 || view?.phase !== 'night') return;
  clashClock = 0;
  let checked = 0;
  for (const t of state.tracks.values()) {
    if (t.cur.flags & FLAG_ATTACKING) { sounds.clash(); break; }
    if (++checked >= 24) break;
  }
}

// --- Frame loop -----------------------------------------------------------
/** The castle shown behind the lobby: whole, at full level, on a stormy night. */
const SHOWCASE = { structureHp: [], structureMax: [], wallLevel: [3, 3, 3, 3], keepHp: 1, keepMax: 1 } as unknown as MatchView;
let last = performance.now(), time = 0, frames = 0, fpsClock = 0, fps = 60, slowSeconds = 0, autoLowered = false;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  const view = state.view;
  const night = view?.phase === 'night';
  const lobbyView = !view || view.phase === 'lobby';
  camera.attract = lobbyView;
  camera.follow = !lobbyView && state.followHero && state.me ? state.tracks.get(state.me.heroId) ?? null : null;
  camera.letters = controls() === 'wasd';
  camera.update(dt);
  entrance.update(camera.camera);
  endStage.update(dt, camera.camera);
  units.setCameraQuaternion(camera.camera.quaternion);
  setup.update(dt, night || lobbyView || view?.phase === 'lost', state);
  if (lobbyView) castle.update(SHOWCASE, true);
  else if (view) {
    castle.update(view, night);
    buildings.update(view, state.selectedBuilding, time);
  }
  hold = Math.max(0, hold - dt);
  holdRest = Math.max(0, holdRest - dt);
  const shown = hold > 0 ? dt * 0.05 : dt;
  units.update(state, shown);
  heroMarkers.update(state, time);
  squadMarks.update(state, time);
  squadFlags.update(state, camera.camera);
  hornBanners.update(state, time);
  signs.update(dt, camera.camera);
  wilds.update(view, camera.camera, state.me ? state.tracks.get(state.me.heroId) ?? null : null, time, state.me?.visit);
  threats.update(dt, night, state.tracks, camera.camera);
  coach.update(view, state.myId);
  projectiles.update(shown);
  warnings.update(dt);
  vfx.update(shown);
  if (view) for (const p of view.players) if (p.wrathMax > 0) wrath.prepare(p.faction, p.id);
  wrath.update(shown, time);
  hits.update(dt, camera.camera);
  banter.update(dt, camera.camera);
  input.update(dt);
  updateAudio(dt);

  frames++;
  fpsClock += dt;
  if (fpsClock >= 1) {
    fps = frames / fpsClock;
    frames = 0;
    fpsClock = 0;
    const info = setup.renderer.info.render;
    perfText.textContent = `${fps.toFixed(0)} FPS · ${state.tracks.size} quân · ${info.calls} lệnh vẽ`;
    // A weak machine drops itself to the lowest quality once, instead of crawling through a siege.
    const fair = night && !vfx.warming && document.hasFocus();
    slowSeconds = fps < 26 && qualitySelect.value !== 'low' && fair ? slowSeconds + 1 : 0;
    if (slowSeconds >= 5 && !autoLowered) {
      autoLowered = true;
      setQuality('low', false);
      hud.toast('Máy đang chậm: đã tự hạ đồ hoạ xuống mức Thấp.');
      console.info('visual.quality_auto_lowered', { fps: Math.round(fps) });
    }
  }
  // Last, because a change of quality resizes the canvas, which wipes whatever was drawn before it.
  setup.renderer.render(setup.scene, camera.camera);
}
requestAnimationFrame(frame);
// The loading note of index.html stays until the castle has been drawn once.
requestAnimationFrame(() => document.getElementById('boot')?.remove());

// Handy when chasing a visual bug from the browser console.
Object.assign(window, { realmSiege: { state, vfx, setup, camera, net, wrath, banter, buildings, actors: ACTORS } });
